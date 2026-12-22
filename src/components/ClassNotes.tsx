'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getClassLabel } from '@/lib/classes';
import type { NoteCategory, Profile, StudentNote } from '@/lib/types';

const CATEGORIES: { value: NoteCategory; label: string; className: string }[] = [
  { value: 'pelanggaran', label: 'Pelanggaran', className: 'bg-red-100 text-red-700' },
  { value: 'prestasi', label: 'Prestasi', className: 'bg-green-100 text-green-700' },
  { value: 'perlu_konseling', label: 'Perlu Konseling', className: 'bg-amber-100 text-amber-800' },
  { value: 'lainnya', label: 'Lainnya', className: 'bg-slate-100 text-slate-700' },
];

function categoryInfo(value: string) {
  return CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[3];
}

export default function ClassNotes({ profile }: { profile: Profile }) {
  const supabase = createClient();
  const classId = profile.class_id ?? '';
  const [students, setStudents] = useState<Profile[]>([]);
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [studentId, setStudentId] = useState('');
  const [category, setCategory] = useState<NoteCategory>('perlu_konseling');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    setError('');
    if (!classId) {
      setLoading(false);
      return;
    }
    const { data: studentData, error: studentError } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'siswa')
      .eq('class_id', classId)
      .order('full_name');
    if (studentError) {
      setError(`Gagal memuat siswa: ${studentError.message}`);
      setLoading(false);
      return;
    }
    const list = (studentData as Profile[] | null) ?? [];
    setStudents(list);
    setStudentId((prev) => (list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ''));

    const { data: noteData, error: noteError } = await supabase
      .from('student_notes')
      .select('*')
      .eq('class_id', classId)
      .order('created_at', { ascending: false });
    if (noteError) setError(`Gagal memuat catatan: ${noteError.message}`);
    else setNotes((noteData as StudentNote[] | null) ?? []);
    setLoading(false);
  }, [supabase, classId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const text = note.trim();
    if (!classId || !studentId || !text) {
      setError('Pilih siswa dan tulis catatan terlebih dahulu.');
      return;
    }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error: insertError } = await supabase.from('student_notes').insert({
      student_id: studentId,
      class_id: classId,
      author_id: user?.id,
      category,
      note: text,
    });
    setSaving(false);
    if (insertError) {
      setError(`Gagal menyimpan catatan: ${insertError.message}`);
      return;
    }
    setNote('');
    setInfo('Catatan tersimpan dan dapat dilihat Guru BK.');
    await load();
  };

  const remove = async (id: string) => {
    setError('');
    const { error: deleteError } = await supabase.from('student_notes').delete().eq('id', id);
    if (deleteError) setError(`Gagal menghapus catatan: ${deleteError.message}`);
    else await load();
  };

  const studentName = (id: string) => {
    const s = students.find((x) => x.id === id);
    return s ? (s.full_name || s.email) : '-';
  };

  return (
    <section>
      <h2 className="font-bold text-gray-900 mb-1">Catatan Siswa</h2>
      <p className="text-sm text-gray-500 mb-3">Catatan ini dapat dibaca Guru BK sebagai informasi dari guru kelas.</p>

      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : !classId ? (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
          Kelas Anda belum diatur. Hubungi Guru BK untuk mengatur kelas.
        </p>
      ) : (
        <>
          <form onSubmit={submit} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 mb-4 sm:mb-6 space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <label className="block text-sm">
                <span className="text-gray-600 font-medium">Siswa ({getClassLabel(classId)})</span>
                <select
                  className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                >
                  {students.length === 0 && <option value="">Belum ada siswa</option>}
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.full_name || s.email}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-gray-600 font-medium">Kategori</span>
                <select
                  className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NoteCategory)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-sm">
              <span className="text-gray-600 font-medium">Catatan</span>
              <textarea
                className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tulis kejadian, prestasi, atau hal yang perlu ditindaklanjuti Guru BK"
              />
            </label>
            <button
              type="submit"
              disabled={saving || students.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Menyimpan…' : 'Tambah Catatan'}
            </button>
          </form>

          {info && <p className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2" aria-live="polite">{info}</p>}

          <h3 className="font-bold text-gray-800 mb-3">Catatan Kelas</h3>
          {notes.length === 0 ? (
            <p className="text-gray-500 text-sm">Belum ada catatan.</p>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => {
                const cat = categoryInfo(n.category);
                return (
                  <div key={n.id} className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-gray-900 break-words">{studentName(n.student_id)}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${cat.className}`}>{cat.label}</span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap break-words">{n.note}</p>
                        <p className="text-xs text-gray-500 mt-2">{new Date(n.created_at).toLocaleString('id-ID')}</p>
                      </div>
                      {n.author_id === profile.id && (
                        <button
                          type="button"
                          onClick={() => remove(n.id)}
                          className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-2 -mr-1 text-xs text-red-600 hover:underline shrink-0"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
