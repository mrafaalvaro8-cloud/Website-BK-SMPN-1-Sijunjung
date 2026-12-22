'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getAllClasses, getClassLabel } from '@/lib/classes';
import type { Assessment, Grade, Profile, Subject } from '@/lib/types';
import { averageScore, formatAverage, formatScore } from '@/lib/grades';

const allClasses = getAllClasses();

export default function CounselorGradesPage() {
  const supabase = createClient();
  const [students, setStudents] = useState<Profile[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [grades, setGrades] = useState<Pick<Grade, 'assessment_id' | 'student_id' | 'score'>[]>([]);
  const [classFilter, setClassFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const [studentRes, subjectRes, assessmentRes, gradeRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'siswa').order('class_id').order('full_name'),
        supabase.from('subjects').select('*').order('order_index').order('name'),
        supabase.from('assessments').select('*').order('assessment_date', { ascending: false }),
        supabase.from('grades').select('assessment_id, student_id, score'),
      ]);
      const firstError = studentRes.error || subjectRes.error || assessmentRes.error || gradeRes.error;
      if (firstError) setError(`Gagal memuat nilai: ${firstError.message}`);
      setStudents((studentRes.data as Profile[] | null) ?? []);
      setSubjects((subjectRes.data as Subject[] | null) ?? []);
      setAssessments((assessmentRes.data as Assessment[] | null) ?? []);
      setGrades((gradeRes.data as Pick<Grade, 'assessment_id' | 'student_id' | 'score'>[] | null) ?? []);
      setLoading(false);
    }
    load();
  }, [supabase]);

  const { rows, columns, filteredAssessments, filteredAssessmentCount } = useMemo(() => {
    const filteredAssessments = assessments.filter(
      (a) =>
        (classFilter === 'all' || a.class_id === classFilter) &&
        (subjectFilter === 'all' || a.subject_id === subjectFilter)
    );
    const assessmentById: Record<string, Assessment> = {};
    for (const a of filteredAssessments) assessmentById[a.id] = a;
    const subjectById: Record<string, Subject> = {};
    for (const s of subjects) subjectById[s.id] = s;

    const scoresByStudent: Record<string, { subjectId: string; score: number }[]> = {};
    for (const g of grades) {
      const assessment = assessmentById[g.assessment_id];
      if (!assessment) continue;
      scoresByStudent[g.student_id] ??= [];
      scoresByStudent[g.student_id].push({ subjectId: assessment.subject_id, score: Number(g.score) });
    }

    const subjectIdsWithGrades = new Set<string>();
    for (const list of Object.values(scoresByStudent)) {
      for (const item of list) subjectIdsWithGrades.add(item.subjectId);
    }
    const columnSubjects = Array.from(subjectIdsWithGrades)
      .map((id) => subjectById[id] ?? { id, name: 'Mapel', order_index: 999, created_at: '' })
      .sort((a, b) => {
        const orderDiff = a.order_index - b.order_index;
        return orderDiff !== 0 ? orderDiff : a.name.localeCompare(b.name);
      });

    const buildRows = students
      .filter((s) => (classFilter === 'all' || s.class_id === classFilter))
      .map((student) => {
        const list = scoresByStudent[student.id];
        if (!list || list.length === 0) return null;
        const perSubject: Record<string, number[]> = {};
        for (const item of list) {
          perSubject[item.subjectId] ??= [];
          perSubject[item.subjectId].push(item.score);
        }
        return {
          student,
          perSubject: Object.fromEntries(
            Object.entries(perSubject).map(([id, scores]) => [id, averageScore(scores)])
          ) as Record<string, number | null>,
          average: averageScore(list.map((i) => i.score)),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => {
        const classDiff = (a.student.class_id ?? '').localeCompare(b.student.class_id ?? '');
        if (classDiff !== 0) return classDiff;
        return (a.student.full_name ?? '').localeCompare(b.student.full_name ?? '');
      });

    return {
      rows: buildRows,
      columns: columnSubjects,
      filteredAssessments,
      filteredAssessmentCount: filteredAssessments.length,
    };
  }, [assessments, classFilter, grades, students, subjectFilter, subjects]);

  const deleteAssessment = async (a: Assessment) => {
    setError('');
    if (!window.confirm(`Hapus penilaian "${a.title}"? Semua nilai di dalamnya ikut terhapus.`)) return;
    const { error: deleteError } = await supabase.from('assessments').delete().eq('id', a.id);
    if (deleteError) {
      setError(`Gagal menghapus penilaian: ${deleteError.message}`);
      return;
    }
    setAssessments((prev) => prev.filter((item) => item.id !== a.id));
    setGrades((prev) => prev.filter((g) => g.assessment_id !== a.id));
  };

  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? 'Mapel';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold">Rekap Nilai</h1>
        <p className="text-sm text-gray-500 mt-1">Pantau nilai seluruh mapel dan kelas. Pilih filter untuk mempersempit data.</p>
      </div>

      {error && (
        <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-3 sm:p-4 mb-4 sm:mb-6 flex flex-col sm:flex-row gap-2 sm:gap-3">
        <label className="flex-1 min-w-0 text-xs">
          <span className="text-gray-500 font-medium">Kelas</span>
          <select
            className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="all">Semua Kelas</option>
            {allClasses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="flex-1 min-w-0 text-xs">
          <span className="text-gray-500 font-medium">Mapel</span>
          <select
            className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
          >
            <option value="all">Semua Mapel</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
      </div>

      {filteredAssessments.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 mb-4 sm:mb-6">
          <h2 className="font-semibold text-sm mb-1">Daftar Penilaian</h2>
          <ul className="divide-y divide-gray-100">
            {filteredAssessments.map((a) => (
              <li key={a.id} className="py-2 flex items-center justify-between gap-3">
                <span className="text-sm text-gray-700 min-w-0 break-words">
                  <span className="font-medium text-gray-900">{a.title}</span>
                  <span className="text-xs text-gray-500"> · {subjectName(a.subject_id)} · {getClassLabel(a.class_id)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => deleteAssessment(a)}
                  aria-label={`Hapus penilaian ${a.title}`}
                  className="shrink-0 inline-flex items-center justify-center min-h-11 sm:min-h-10 px-2 -mr-1 text-xs text-red-600 hover:underline"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : rows.length === 0 ? (
        <p className="text-gray-500">Belum ada nilai yang masuk.</p>
      ) : (
        <>
          <p className="text-xs text-gray-500 mb-3">
            {rows.length} siswa · {filteredAssessmentCount} penilaian
          </p>

          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th scope="col" className="text-left px-4 py-3 font-medium text-gray-500 min-w-40">Nama</th>
                  {classFilter === 'all' && (
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-500 whitespace-nowrap">Kelas</th>
                  )}
                  {columns.map((col) => (
                    <th key={col.id} scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">
                      {col.name}
                    </th>
                  ))}
                  <th scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ student, perSubject, average }) => (
                  <tr key={student.id} className="border-b last:border-none">
                    <th scope="row" className="text-left font-normal px-4 py-2.5 align-middle">
                      <span className="block font-medium text-gray-900 break-words">{student.full_name || student.email}</span>
                    </th>
                    {classFilter === 'all' && (
                      <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">
                        {student.class_id ? getClassLabel(student.class_id).replace(/^Kelas /, '') : '-'}
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.id} className="text-right px-4 py-2.5 tabular-nums text-gray-900 whitespace-nowrap">
                        {formatScore(perSubject[col.id])}
                      </td>
                    ))}
                    <td className="text-right px-4 py-2.5 tabular-nums font-semibold text-gray-900 whitespace-nowrap">
                      {formatAverage(average)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {rows.map(({ student, perSubject, average }) => (
              <section key={student.id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-gray-900 break-words">{student.full_name || student.email}</p>
                    <p className="text-xs text-gray-500">{student.class_id ? getClassLabel(student.class_id) : '-'}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-gray-900 shrink-0">{formatAverage(average)}</span>
                </div>
                <ul className="divide-y divide-gray-100 border-t border-gray-100">
                  {columns.map((col) => (
                    <li key={col.id} className="py-2 flex items-center justify-between gap-3">
                      <span className="text-sm text-gray-700 break-words">{col.name}</span>
                      <span className="text-sm tabular-nums text-gray-900 shrink-0">{formatScore(perSubject[col.id])}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
