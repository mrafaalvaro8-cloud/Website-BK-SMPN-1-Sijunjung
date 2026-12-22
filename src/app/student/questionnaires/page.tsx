'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Question, Questionnaire } from '@/lib/types';

export default function QuestionnairesPage() {
  const [list, setList] = useState<Questionnaire[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const questionReqRef = useRef(0);
  const openIdRef = useRef<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Sesi berakhir. Silakan masuk lagi.');
        setLoading(false);
        return;
      }
      const { data: profile } = await supabase.from('profiles').select('class_id').eq('id', user.id).maybeSingle();
      const now = new Date().toISOString();
      let query = supabase
        .from('questionnaires')
        .select('*')
        .eq('is_active', true)
        .lte('starts_at', now)
        .order('created_at', { ascending: false });
      if (profile?.class_id) {
        query = query.or(`class_id.is.null,class_id.eq.${profile.class_id}`);
      } else {
        query = query.is('class_id', null);
      }
      const { data, error: loadError } = await query;
      if (loadError) {
        setError(`Gagal memuat kuesioner: ${loadError.message}`);
        setLoading(false);
        return;
      }
      const active = ((data as Questionnaire[] | null) ?? []).filter(
        (q) => !q.ends_at || new Date(q.ends_at) >= new Date()
      );
      setList(active);

      const { data: mine } = await supabase.from('answers').select('questionnaire_id').eq('student_id', user.id);
      setDoneIds(new Set(((mine as { questionnaire_id: string }[] | null) ?? []).map((a) => a.questionnaire_id)));
      setLoading(false);
    }
    load();
  }, [supabase]);

  const toggleQuestionnaire = async (id: string) => {
    if (openId === id) {
      questionReqRef.current += 1;
      openIdRef.current = null;
      setOpenId(null);
      return;
    }
    const reqId = ++questionReqRef.current;
    openIdRef.current = id;
    setOpenId(id);
    setQuestions([]);
    setAnswers({});
    setMessage('');
    setError('');
    setLoadingQuestions(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (reqId !== questionReqRef.current) return;
      setError('Sesi berakhir. Silakan masuk lagi.');
      setOpenId(null);
      setLoadingQuestions(false);
      return;
    }
    const [questionsRes, answersRes] = await Promise.all([
      supabase.from('questions').select('*').eq('questionnaire_id', id).order('order_index'),
      supabase.from('answers').select('question_id, answer_text, answer_value')
        .eq('questionnaire_id', id)
        .eq('student_id', user.id),
    ]);
    if (reqId !== questionReqRef.current) return;

    if (answersRes.error) {
      setError(`Gagal memuat jawaban tersimpan: ${answersRes.error.message}`);
      setOpenId(null);
      setLoadingQuestions(false);
      return;
    }

    if (questionsRes.error) {
      setError(`Gagal memuat soal: ${questionsRes.error.message}`);
      setQuestions([]);
    } else {
      setQuestions((questionsRes.data as Question[] | null) ?? []);
    }

    const saved: Record<string, string> = {};
    const savedRows = (answersRes.data as { question_id: string; answer_text: string | null; answer_value: string | null }[] | null) ?? [];
    for (const row of savedRows) {
      saved[row.question_id] = row.answer_text ?? row.answer_value ?? '';
    }
    setAnswers(saved);
    setLoadingQuestions(false);
  };

  const submitAnswers = async (questionnaire: Questionnaire) => {
    if (questions.length === 0) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setMessage('Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    const missing = questions.filter((q) => !answers[q.id]?.trim());
    if (missing.length > 0) {
      setMessage('Masih ada pertanyaan yang belum dijawab.');
      return;
    }
    setSubmitting(true);
    setError('');
    const rows = questions.map((q) => ({
      questionnaire_id: questionnaire.id,
      student_id: user.id,
      question_id: q.id,
      answer_text: q.question_type === 'text' || q.question_type === 'multiple_choice' ? answers[q.id] : null,
      answer_value: q.question_type === 'rating' || q.question_type === 'scale' ? answers[q.id] : null,
    }));
    const { error: submitError } = await supabase
      .from('answers')
      .upsert(rows, { onConflict: 'questionnaire_id,student_id,question_id' });
    setSubmitting(false);
    if (submitError) {
      setMessage(`Gagal mengirim jawaban: ${submitError.message}`);
      return;
    }
    setDoneIds((prev) => new Set(prev).add(questionnaire.id));
    if (openIdRef.current === questionnaire.id) {
      questionReqRef.current += 1;
      openIdRef.current = null;
      setOpenId(null);
    }
    setMessage('Jawaban terkirim. Terima kasih!');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Kuesioner Saya</h1>
      {message && <p className="mb-4 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2" aria-live="polite">{message}</p>}
      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : list.length === 0 ? (
        <p className="text-gray-500">Tidak ada kuesioner yang harus diisi</p>
      ) : (
        <div className="space-y-4">
          {list.map((q) => (
            <div key={q.id} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 text-base sm:text-lg break-words">
                    {q.title}
                    {doneIds.has(q.id) && <span className="ml-2 align-middle text-xs font-medium text-green-700 bg-green-100 px-2 py-0.5 rounded-full whitespace-nowrap">Sudah diisi</span>}
                  </h3>
                  {q.description && <p className="text-gray-500 text-sm mt-1 break-words">{q.description}</p>}
                  <p className="text-sm text-gray-500 mt-1">
                    {q.ends_at ? `Batas akhir: ${new Date(q.ends_at).toLocaleDateString('id')}` : 'Tanpa batas akhir'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleQuestionnaire(q.id)}
                  className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:bg-blue-800 shrink-0 transition-colors"
                >
                  {openId === q.id ? 'Tutup' : doneIds.has(q.id) ? 'Ubah Jawaban' : 'Isi'}
                </button>
              </div>

              {openId === q.id && (
                <div className="mt-5 pt-5 border-t border-gray-100">
                  {loadingQuestions ? (
                    <p className="text-gray-500 text-sm">Memuat soal…</p>
                  ) : questions.length === 0 ? (
                    <p className="text-gray-500 text-sm">Belum ada soal pada kuesioner ini.</p>
                  ) : (
                    <div className="space-y-5">
                      {questions.map((question, index) => {
                        const fieldId = `question-${question.id}`;
                        return (
                          <div key={question.id}>
                            <label htmlFor={fieldId} className="block text-sm font-medium text-gray-800 mb-1.5">
                              {index + 1}. {question.question_text}
                            </label>
                            {question.question_type === 'text' ? (
                              <textarea
                                id={fieldId}
                                className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full text-sm"
                                rows={3}
                                value={answers[question.id] || ''}
                                onChange={(e) => setAnswers({ ...answers, [question.id]: e.target.value })}
                              />
                            ) : question.question_type === 'multiple_choice' ? (
                              <select
                                id={fieldId}
                                className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full text-sm"
                                value={answers[question.id] || ''}
                                onChange={(e) => setAnswers({ ...answers, [question.id]: e.target.value })}
                              >
                                <option value="">Pilih jawaban…</option>
                                {(question.options ?? []).map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <select
                                id={fieldId}
                                className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full text-sm"
                                value={answers[question.id] || ''}
                                onChange={(e) => setAnswers({ ...answers, [question.id]: e.target.value })}
                              >
                                <option value="">Pilih nilai…</option>
                                {Array.from({ length: question.max_value ?? 5 }, (_, i) => i + 1).map((n) => (
                                  <option key={n} value={String(n)}>{n}</option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => submitAnswers(q)}
                        disabled={submitting}
                        className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 px-5 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
                      >
                        {submitting ? 'Mengirim…' : 'Kirim Jawaban'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
