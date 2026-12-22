'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { getClassLabel } from '@/lib/classes';
import { ASSESSMENT_TYPE_LABEL, type Assessment, type Grade, type Profile, type Subject, type TeachingAssignment } from '@/lib/types';
import { averageScore, formatAssessmentDate, formatAverage, formatScore } from '@/lib/grades';
import { parseScore } from '@/lib/excel/parseGrades';
import GradeImport from '@/components/GradeImport';

type GradeRow = Pick<Grade, 'assessment_id' | 'student_id' | 'score'>;

function downloadXlsx(sheetName: string, rows: (string | number)[][], filename: string) {
  return import('xlsx').then((XLSX) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  });
}

export default function GradeManager({ assessmentId }: { assessmentId: string }) {
  const supabase = createClient();
  const router = useRouter();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [roster, setRoster] = useState<Profile[]>([]);
  const [allAssessments, setAllAssessments] = useState<Assessment[]>([]);
  const [allGrades, setAllGrades] = useState<GradeRow[]>([]);
  const [savedByStudent, setSavedByStudent] = useState<Record<string, number>>({});
  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>({});
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi berakhir. Silakan masuk lagi.');
      setLoading(false);
      return;
    }

    const { data: assessmentData, error: assessmentError } = await supabase
      .from('assessments')
      .select('*')
      .eq('id', assessmentId)
      .maybeSingle();
    if (assessmentError) {
      setError(`Gagal memuat penilaian: ${assessmentError.message}`);
      setLoading(false);
      return;
    }
    if (!assessmentData) {
      setAssessment(null);
      setError('Penilaian tidak ditemukan.');
      setLoading(false);
      return;
    }
    const current = assessmentData as Assessment;
    setAssessment(current);

    const [subjectRes, assignmentRes, rosterRes, assessmentsRes] = await Promise.all([
      supabase.from('subjects').select('*').eq('id', current.subject_id).maybeSingle(),
      supabase.from('teaching_assignments').select('*').eq('subject_id', current.subject_id).eq('class_id', current.class_id).maybeSingle(),
      supabase.from('profiles').select('*').eq('role', 'siswa').eq('class_id', current.class_id).order('full_name'),
      supabase.from('assessments').select('*').eq('subject_id', current.subject_id).eq('class_id', current.class_id).order('created_at'),
    ]);
    const firstError = subjectRes.error || rosterRes.error || assessmentsRes.error;
    if (firstError) setError(`Gagal memuat data: ${firstError.message}`);
    if (assignmentRes.error) setError(`Gagal memuat penugasan: ${assignmentRes.error.message}`);

    const assignment = (assignmentRes.data as TeachingAssignment | null) ?? null;
    setCanEdit(assignment?.teacher_id === user.id);
    setSubject((subjectRes.data as Subject | null) ?? null);
    const rosterList = (rosterRes.data as Profile[] | null) ?? [];
    setRoster(rosterList);

    const related = (assessmentsRes.data as Assessment[] | null) ?? [current];
    const assessmentList = related.some((a) => a.id === current.id) ? related : [current, ...related];
    setAllAssessments(assessmentList);

    const ids = assessmentList.map((a) => a.id);
    const { data: gradeData, error: gradeError } = await supabase
      .from('grades')
      .select('assessment_id, student_id, score')
      .in('assessment_id', ids);
    if (gradeError) setError(`Gagal memuat nilai: ${gradeError.message}`);
    const gradeList = (gradeData as GradeRow[] | null) ?? [];
    setAllGrades(gradeList);

    const saved: Record<string, number> = {};
    for (const g of gradeList) {
      if (g.assessment_id === current.id) saved[g.student_id] = Number(g.score);
    }
    setSavedByStudent(saved);
    const inputs: Record<string, string> = {};
    for (const s of rosterList) inputs[s.id] = saved[s.id] != null ? String(saved[s.id]) : '';
    setScoreInputs(inputs);
    setLoading(false);
  }, [supabase, assessmentId]);

  useEffect(() => {
    load();
  }, [load]);

  const existingTitles = useMemo(() => allAssessments.map((a) => a.title), [allAssessments]);

  let invalidCount = 0;
  const validScores: number[] = [];
  for (const s of roster) {
    const raw = (scoreInputs[s.id] ?? '').trim();
    if (!raw) continue;
    const score = parseScore(raw);
    if (score === null) invalidCount++;
    else validScores.push(score);
  }
  const average = averageScore(validScores);

  const save = async () => {
    if (!assessment || !canEdit) return;
    setError('');
    setInfo('');
    if (invalidCount > 0) {
      setError('Nilai tidak boleh di luar 0–100.');
      return;
    }
    const upserts: { assessment_id: string; student_id: string; score: number }[] = [];
    const deletes: string[] = [];
    for (const s of roster) {
      const raw = (scoreInputs[s.id] ?? '').trim();
      if (!raw) {
        if (savedByStudent[s.id] != null) deletes.push(s.id);
        continue;
      }
      const score = parseScore(raw);
      if (score === null) continue;
      if (savedByStudent[s.id] !== score) {
        upserts.push({ assessment_id: assessment.id, student_id: s.id, score });
      }
    }
    if (upserts.length === 0 && deletes.length === 0) {
      setInfo('Nilai tersimpan.');
      return;
    }
    setSaving(true);
    try {
      if (upserts.length > 0) {
        const { error: upsertError } = await supabase
          .from('grades')
          .upsert(upserts, { onConflict: 'assessment_id,student_id' });
        if (upsertError) throw new Error(upsertError.message);
      }
      if (deletes.length > 0) {
        const { error: deleteError } = await supabase
          .from('grades')
          .delete()
          .eq('assessment_id', assessment.id)
          .in('student_id', deletes);
        if (deleteError) throw new Error(deleteError.message);
      }
      await load();
      setInfo('Nilai tersimpan.');
    } catch (err) {
      setError(`Gagal menyimpan: ${err instanceof Error ? err.message : 'kesalahan tidak dikenal'}`);
    } finally {
      setSaving(false);
    }
  };

  const downloadTemplate = async () => {
    if (!assessment) return;
    setError('');
    setInfo('');
    if (roster.length === 0) {
      setError('Belum ada siswa di kelas ini untuk dijadikan template.');
      return;
    }
    setExporting(true);
    try {
      const columns = allAssessments.length > 0 ? allAssessments : [assessment];
      const scoreByAssessment: Record<string, Record<string, number>> = {};
      for (const g of allGrades) {
        scoreByAssessment[g.assessment_id] ??= {};
        scoreByAssessment[g.assessment_id][g.student_id] = Number(g.score);
      }
      const rows: (string | number)[][] = [
        ['email', 'nama', ...columns.map((c) => c.title)],
        ...roster.map((s) => [
          s.email,
          s.full_name || '',
          ...columns.map((c) => {
            const value = scoreByAssessment[c.id]?.[s.id];
            return value == null ? '' : value;
          }),
        ]),
      ];
      const slug = assessment.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'penilaian';
      await downloadXlsx('Nilai', rows, `template-nilai-${slug}-${assessment.class_id}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat template.');
    } finally {
      setExporting(false);
    }
  };

  const deleteAssessment = async () => {
    if (!assessment || !canEdit) return;
    if (!window.confirm('Hapus penilaian ini? Semua nilai di dalamnya ikut terhapus.')) return;
    setError('');
    setInfo('');
    setDeleting(true);
    const { error: deleteError } = await supabase.from('assessments').delete().eq('id', assessment.id);
    setDeleting(false);
    if (deleteError) {
      setError(`Gagal menghapus: ${deleteError.message}`);
      return;
    }
    router.push('/guru?tab=mapel');
  };

  const notify = (kind: 'error' | 'info', message: string) => {
    if (kind === 'error') {
      setError(message);
      setInfo('');
    } else {
      setInfo(message);
      setError('');
    }
  };

  if (loading) return <p className="text-gray-500">Memuat…</p>;

  if (!assessment) {
    return (
      <div>
        <Link href="/guru?tab=mapel" className="inline-flex items-center min-h-11 sm:min-h-10 text-sm font-medium text-blue-600 hover:underline mb-3">
          ← Kembali ke Mapel
        </Link>
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">
          {error || 'Penilaian tidak ditemukan.'}
        </p>
      </div>
    );
  }

  return (
    <div>
      <Link href="/guru?tab=mapel" className="inline-flex items-center min-h-11 sm:min-h-10 text-sm font-medium text-blue-600 hover:underline mb-2">
        ← Kembali ke Mapel
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4 sm:mb-6">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold break-words">{assessment.title}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {subject?.name ?? 'Mapel'} · {getClassLabel(assessment.class_id)} · {ASSESSMENT_TYPE_LABEL[assessment.type]} · {formatAssessmentDate(assessment.assessment_date)}
          </p>
        </div>
        <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-2 shrink-0">
          <div className="text-xs text-blue-700">Rata-rata</div>
          <div className="text-xl font-bold tabular-nums text-blue-800">{formatAverage(average)}</div>
        </div>
      </div>

      {!canEdit && (
        <p className="mb-4 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
          Hanya guru yang ditugaskan untuk mapel dan kelas ini yang dapat mengisi nilai. Anda hanya dapat melihat.
        </p>
      )}

      {canEdit && (
        <div className="bg-white rounded-xl border border-gray-200 p-3 sm:p-4 mb-4 sm:mb-6 flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:items-center">
          <button
            type="button"
            onClick={downloadTemplate}
            disabled={exporting || saving || deleting}
            className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 transition-colors"
          >
            {exporting ? 'Menyiapkan…' : 'Unduh Template'}
          </button>
          <GradeImport
            subjectId={assessment.subject_id}
            classId={assessment.class_id}
            roster={roster}
            existingTitles={existingTitles}
            onNotify={notify}
            onImported={load}
          />
          <button
            type="button"
            onClick={deleteAssessment}
            disabled={deleting || saving}
            className="sm:ml-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-white border border-gray-300 text-red-700 rounded-lg text-xs sm:text-sm hover:bg-red-50 active:bg-red-100 disabled:opacity-50 transition-colors"
          >
            {deleting ? 'Menghapus…' : 'Hapus Penilaian'}
          </button>
        </div>
      )}

      {error && (
        <p className="mb-3 sm:mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}
      {info && (
        <p className="mb-3 sm:mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2" aria-live="polite">{info}</p>
      )}

      {roster.length === 0 ? (
        <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-500">
          Belum ada siswa di {getClassLabel(assessment.class_id)}.
        </p>
      ) : (
        <>
          {canEdit && (
            <p className="text-xs text-gray-500 mb-3">Nilai kosong berarti belum dinilai. Isi 0–100.</p>
          )}

          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th scope="col" className="text-left px-4 py-3 font-medium text-gray-500">Nama</th>
                  <th scope="col" className="text-right px-4 py-3 font-medium text-gray-500 w-44">Nilai (0–100)</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((s) => {
                  const raw = scoreInputs[s.id] ?? '';
                  const invalid = raw.trim() !== '' && parseScore(raw) === null;
                  return (
                    <tr key={s.id} className="border-b last:border-none">
                      <th scope="row" className="text-left font-normal px-4 py-2.5 align-middle">
                        <span className="block font-medium text-gray-900 break-words">{s.full_name || s.email}</span>
                        <span className="block text-xs text-gray-500 break-all">{s.email}</span>
                      </th>
                      <td className="px-4 py-2.5 text-right align-middle">
                        {canEdit ? (
                          <input
                            inputMode="decimal"
                            value={raw}
                            onChange={(e) => setScoreInputs((prev) => ({ ...prev, [s.id]: e.target.value }))}
                            aria-label={`Nilai ${s.full_name || s.email}`}
                            aria-invalid={invalid}
                            placeholder="-"
                            className={`w-28 text-right tabular-nums border rounded-lg px-3 py-2 text-sm bg-white text-gray-900 ${invalid ? 'border-red-500' : 'border-gray-300'}`}
                          />
                        ) : (
                          <span className="tabular-nums text-gray-900">{formatScore(savedByStudent[s.id])}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden bg-white rounded-xl border border-gray-200 divide-y divide-gray-200">
            {roster.map((s) => {
              const raw = scoreInputs[s.id] ?? '';
              const invalid = raw.trim() !== '' && parseScore(raw) === null;
              return (
                <li key={s.id} className="p-3 flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-gray-900 break-words">{s.full_name || s.email}</p>
                    <p className="text-xs text-gray-500 break-all">{s.email}</p>
                  </div>
                  {canEdit ? (
                    <input
                      inputMode="decimal"
                      value={raw}
                      onChange={(e) => setScoreInputs((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      aria-label={`Nilai ${s.full_name || s.email}`}
                      aria-invalid={invalid}
                      placeholder="-"
                      className={`w-24 shrink-0 text-right tabular-nums border rounded-lg px-3 py-2 text-sm bg-white text-gray-900 ${invalid ? 'border-red-500' : 'border-gray-300'}`}
                    />
                  ) : (
                    <span className="tabular-nums text-sm text-gray-900 shrink-0">{formatScore(savedByStudent[s.id])}</span>
                  )}
                </li>
              );
            })}
          </ul>

          {canEdit && (
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Menyimpan…' : 'Simpan Nilai'}
              </button>
              <span className="text-xs text-gray-500">{validScores.length} dari {roster.length} siswa dinilai</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
