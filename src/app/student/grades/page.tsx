'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ASSESSMENT_TYPE_LABEL, type Assessment, type Grade, type Profile, type Subject } from '@/lib/types';
import { averageScore, formatAssessmentDate, formatAverage, formatScore } from '@/lib/grades';

interface SubjectGroup {
  subject: Subject;
  items: { assessment: Assessment; score: number }[];
  average: number | null;
}

export default function StudentGradesPage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [groups, setGroups] = useState<SubjectGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Sesi berakhir. Silakan masuk lagi.');
        setLoading(false);
        return;
      }
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (profileError) setError(`Gagal memuat profil: ${profileError.message}`);
      const own = (profileData as Profile | null) ?? null;
      setProfile(own);

      const { data: gradeData, error: gradeError } = await supabase
        .from('grades')
        .select('assessment_id, score')
        .eq('student_id', user.id);
      if (gradeError) {
        setError(`Gagal memuat nilai: ${gradeError.message}`);
        setLoading(false);
        return;
      }
      const gradeList = (gradeData as Pick<Grade, 'assessment_id' | 'score'>[] | null) ?? [];
      if (gradeList.length === 0) {
        setGroups([]);
        setLoading(false);
        return;
      }

      const [assessmentRes, subjectRes] = await Promise.all([
        supabase.from('assessments').select('*').in('id', gradeList.map((g) => g.assessment_id)),
        supabase.from('subjects').select('*').order('order_index').order('name'),
      ]);
      const firstError = assessmentRes.error || subjectRes.error;
      if (firstError) setError(`Gagal memuat data: ${firstError.message}`);

      const assessments = (assessmentRes.data as Assessment[] | null) ?? [];
      const subjects = (subjectRes.data as Subject[] | null) ?? [];
      const assessmentById: Record<string, Assessment> = {};
      for (const a of assessments) assessmentById[a.id] = a;
      const subjectById: Record<string, Subject> = {};
      for (const s of subjects) subjectById[s.id] = s;

      const bySubject: Record<string, { assessment: Assessment; score: number }[]> = {};
      for (const g of gradeList) {
        const assessment = assessmentById[g.assessment_id];
        if (!assessment) continue;
        bySubject[assessment.subject_id] ??= [];
        bySubject[assessment.subject_id].push({ assessment, score: Number(g.score) });
      }

      const result: SubjectGroup[] = Object.entries(bySubject)
        .map(([subjectId, items]) => {
          const subject = subjectById[subjectId] ?? { id: subjectId, name: 'Mapel', order_index: 999, created_at: '' };
          const sorted = [...items].sort((a, b) => {
            const dateDiff = b.assessment.assessment_date.localeCompare(a.assessment.assessment_date);
            return dateDiff !== 0 ? dateDiff : b.assessment.created_at.localeCompare(a.assessment.created_at);
          });
          return { subject, items: sorted, average: averageScore(sorted.map((i) => i.score)) };
        })
        .sort((a, b) => {
          const orderDiff = a.subject.order_index - b.subject.order_index;
          return orderDiff !== 0 ? orderDiff : a.subject.name.localeCompare(b.subject.name);
        });
      setGroups(result);
      setLoading(false);
    }
    load();
  }, [supabase]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Nilai Saya</h1>

      {error && (
        <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : profile && !profile.class_id ? (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
          Pilih kelasmu di Dashboard agar nilai bisa ditampilkan.
        </p>
      ) : groups.length === 0 ? (
        <p className="text-gray-500">Belum ada nilai untukmu.</p>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.subject.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <h2 className="px-4 py-3 font-semibold text-gray-900 border-b border-gray-200 bg-gray-50 break-words">
                {g.subject.name}
              </h2>
              <ul className="divide-y divide-gray-200">
                {g.items.map(({ assessment, score }) => (
                  <li key={assessment.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-sm text-gray-700 break-words">
                      {assessment.title} · {ASSESSMENT_TYPE_LABEL[assessment.type]} · {formatAssessmentDate(assessment.assessment_date)}
                    </span>
                    <span className="font-bold tabular-nums text-gray-900 shrink-0">{formatScore(score)}</span>
                  </li>
                ))}
              </ul>
              <p className="px-4 py-2.5 bg-slate-50 border-t border-gray-200 text-sm text-gray-700 tabular-nums">
                Rata-rata {g.subject.name}: <span className="font-semibold text-gray-900">{formatAverage(g.average)}</span>
              </p>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
