'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Questionnaire } from '@/lib/types';

interface Stats {
  totalQuestionnaires: number;
  totalAnswers: number;
  totalAppointments: number;
  totalAnonymous: number;
  totalGrades: number;
  totalAssessments: number;
  questionnaires: Questionnaire[];
}

export default function ReportsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const supabase = createClient();

  useEffect(() => {
    async function fetchStats() {
      const count = (table: string) =>
        supabase.from(table).select('id', { count: 'exact', head: true });

      const [questionnaires, answers, appointments, anonymous, grades, assessments, list] = await Promise.all([
        count('questionnaires'),
        count('answers'),
        count('appointments'),
        count('anonymous_questions'),
        count('grades'),
        count('assessments'),
        supabase.from('questionnaires').select('id, title').order('created_at', { ascending: false }),
      ]);

      const firstError =
        questionnaires.error || answers.error || appointments.error || anonymous.error ||
        grades.error || assessments.error || list.error;
      if (firstError) {
        setError(`Gagal memuat laporan: ${firstError.message}`);
      }
      setStats({
        totalQuestionnaires: questionnaires.count ?? 0,
        totalAnswers: answers.count ?? 0,
        totalAppointments: appointments.count ?? 0,
        totalAnonymous: anonymous.count ?? 0,
        totalGrades: grades.count ?? 0,
        totalAssessments: assessments.count ?? 0,
        questionnaires: (list.data as Questionnaire[] | null) ?? [],
      });
      setLoading(false);
    }
    fetchStats();
  }, [supabase]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Laporan Statistik</h1>
      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
        {[
          { label: 'Total Kuesioner', value: stats?.totalQuestionnaires || 0, color: 'bg-blue-500' },
          { label: 'Total Jawaban', value: stats?.totalAnswers || 0, color: 'bg-green-500' },
          { label: 'Total Jadwal', value: stats?.totalAppointments || 0, color: 'bg-purple-500' },
          { label: 'Pertanyaan Anonim', value: stats?.totalAnonymous || 0, color: 'bg-orange-500' },
          { label: 'Nilai tercatat', value: stats?.totalGrades || 0, color: 'bg-sky-600' },
          { label: 'Penilaian', value: stats?.totalAssessments || 0, color: 'bg-teal-600' },
        ].map((s) => (
          <div key={s.label} className={`${s.color} rounded-xl p-4 sm:p-5 text-white`}>
            <div className="text-2xl sm:text-3xl font-bold tabular-nums">{s.value}</div>
            <div className="text-xs sm:text-sm opacity-80">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
        <h2 className="font-semibold mb-4">Daftar Kuesioner</h2>
        {loading ? <p className="text-gray-500">Memuat…</p> :
         !stats?.questionnaires?.length ? <p className="text-gray-500">Belum ada data</p> :
         stats.questionnaires.map((q) => (
           <div key={q.id} className="flex justify-between py-3 border-b last:border-none">
             <span className="break-words">{q.title}</span>
           </div>
         ))
        }
      </div>
    </div>
  );
}
