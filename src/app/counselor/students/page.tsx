'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getAllClasses, getClassLabel } from '@/lib/classes';
import type { Assessment, Grade, Profile, StudentNote, Subject } from '@/lib/types';
import { averageScore, formatAverage } from '@/lib/grades';

const CATEGORY_LABEL: Record<string, string> = {
  pelanggaran: 'Pelanggaran',
  prestasi: 'Prestasi',
  perlu_konseling: 'Perlu Konseling',
  lainnya: 'Lainnya',
};

const CATEGORY_CLASS: Record<string, string> = {
  pelanggaran: 'bg-red-100 text-red-700',
  prestasi: 'bg-green-100 text-green-700',
  perlu_konseling: 'bg-amber-100 text-amber-800',
  lainnya: 'bg-slate-100 text-slate-700',
};

const allClasses = ['all', ...getAllClasses().map((c) => c.id)];

export default function StudentsPage() {
  const [students, setStudents] = useState<Profile[]>([]);
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [grades, setGrades] = useState<Pick<Grade, 'assessment_id' | 'student_id' | 'score'>[]>([]);
  const [authorNames, setAuthorNames] = useState<Record<string, string>>({});
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const supabase = createClient();

  useEffect(() => {
    async function fetchStudents() {
      const [profileRes, noteRes, subjectRes, assessmentRes, gradeRes] = await Promise.all([
        supabase.from('profiles').select('*').order('class_id').order('full_name'),
        supabase.from('student_notes').select('*').order('created_at', { ascending: false }),
        supabase.from('subjects').select('*').order('order_index').order('name'),
        supabase.from('assessments').select('*'),
        supabase.from('grades').select('assessment_id, student_id, score'),
      ]);

      const messages: string[] = [];
      if (profileRes.error) messages.push(`Gagal memuat siswa: ${profileRes.error.message}`);
      if (noteRes.error) messages.push(`Gagal memuat catatan: ${noteRes.error.message}`);
      const gradeLoadError = subjectRes.error || assessmentRes.error || gradeRes.error;
      if (gradeLoadError) messages.push(`Gagal memuat nilai: ${gradeLoadError.message}`);
      setError(messages.join(' '));

      const profiles = (profileRes.data as Profile[] | null) ?? [];
      setStudents(profiles.filter((p) => p.role === 'siswa'));
      const names: Record<string, string> = {};
      for (const p of profiles) names[p.id] = p.full_name || p.email;
      setAuthorNames(names);
      setNotes((noteRes.data as StudentNote[] | null) ?? []);
      setSubjects((subjectRes.data as Subject[] | null) ?? []);
      setAssessments((assessmentRes.data as Assessment[] | null) ?? []);
      setGrades((gradeRes.data as Pick<Grade, 'assessment_id' | 'student_id' | 'score'>[] | null) ?? []);
      setLoading(false);
    }
    fetchStudents();
  }, [supabase]);

  const deleteNote = async (note: StudentNote) => {
    setError('');
    if (!window.confirm('Hapus catatan siswa ini?')) return;
    const { error: deleteError } = await supabase.from('student_notes').delete().eq('id', note.id);
    if (deleteError) {
      setError(`Gagal menghapus catatan: ${deleteError.message}`);
      return;
    }
    setNotes((prev) => prev.filter((item) => item.id !== note.id));
  };

  const notesByStudent: Record<string, StudentNote[]> = {};
  for (const note of notes) {
    notesByStudent[note.student_id] ??= [];
    notesByStudent[note.student_id].push(note);
  }

  const totalByClass: Record<string, number> = {};
  for (const s of students) {
    if (s.class_id) totalByClass[s.class_id] = (totalByClass[s.class_id] || 0) + 1;
  }
  const filtered = selectedClass === 'all' ? students : students.filter((s) => s.class_id === selectedClass);

  const subjectById: Record<string, Subject> = {};
  for (const s of subjects) subjectById[s.id] = s;
  const assessmentById: Record<string, Assessment> = {};
  for (const a of assessments) assessmentById[a.id] = a;
  const gradesByStudent: Record<string, { subjectId: string; score: number }[]> = {};
  for (const g of grades) {
    const assessment = assessmentById[g.assessment_id];
    if (!assessment) continue;
    gradesByStudent[g.student_id] ??= [];
    gradesByStudent[g.student_id].push({ subjectId: assessment.subject_id, score: Number(g.score) });
  }
  const subjectAveragesFor = (studentId: string) => {
    const list = gradesByStudent[studentId] ?? [];
    const bySubject: Record<string, number[]> = {};
    for (const item of list) {
      bySubject[item.subjectId] ??= [];
      bySubject[item.subjectId].push(item.score);
    }
    return Object.entries(bySubject)
      .map(([id, scores]) => ({
        id,
        name: subjectById[id]?.name ?? 'Mapel',
        order: subjectById[id]?.order_index ?? 999,
        count: scores.length,
        average: averageScore(scores),
      }))
      .sort((a, b) => {
        const orderDiff = a.order - b.order;
        return orderDiff !== 0 ? orderDiff : a.name.localeCompare(b.name);
      });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold">Daftar Siswa</h1>
        <span className="text-sm text-gray-500">Total {filtered.length} siswa</span>
      </div>

      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}

      <div className="mb-4 sm:mb-6 flex gap-2 flex-wrap">
        {allClasses.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setSelectedClass(c)}
            aria-pressed={selectedClass === c}
            className={`min-h-11 sm:min-h-10 px-3 py-2 rounded-lg text-sm transition-colors ${
              selectedClass === c
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100'
            }`}
          >
            {c === 'all' ? 'Semua' : getClassLabel(c)}
            {c !== 'all' && totalByClass[c] != null && (
              <span className="ml-1 text-xs opacity-70">({totalByClass[c]})</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500">Belum ada data siswa</p>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <ul className="divide-y divide-gray-200">
            {filtered.map((s) => {
              const studentNotes = notesByStudent[s.id] ?? [];
              const gradeCount = (gradesByStudent[s.id] ?? []).length;
              const detailParts: string[] = [];
              if (studentNotes.length > 0) detailParts.push(`${studentNotes.length} catatan`);
              if (gradeCount > 0) detailParts.push(`${gradeCount} nilai`);
              const hasDetail = detailParts.length > 0;
              const expanded = expandedId === s.id;
              const subjectAverages = expanded ? subjectAveragesFor(s.id) : [];
              return (
                <li key={s.id}>
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 break-words">{s.full_name || '-'}</p>
                      <p className="text-sm text-gray-500 break-all">{s.email}</p>
                      <p className="text-xs text-gray-500 mt-1 sm:hidden">
                        Kelas: {s.class_id ? getClassLabel(s.class_id) : '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap sm:justify-end shrink-0">
                      <span className="hidden sm:inline-block text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">
                        {s.class_id ? getClassLabel(s.class_id) : '-'}
                      </span>
                      {hasDetail ? (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : s.id)}
                          aria-expanded={expanded}
                          className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 active:bg-blue-200 transition-colors"
                        >
                          {detailParts.join(' · ')} {expanded ? '▲' : '▼'}
                        </button>
                      ) : (
                        <span className="text-xs text-gray-500">Belum ada catatan</span>
                      )}
                    </div>
                  </div>
                  {expanded && hasDetail && (
                    <div className="bg-slate-50 border-t border-slate-100 px-4 py-4">
                      <div className="space-y-3">
                        {gradeCount > 0 && (
                          <div className="bg-white rounded-lg border border-slate-200 p-3">
                            <h3 className="text-sm font-semibold text-gray-900 mb-1">Nilai</h3>
                            <ul className="divide-y divide-slate-100">
                              {subjectAverages.map((item) => (
                                <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                                  <span className="text-sm text-gray-700 break-words">
                                    {item.name} <span className="text-xs text-gray-500">({item.count} penilaian)</span>
                                  </span>
                                  <span className="text-sm font-semibold tabular-nums text-gray-900 shrink-0">{formatAverage(item.average)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {studentNotes.map((n) => (
                          <div key={n.id} className="bg-white rounded-lg border border-slate-200 p-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-xs px-2 py-0.5 rounded-full ${CATEGORY_CLASS[n.category] ?? CATEGORY_CLASS.lainnya}`}>
                                {CATEGORY_LABEL[n.category] ?? n.category}
                              </span>
                              <span className="text-xs text-gray-500">
                                {new Date(n.created_at).toLocaleString('id-ID')}
                                {' · '}oleh {authorNames[n.author_id] ?? 'Guru Kelas'}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteNote(n)}
                                aria-label="Hapus catatan siswa ini"
                                className="ml-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-2 -mr-1 text-xs text-red-600 hover:underline"
                              >
                                Hapus
                              </button>
                            </div>
                            <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap break-words">{n.note}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
