'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { AnonymousQuestion } from '@/lib/types';

export default function AnonymousPage() {
  const [questions, setQuestions] = useState<AnonymousQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [answerText, setAnswerText] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const supabase = createClient();

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi berakhir. Silakan masuk lagi.');
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase
      .from('anonymous_questions')
      .select('*')
      .order('created_at', { ascending: false });
    if (loadError) {
      setError(`Gagal memuat pertanyaan: ${loadError.message}`);
    } else {
      setQuestions((data as AnonymousQuestion[] | null) ?? []);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const submitAnswer = async (id: string) => {
    setError('');
    const answer = (answerText[id] || '').trim();
    if (!answer) {
      setError('Tulis balasan terlebih dahulu.');
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    const now = new Date().toISOString();
    const { error: updateError } = await supabase.from('anonymous_questions').update({
      counselor_answer: answer,
      status: 'answered',
      answered_by: user.id,
      answered_at: now,
    }).eq('id', id);
    if (updateError) {
      setError(`Gagal mengirim balasan: ${updateError.message}`);
      return;
    }
    setQuestions(questions.map(q => q.id === id ? { ...q, counselor_answer: answer, status: 'answered', answered_at: now } : q));
  };

  const deleteQuestion = async (q: AnonymousQuestion) => {
    setError('');
    if (!window.confirm('Hapus pertanyaan anonim ini? Balasannya ikut terhapus.')) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    const { error: deleteError } = await supabase.from('anonymous_questions').delete().eq('id', q.id);
    if (deleteError) {
      setError(`Gagal menghapus pertanyaan: ${deleteError.message}`);
      return;
    }
    setQuestions((prev) => prev.filter((item) => item.id !== q.id));
  };

  const statusColor: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    answered: 'bg-green-100 text-green-800',
    archived: 'bg-gray-100 text-gray-500',
  };

  const statusLabel: Record<string, string> = {
    pending: 'Menunggu Balasan',
    answered: 'Terjawab',
    archived: 'Diarsipkan',
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Pertanyaan Anonim</h1>
      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : questions.length === 0 ? (
        <p className="text-gray-500">Belum ada pertanyaan</p>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => (
            <div key={q.id} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                <span className="text-sm text-gray-500">{q.category || 'Tanpa Kategori'}</span>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-1 rounded-full text-xs ${statusColor[q.status] || 'bg-gray-100'}`}>
                    {statusLabel[q.status] || q.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteQuestion(q)}
                    aria-label="Hapus pertanyaan anonim ini"
                    className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 -mr-1 text-xs text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              </div>
              <p className="text-gray-800 font-medium mb-3 whitespace-pre-wrap break-words">{q.question_text}</p>
              {q.counselor_answer ? (
                <div className="pt-3 border-t border-gray-100">
                  <p className="text-sm text-blue-600 font-medium">Balasan:</p>
                  <p className="text-gray-600 text-sm mt-1 whitespace-pre-wrap break-words">{q.counselor_answer}</p>
                </div>
              ) : (
                <div className="mt-3">
                  <textarea
                    className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full h-24 mb-2 text-sm"
                    placeholder="Tulis balasan…"
                    aria-label="Tulis balasan"
                    value={answerText[q.id] || ''}
                    onChange={e => setAnswerText({ ...answerText, [q.id]: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => submitAnswer(q.id)}
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 active:bg-blue-800 text-sm font-medium transition-colors"
                  >
                    Kirim Balasan
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
