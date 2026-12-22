'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { getClassLabel } from '@/lib/classes';
import { todayLocalISO } from '@/lib/dates';
import { ASSESSMENT_TYPE_LABEL, type Assessment, type AssessmentType, type Grade, type Profile, type Subject, type TeachingAssignment } from '@/lib/types';
import { averageScore, formatAssessmentDate, formatAverage, formatScore } from '@/lib/grades';
import { RESERVED_GRADE_HEADERS, normalizeHeader } from '@/lib/excel/common';

const TYPE_OPTIONS: AssessmentType[] = ['tugas', 'uh', 'pts', 'pas', 'lainnya'];

type GradeRow = Pick<Grade, 'assessment_id' | 'student_id' | 'score'>;

export default function SubjectWorkspace({ basePath = '/guru/nilai' }: { basePath?: string }) {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [gradeRows, setGradeRows] = useState<GradeRow[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<AssessmentType>('uh');
  const [date, setDate] = useState(todayLocalISO());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    setError('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi berakhir. Silakan masuk lagi.');
      setLoading(false);
      return;
    }
    setUserId(user.id);

    const [assignmentRes, subjectRes] = await Promise.all([
      supabase.from('teaching_assignments').select('*').eq('teacher_id', user.id),
      supabase.from('subjects').select('*').order('order_index').order('name'),
    ]);
    const firstError = assignmentRes.error || subjectRes.error;
    if (firstError) setError(`Gagal memuat data: ${firstError.message}`);
    const subjectList = (subjectRes.data as Subject[] | null) ?? [];
    const subjectOrder: Record<string, number> = {};
    for (const s of subjectList) subjectOrder[s.id] = s.order_index;
    const assignmentList = ((assignmentRes.data as TeachingAssignment[] | null) ?? []).sort((a, b) => {
      const diff = (subjectOrder[a.subject_id] ?? 0) - (subjectOrder[b.subject_id] ?? 0);
      return diff !== 0 ? diff : a.class_id.localeCompare(b.class_id);
    });
    setSubjects(subjectList);
    setAssignments(assignmentList);
    setSelectedId((prev) => (assignmentList.some((a) => a.id === prev) ? prev : assignmentList[0]?.id ?? ''));

    const subjectIds = Array.from(new Set(assignmentList.map((a) => a.subject_id)));
    if (subjectIds.length === 0) {
      setAssessments([]);
      setStudents([]);
      setGradeRows([]);
      setLoading(false);
      return;
    }
    const classIds = Array.from(new Set(assignmentList.map((a) => a.class_id)));
    const [rosterRes, assessmentRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'siswa').in('class_id', classIds).order('full_name'),
      supabase
        .from('assessments')
        .select('*')
        .in('subject_id', subjectIds)
        .order('assessment_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);
    const secondError = rosterRes.error || assessmentRes.error;
    if (secondError) setError(`Gagal memuat data: ${secondError.message}`);
    setStudents((rosterRes.data as Profile[] | null) ?? []);
    const own = ((assessmentRes.data as Assessment[] | null) ?? []).filter((a) =>
      assignmentList.some((x) => x.subject_id === a.subject_id && x.class_id === a.class_id)
    );
    setAssessments(own);

    const ids = own.map((a) => a.id);
    if (ids.length === 0) {
      setGradeRows([]);
      setLoading(false);
      return;
    }
    const { data: gradeData, error: gradeError } = await supabase
      .from('grades')
      .select('assessment_id, student_id, score')
      .in('assessment_id', ids);
    if (gradeError) setError(`Gagal memuat nilai: ${gradeError.message}`);
    setGradeRows(
      ((gradeData as GradeRow[] | null) ?? []).map((g) => ({ ...g, score: Number(g.score) }))
    );
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const subjectName = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of subjects) map[s.id] = s.name;
    return map;
  }, [subjects]);

  const gradeScores = useMemo(() => {
    const map: Record<string, number[]> = {};
    for (const g of gradeRows) {
      map[g.assessment_id] ??= [];
      map[g.assessment_id].push(g.score);
    }
    return map;
  }, [gradeRows]);

  const scoreByAssessmentStudent = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const g of gradeRows) {
      map[g.assessment_id] ??= {};
      map[g.assessment_id][g.student_id] = g.score;
    }
    return map;
  }, [gradeRows]);

  const selected = assignments.find((a) => a.id === selectedId) ?? null;
  const selectedAssessments = selected
    ? assessments.filter((a) => a.subject_id === selected.subject_id && a.class_id === selected.class_id)
    : [];
  const selectedStudents = selected
    ? students.filter((s) => s.class_id === selected.class_id)
    : [];

  const scoreFor = (assessmentId: string, studentId: string): number | null => {
    const value = scoreByAssessmentStudent[assessmentId]?.[studentId];
    return value == null ? null : value;
  };

  const studentScores = (studentId: string): number[] => {
    const scores: number[] = [];
    for (const a of selectedAssessments) {
      const score = scoreFor(a.id, studentId);
      if (score != null) scores.push(score);
    }
    return scores;
  };

  const createAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!selected || !userId) {
      setError('Pilih mapel dan kelas terlebih dahulu.');
      return;
    }
    const cleanTitle = title.trim().replace(/\s+/g, ' ');
    if (!cleanTitle) {
      setError('Nama penilaian tidak boleh kosong.');
      return;
    }
    if (RESERVED_GRADE_HEADERS.has(normalizeHeader(cleanTitle))) {
      setError('Nama penilaian tidak boleh sama dengan kolom identitas Excel (email, nama, kelas, status, dll.).');
      return;
    }
    setSaving(true);
    const { data, error: insertError } = await supabase
      .from('assessments')
      .insert({
        subject_id: selected.subject_id,
        class_id: selected.class_id,
        teacher_id: userId,
        title: cleanTitle,
        type,
        assessment_date: date || todayLocalISO(),
      })
      .select()
      .single();
    setSaving(false);
    if (insertError) {
      setError(
        insertError.code === '23505'
          ? `Penilaian "${cleanTitle}" sudah ada.`
          : `Gagal menyimpan: ${insertError.message}`
      );
      return;
    }
    const created = data as Assessment;
    setAssessments((prev) => [created, ...prev]);
    setTitle('');
    setInfo(`Penilaian "${created.title}" tersimpan.`);
  };

  return (
    <div>
      <div className="mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-bold">Nilai Mapel</h2>
        <p className="text-sm text-gray-500 mt-1">
          Pilih mapel dan kelas, lalu tambah penilaian atau buka penilaian untuk mengisi nilai.
        </p>
      </div>

      {error && (
        <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}
      {info && (
        <p className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2" aria-live="polite">{info}</p>
      )}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : assignments.length === 0 ? (
        <p className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 text-sm text-gray-600">
          Belum ada penugasan mapel. Hubungi Guru BK untuk menugaskan mapel dan kelas Anda.
        </p>
      ) : (
        <>
          <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-4 sm:mb-6">
            <h3 className="font-semibold text-gray-900 mb-3">Tambah Penilaian</h3>
            <form onSubmit={createAssessment} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="text-gray-500 font-medium">Mapel &amp; Kelas</span>
                <select
                  className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {`${subjectName[a.subject_id] ?? 'Mapel'} — ${getClassLabel(a.class_id)}`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                <span className="text-gray-500 font-medium">Nama penilaian</span>
                <input
                  className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                  placeholder="UH 1"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                />
              </label>
              <label className="block text-xs">
                <span className="text-gray-500 font-medium">Jenis</span>
                <select
                  className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                  value={type}
                  onChange={(e) => setType(e.target.value as AssessmentType)}
                >
                  {TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>{ASSESSMENT_TYPE_LABEL[t]}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                <span className="text-gray-500 font-medium">Tanggal</span>
                <input
                  type="date"
                  className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
                >
                  {saving ? 'Menyimpan…' : 'Simpan Penilaian'}
                </button>
              </div>
            </form>
          </section>

          {selected && (
            <section className="mb-6 sm:mb-8">
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <h3 className="font-semibold text-gray-900 break-words">
                  {`${subjectName[selected.subject_id] ?? 'Mapel'} — ${getClassLabel(selected.class_id)}`}
                </h3>
                <span className="text-xs text-gray-500 shrink-0">{selectedAssessments.length} penilaian</span>
              </div>
              {selectedAssessments.length === 0 ? (
                <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-500">
                  Belum ada penilaian untuk mapel ini.
                </p>
              ) : (
                <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-200 overflow-hidden">
                  {selectedAssessments.map((a) => {
                    const scores = gradeScores[a.id] ?? [];
                    const avg = averageScore(scores);
                    return (
                      <li key={a.id}>
                        <Link
                          href={`${basePath}/${a.id}`}
                          className="flex items-center gap-3 p-3 sm:px-4 sm:py-3 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm text-gray-900 break-words">{a.title}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {ASSESSMENT_TYPE_LABEL[a.type]} · {formatAssessmentDate(a.assessment_date)}
                              {scores.length > 0
                                ? ` · ${scores.length} siswa dinilai · rata-rata ${formatAverage(avg)}`
                                : ' · Belum ada nilai'}
                            </p>
                          </div>
                          <span className="text-xs font-medium text-blue-600 shrink-0">Isi Nilai →</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {selected && selectedAssessments.length > 0 && (
            <section>
              <h3 className="font-bold text-gray-900 mb-1">Rekap Nilai Siswa</h3>
              <p className="text-sm text-gray-500 mb-3">
                Nilai setiap penilaian dan rata-ratanya per siswa untuk mapel dan kelas ini.
              </p>
              {selectedStudents.length === 0 ? (
                <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-500">
                  Belum ada siswa di {getClassLabel(selected.class_id)}.
                </p>
              ) : (
                <>
                  <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th scope="col" className="text-left px-4 py-3 font-medium text-gray-500 min-w-48">Nama</th>
                          {selectedAssessments.map((a) => (
                            <th key={a.id} scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">
                              {a.title}
                            </th>
                          ))}
                          <th scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">Rata-rata</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedStudents.map((s) => (
                          <tr key={s.id} className="border-b last:border-none">
                            <th scope="row" className="text-left font-normal px-4 py-2.5 align-middle">
                              <span className="block font-medium text-gray-900 break-words">{s.full_name || s.email}</span>
                            </th>
                            {selectedAssessments.map((a) => (
                              <td key={a.id} className="text-right px-4 py-2.5 tabular-nums text-gray-900 whitespace-nowrap">
                                {formatScore(scoreFor(a.id, s.id))}
                              </td>
                            ))}
                            <td className="text-right px-4 py-2.5 tabular-nums font-semibold text-gray-900 whitespace-nowrap">
                              {formatAverage(averageScore(studentScores(s.id)))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ul className="md:hidden bg-white rounded-xl border border-gray-200 divide-y divide-gray-200">
                    {selectedStudents.map((s) => (
                      <li key={s.id} className="p-3">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-medium text-sm text-gray-900 break-words">{s.full_name || s.email}</p>
                          <span className="text-sm font-semibold tabular-nums text-gray-900 shrink-0">
                            {formatAverage(averageScore(studentScores(s.id)))}
                          </span>
                        </div>
                        <ul className="mt-1.5 space-y-0.5">
                          {selectedAssessments.map((a) => (
                            <li key={a.id} className="flex items-center justify-between gap-3 text-xs">
                              <span className="text-gray-500 break-words">{a.title}</span>
                              <span className="tabular-nums text-gray-700 shrink-0">{formatScore(scoreFor(a.id, s.id))}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
