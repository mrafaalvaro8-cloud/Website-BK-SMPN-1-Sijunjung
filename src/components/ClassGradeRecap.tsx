'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Assessment, Grade, Profile, Subject } from '@/lib/types';
import { averageScore, formatAverage, formatScore } from '@/lib/grades';

interface SubjectColumn {
  subject: Subject;
  items: { assessmentId: string; studentId: string; score: number }[];
}

export default function ClassGradeRecap({ classId }: { classId: string }) {
  const supabase = createClient();
  const [students, setStudents] = useState<Profile[]>([]);
  const [columns, setColumns] = useState<SubjectColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setError('');
      const [studentRes, assessmentRes, subjectRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'siswa').eq('class_id', classId).order('full_name'),
        supabase.from('assessments').select('*').eq('class_id', classId).order('assessment_date', { ascending: false }),
        supabase.from('subjects').select('*').order('order_index').order('name'),
      ]);
      const firstError = studentRes.error || assessmentRes.error || subjectRes.error;
      if (firstError) setError(`Gagal memuat data: ${firstError.message}`);

      const studentList = (studentRes.data as Profile[] | null) ?? [];
      const assessments = (assessmentRes.data as Assessment[] | null) ?? [];
      const subjects = (subjectRes.data as Subject[] | null) ?? [];
      setStudents(studentList);

      if (assessments.length === 0) {
        setColumns([]);
        setLoading(false);
        return;
      }

      const { data: gradeData, error: gradeError } = await supabase
        .from('grades')
        .select('assessment_id, student_id, score')
        .in('assessment_id', assessments.map((a) => a.id));
      if (gradeError) setError(`Gagal memuat nilai: ${gradeError.message}`);
      const grades = (gradeData as Pick<Grade, 'assessment_id' | 'student_id' | 'score'>[] | null) ?? [];

      const subjectById: Record<string, Subject> = {};
      for (const s of subjects) subjectById[s.id] = s;
      const assessmentById: Record<string, Assessment> = {};
      for (const a of assessments) assessmentById[a.id] = a;

      const bySubject: Record<string, { assessmentId: string; studentId: string; score: number }[]> = {};
      for (const g of grades) {
        const assessment = assessmentById[g.assessment_id];
        if (!assessment) continue;
        bySubject[assessment.subject_id] ??= [];
        bySubject[assessment.subject_id].push({
          assessmentId: g.assessment_id,
          studentId: g.student_id,
          score: Number(g.score),
        });
      }

      const built: SubjectColumn[] = Object.entries(bySubject)
        .map(([subjectId, items]) => ({
          subject: subjectById[subjectId] ?? { id: subjectId, name: 'Mapel', order_index: 999, created_at: '' },
          items,
        }))
        .sort((a, b) => {
          const orderDiff = a.subject.order_index - b.subject.order_index;
          return orderDiff !== 0 ? orderDiff : a.subject.name.localeCompare(b.subject.name);
        });
      setColumns(built);
      setLoading(false);
    }
    load();
  }, [supabase, classId]);

  const scoresFor = (studentId: string, column: SubjectColumn) =>
    column.items.filter((i) => i.studentId === studentId).map((i) => i.score);

  const studentAverage = (studentId: string) => {
    const all: number[] = [];
    for (const col of columns) all.push(...scoresFor(studentId, col));
    return averageScore(all);
  };

  return (
    <section>
      <h2 className="font-bold text-gray-900 mb-1">Rekap Nilai Kelas</h2>
      <p className="text-sm text-gray-500 mb-3">Rata-rata semua mapel untuk siswa kelas ini. Nilai diisi oleh guru mapel.</p>

      {error && (
        <p className="mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : columns.length === 0 ? (
        <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-500">Belum ada nilai untuk kelas ini.</p>
      ) : (
        <>
          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th scope="col" className="text-left px-4 py-3 font-medium text-gray-500 min-w-48">Nama</th>
                  {columns.map((col) => (
                    <th key={col.subject.id} scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">
                      {col.subject.name}
                    </th>
                  ))}
                  <th scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="border-b last:border-none">
                    <th scope="row" className="text-left font-normal px-4 py-2.5 align-middle">
                      <span className="block font-medium text-gray-900 break-words">{s.full_name || s.email}</span>
                    </th>
                    {columns.map((col) => {
                      const avg = averageScore(scoresFor(s.id, col));
                      return (
                        <td key={col.subject.id} className="text-right px-4 py-2.5 tabular-nums text-gray-900 whitespace-nowrap">
                          {formatScore(avg)}
                        </td>
                      );
                    })}
                    <td className="text-right px-4 py-2.5 tabular-nums font-semibold text-gray-900 whitespace-nowrap">
                      {formatAverage(studentAverage(s.id))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-4">
            {columns.map((col) => (
              <section key={col.subject.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <h3 className="px-4 py-3 font-semibold text-gray-900 border-b border-gray-200 bg-gray-50 break-words">
                  {col.subject.name}
                </h3>
                <ul className="divide-y divide-gray-200">
                  {students.map((s) => {
                    const avg = averageScore(scoresFor(s.id, col));
                    if (avg === null) return null;
                    return (
                      <li key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                        <span className="text-sm text-gray-800 break-words">{s.full_name || s.email}</span>
                        <span className="text-sm font-semibold tabular-nums text-gray-900 shrink-0">{formatScore(avg)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
