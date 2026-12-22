'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { CLASSES, getClassLabel } from '@/lib/classes';
import type { Question, QuestionType, Questionnaire } from '@/lib/types';

export default function QuestionnairesPage() {
  const [list, setList] = useState<Questionnaire[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState('all');
  const [endsAt, setEndsAt] = useState('');
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('text');
  const [optionsText, setOptionsText] = useState('');
  const [maxValue, setMaxValue] = useState('5');
  const supabase = createClient();
  const questionsReqRef = useRef(0);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('questionnaires')
      .select('*')
      .order('created_at', { ascending: false });
    if (loadError) {
      setError(`Gagal memuat kuesioner: ${loadError.message}`);
      return;
    }
    setList((data as Questionnaire[] | null) ?? []);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const loadQuestions = useCallback(async (questionnaireId: string) => {
    const reqId = ++questionsReqRef.current;
    setQuestionsLoading(true);
    const { data, error: qError } = await supabase
      .from('questions')
      .select('*')
      .eq('questionnaire_id', questionnaireId)
      .order('order_index');
    if (reqId !== questionsReqRef.current) return;
    setQuestionsLoading(false);
    if (qError) {
      setError(`Gagal memuat soal: ${qError.message}`);
      setQuestions([]);
      return;
    }
    setQuestions((data as Question[] | null) ?? []);
  }, [supabase]);

  const handleCreate = async () => {
    setError('');
    if (!title.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data: created, error: insertError } = await supabase
      .from('questionnaires')
      .insert({
        title: title.trim(),
        description: description.trim() || null,
        class_id: classId === 'all' ? null : classId,
        starts_at: new Date().toISOString(),
        ends_at: endsAt ? new Date(`${endsAt}T23:59:59`).toISOString() : null,
        created_by: user?.id ?? null,
      })
      .select()
      .single();
    if (insertError) {
      setError(`Gagal membuat kuesioner: ${insertError.message}`);
      return;
    }
    setShowCreate(false);
    setTitle('');
    setDescription('');
    setClassId('all');
    setEndsAt('');
    await load();
    if (created) {
      questionsReqRef.current++;
      setOpenId((created as Questionnaire).id);
      setQuestions([]);
      setQuestionsLoading(false);
    }
  };

  const toggleActive = async (id: string, active: boolean) => {
    setError('');
    const { error: updateError } = await supabase.from('questionnaires').update({ is_active: !active }).eq('id', id);
    if (updateError) {
      setError(`Gagal mengubah status: ${updateError.message}`);
      return;
    }
    setList(list.map(q => q.id === id ? { ...q, is_active: !active } : q));
  };

  const toggleQuestions = async (id: string) => {
    if (openId === id) {
      questionsReqRef.current++;
      setOpenId(null);
      setQuestions([]);
      setQuestionsLoading(false);
      return;
    }
    setOpenId(id);
    setQuestions([]);
    setQuestionText('');
    setOptionsText('');
    setQuestionType('text');
    setMaxValue('5');
    await loadQuestions(id);
  };

  const addQuestion = async (questionnaireId: string) => {
    setError('');
    if (!questionText.trim()) return;
    const options = questionType === 'multiple_choice'
      ? optionsText.split(',').map((o) => o.trim()).filter(Boolean)
      : null;
    if (questionType === 'multiple_choice' && (!options || options.length < 2)) {
      setError('Isi minimal 2 pilihan, dipisah koma.');
      return;
    }
    const { error: insertError } = await supabase.from('questions').insert({
      questionnaire_id: questionnaireId,
      question_text: questionText.trim(),
      question_type: questionType,
      options,
      max_value: questionType === 'rating' || questionType === 'scale' ? Number(maxValue) || 5 : null,
      order_index: questions.reduce((max, q) => Math.max(max, q.order_index), -1) + 1,
    });
    if (insertError) {
      setError(`Gagal menambah soal: ${insertError.message}`);
      return;
    }
    setQuestionText('');
    setOptionsText('');
    await loadQuestions(questionnaireId);
  };

  const deleteQuestion = async (questionnaireId: string, id: string) => {
    setError('');
    if (!window.confirm('Hapus soal ini? Jawaban siswa untuk soal ini ikut terhapus.')) return;
    const { error: deleteError } = await supabase.from('questions').delete().eq('id', id);
    if (deleteError) {
      setError(`Gagal menghapus soal: ${deleteError.message}`);
      return;
    }
    await loadQuestions(questionnaireId);
  };

  const deleteQuestionnaire = async (q: Questionnaire) => {
    setError('');
    if (!window.confirm(`Hapus kuesioner "${q.title}"? Semua soal dan jawaban di dalamnya ikut terhapus.`)) return;
    const { error: deleteError } = await supabase.from('questionnaires').delete().eq('id', q.id);
    if (deleteError) {
      setError(`Gagal menghapus kuesioner: ${deleteError.message}`);
      return;
    }
    setList((prev) => prev.filter((item) => item.id !== q.id));
    if (openId === q.id) {
      questionsReqRef.current++;
      setOpenId(null);
      setQuestions([]);
      setQuestionsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold">Kelola Kuesioner</h1>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors"
        >
          {showCreate ? 'Batal' : '+ Buat Kuesioner'}
        </button>
      </div>

      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}

      {showCreate && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-4 sm:mb-6">
          <input
            className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full mb-3 text-sm"
            placeholder="Judul"
            aria-label="Judul kuesioner"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
          <textarea
            className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full mb-3 text-sm"
            placeholder="Deskripsi (opsional)"
            aria-label="Deskripsi kuesioner"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
            <select
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              value={classId}
              onChange={e => setClassId(e.target.value)}
              aria-label="Kelas sasaran"
            >
              <option value="all">Semua Kelas</option>
              {CLASSES.flatMap(({ grade, sections }) => sections.map(s => (
                <option key={`${grade}.${s}`} value={`${grade}.${s}`}>{getClassLabel(`${grade}.${s}`)}</option>
              )))}
            </select>
            <input
              type="date"
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              value={endsAt}
              onChange={e => setEndsAt(e.target.value)}
              aria-label="Batas akhir"
            />
          </div>
          <button
            type="button"
            onClick={handleCreate}
            className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors"
          >
            Buat
          </button>
        </div>
      )}

      <div className="space-y-3">
        {list.length === 0 ? (
          <p className="text-gray-500">Belum ada kuesioner</p>
        ) : list.map((q) => (
          <div key={q.id} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold break-words">{q.title}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {q.class_id ? `Kelas: ${getClassLabel(q.class_id)}` : 'Semua Kelas'} · Batas: {q.ends_at ? new Date(q.ends_at).toLocaleDateString('id') : 'Tanpa batas'}
                </p>
              </div>
              <div className="flex gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => toggleQuestions(q.id)}
                  aria-expanded={openId === q.id}
                  aria-controls={`questions-panel-${q.id}`}
                  className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 rounded-lg text-sm bg-blue-50 text-blue-700 hover:bg-blue-100 active:bg-blue-200 transition-colors"
                >
                  {openId === q.id ? 'Tutup Soal' : 'Kelola Soal'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleActive(q.id, q.is_active)}
                  aria-pressed={q.is_active}
                  className={`inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 rounded-lg text-sm transition-colors ${q.is_active ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                >
                  {q.is_active ? 'Aktif' : 'Nonaktif'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteQuestionnaire(q)}
                  aria-label={`Hapus kuesioner ${q.title}`}
                  className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 rounded-lg text-sm bg-white border border-gray-300 text-red-700 hover:bg-red-50 active:bg-red-100 transition-colors"
                >
                  Hapus
                </button>
              </div>
            </div>

            {openId === q.id && (
              <div id={`questions-panel-${q.id}`} className="mt-5 pt-5 border-t border-gray-100">
                {questionsLoading ? (
                  <p className="text-sm text-gray-500 mb-4">Memuat soal…</p>
                ) : questions.length === 0 ? (
                  <p className="text-sm text-gray-500 mb-4">Belum ada soal.</p>
                ) : (
                  <ol className="space-y-2 mb-5">
                    {questions.map((question, index) => (
                      <li key={question.id} className="flex justify-between items-start gap-3 text-sm">
                        <span className="min-w-0 break-words">
                          <span className="font-medium">{index + 1}. {question.question_text}</span>
                          <span className="ml-2 text-xs text-gray-500">
                            ({question.question_type === 'multiple_choice' ? (question.options ?? []).join(' / ') : question.question_type === 'text' ? 'teks' : `skala 1-${question.max_value ?? 5}`})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteQuestion(q.id, question.id)}
                          aria-label={`Hapus soal ${index + 1}`}
                          className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-2 -mr-1 text-xs text-red-600 hover:underline shrink-0"
                        >
                          Hapus
                        </button>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="bg-gray-50 rounded-lg p-3 sm:p-4 space-y-3">
                  <p className="text-sm font-medium text-gray-700">Tambah soal</p>
                  <input
                    className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 w-full text-sm"
                    placeholder="Tulis pertanyaan"
                    aria-label="Teks soal"
                    value={questionText}
                    onChange={e => setQuestionText(e.target.value)}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                      value={questionType}
                      onChange={e => setQuestionType(e.target.value as QuestionType)}
                      aria-label="Tipe soal"
                    >
                      <option value="text">Teks bebas</option>
                      <option value="multiple_choice">Pilihan ganda</option>
                      <option value="rating">Skala penilaian</option>
                      <option value="scale">Skala</option>
                    </select>
                    {questionType === 'multiple_choice' && (
                      <input
                        className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm sm:col-span-2"
                        placeholder="Pilihan 1, Pilihan 2, …"
                        aria-label="Pilihan jawaban"
                        value={optionsText}
                        onChange={e => setOptionsText(e.target.value)}
                      />
                    )}
                    {(questionType === 'rating' || questionType === 'scale') && (
                      <input
                        type="number"
                        min={2}
                        max={10}
                        className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                        value={maxValue}
                        onChange={e => setMaxValue(e.target.value)}
                        aria-label="Nilai maksimum"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => addQuestion(q.id)}
                    disabled={questionsLoading}
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
                  >
                    Tambah Soal
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
