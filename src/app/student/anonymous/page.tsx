'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { AnonymousQuestion } from '@/lib/types';

export default function AnonymousPage() {
  const [questions, setQuestions] = useState<AnonymousQuestion[]>([]);
  const [newQ, setNewQ] = useState('');
  const [category, setCategory] = useState('Tekanan Belajar');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const supabase = createClient();

  const categories = ['Tekanan Belajar', 'Hubungan Sosial', 'Gangguan Emosi', 'Pola Asuh Keluarga', 'Rencana Karier', 'Lainnya'];

  const loadAnswered = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    const { data, error: loadError } = await supabase
      .from('anonymous_questions')
      .select('*')
      .eq('status', 'answered')
      .order('created_at', { ascending: false });
    if (loadError) {
      setError(`Gagal memuat pertanyaan: ${loadError.message}`);
      return;
    }
    setError('');
    setQuestions((data as AnonymousQuestion[] | null) ?? []);
  }, [supabase]);

  useEffect(() => {
    loadAnswered();
  }, [loadAnswered]);

  const handleSubmit = async () => {
    if (!newQ.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setMessage('Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    setSending(true);
    setMessage('');
    const { error } = await supabase.from('anonymous_questions').insert({ question_text: newQ.trim(), category });
    setSending(false);
    if (error) {
      setMessage(`Gagal mengirim pertanyaan: ${error.message}`);
      return;
    }
    setNewQ('');
    setMessage('Pertanyaan terkirim. Identitasmu tidak disimpan.');
    await loadAnswered();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Pertanyaan Anonim</h1>
      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-6 sm:mb-8">
        <p className="text-gray-500 text-sm mb-4">Pertanyaan Anda dikirim anonim ke guru BK — bicara bebas, identitas aman.</p>
        <select
          className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 mb-3 w-full text-sm"
          value={category}
          onChange={e => setCategory(e.target.value)}
          aria-label="Kategori pertanyaan"
        >
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <textarea
          className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full h-24 mb-3 text-sm"
          placeholder="Tulis pertanyaan Anda…"
          aria-label="Pertanyaan anonim"
          value={newQ}
          onChange={e => setNewQ(e.target.value)}
        />
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={sending}
            className="inline-flex items-center justify-center min-h-11 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            {sending ? 'Mengirim…' : 'Kirim Pertanyaan'}
          </button>
          {message && <span className="text-sm text-gray-600" aria-live="polite">{message}</span>}
        </div>
      </div>

      <h2 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">Pertanyaan yang Sudah Dijawab</h2>
      <div className="space-y-4">
        {questions.length === 0 ? (
          <p className="text-gray-500">Belum ada pertanyaan yang dijawab</p>
        ) : questions.map((q) => (
          <div key={q.id} className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex flex-wrap justify-between gap-2 text-sm text-gray-500 mb-2">
              <span>{q.category || 'Tanpa Kategori'}</span>
              <span>{new Date(q.created_at).toLocaleDateString('id')}</span>
            </div>
            <p className="text-gray-800 font-medium whitespace-pre-wrap break-words">{q.question_text}</p>
            {q.counselor_answer && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <p className="text-sm text-blue-600 font-medium">Jawaban Guru:</p>
                <p className="text-gray-600 text-sm mt-1 whitespace-pre-wrap break-words">{q.counselor_answer}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
