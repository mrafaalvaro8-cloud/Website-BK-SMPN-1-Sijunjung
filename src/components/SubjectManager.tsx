'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getAllClasses, getClassLabel } from '@/lib/classes';
import type { Profile, Subject, TeachingAssignment } from '@/lib/types';

const classes = getAllClasses();

export default function SubjectManager({ refreshToken = 0 }: { refreshToken?: number }) {
  const supabase = createClient();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Profile[]>([]);
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([]);
  const [subjectDrafts, setSubjectDrafts] = useState<Record<string, string>>({});
  const [newSubject, setNewSubject] = useState('');
  const [newTeacher, setNewTeacher] = useState('');
  const [newSubjectId, setNewSubjectId] = useState('');
  const [newClass, setNewClass] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    const [subjectRes, profileRes, assignmentRes] = await Promise.all([
      supabase.from('subjects').select('*').order('order_index').order('name'),
      supabase.from('profiles').select('*').eq('role', 'guru').order('full_name'),
      supabase.from('teaching_assignments').select('*').order('created_at'),
    ]);
    const firstError = subjectRes.error || profileRes.error || assignmentRes.error;
    if (firstError) setError(`Gagal memuat data mapel: ${firstError.message}`);
    const list = (subjectRes.data as Subject[] | null) ?? [];
    setSubjects(list);
    const drafts: Record<string, string> = {};
    for (const s of list) drafts[s.id] = s.name;
    setSubjectDrafts(drafts);
    setTeachers((profileRes.data as Profile[] | null) ?? []);
    setAssignments((assignmentRes.data as TeachingAssignment[] | null) ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load, refreshToken]);

  const teacherName = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of teachers) map[p.id] = p.full_name || p.email;
    return map;
  }, [teachers]);

  const subjectById = useMemo(() => {
    const map: Record<string, Subject> = {};
    for (const s of subjects) map[s.id] = s;
    return map;
  }, [subjects]);

  const sortedAssignments = useMemo(() => {
    return [...assignments].sort((a, b) => {
      const orderDiff = (subjectById[a.subject_id]?.order_index ?? 0) - (subjectById[b.subject_id]?.order_index ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return a.class_id.localeCompare(b.class_id);
    });
  }, [assignments, subjectById]);

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const name = newSubject.trim().replace(/\s+/g, ' ');
    if (!name) {
      setError('Nama mapel tidak boleh kosong.');
      return;
    }
    setAdding(true);
    const nextOrder = subjects.reduce((max, s) => Math.max(max, s.order_index), 0) + 1;
    const { data, error: insertError } = await supabase
      .from('subjects')
      .insert({ name, order_index: nextOrder })
      .select()
      .single();
    setAdding(false);
    if (insertError) {
      setError(insertError.code === '23505' ? `Mapel "${name}" sudah ada.` : `Gagal menyimpan: ${insertError.message}`);
      return;
    }
    const created = data as Subject;
    setSubjects((prev) => [...prev, created]);
    setSubjectDrafts((prev) => ({ ...prev, [created.id]: created.name }));
    setNewSubject('');
    setInfo(`Mapel "${created.name}" tersimpan.`);
  };

  const renameSubject = async (subject: Subject) => {
    const name = (subjectDrafts[subject.id] ?? '').trim().replace(/\s+/g, ' ');
    if (!name) {
      setError('Nama mapel tidak boleh kosong.');
      return;
    }
    if (name === subject.name) return;
    setError('');
    setInfo('');
    setSavingId(subject.id);
    const { error: updateError } = await supabase.from('subjects').update({ name }).eq('id', subject.id);
    setSavingId(null);
    if (updateError) {
      setError(updateError.code === '23505' ? `Mapel "${name}" sudah ada.` : `Gagal menyimpan: ${updateError.message}`);
      return;
    }
    setSubjects((prev) => prev.map((s) => (s.id === subject.id ? { ...s, name } : s)));
    setSubjectDrafts((prev) => ({ ...prev, [subject.id]: name }));
    setInfo(`Mapel "${name}" tersimpan.`);
  };

  const deleteSubject = async (subject: Subject) => {
    if (!window.confirm('Hapus mapel ini? Penugasan guru untuk mapel ini ikut terhapus.')) return;
    setError('');
    setInfo('');
    const { error: deleteError } = await supabase.from('subjects').delete().eq('id', subject.id);
    if (deleteError) {
      setError(
        deleteError.code === '23503'
          ? 'Mapel masih memiliki penilaian. Hapus penilaiannya dulu.'
          : `Gagal menghapus: ${deleteError.message}`
      );
      return;
    }
    setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
    setAssignments((prev) => prev.filter((a) => a.subject_id !== subject.id));
    setInfo(`Mapel "${subject.name}" dihapus.`);
  };

  const assign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!newTeacher || !newSubjectId || !newClass) {
      setError('Pilih guru, mapel, dan kelas terlebih dahulu.');
      return;
    }
    setAssigning(true);
    const { data, error: upsertError } = await supabase
      .from('teaching_assignments')
      .upsert(
        { teacher_id: newTeacher, subject_id: newSubjectId, class_id: newClass },
        { onConflict: 'subject_id,class_id' }
      )
      .select()
      .single();
    setAssigning(false);
    if (upsertError) {
      setError(`Gagal menyimpan: ${upsertError.message}`);
      return;
    }
    const saved = data as TeachingAssignment;
    setAssignments((prev) => [
      ...prev.filter((a) => !(a.subject_id === saved.subject_id && a.class_id === saved.class_id)),
      saved,
    ]);
    setInfo('Penugasan tersimpan.');
  };

  const removeAssignment = async (assignment: TeachingAssignment) => {
    setError('');
    setInfo('');
    const { error: deleteError } = await supabase.from('teaching_assignments').delete().eq('id', assignment.id);
    if (deleteError) {
      setError(`Gagal menghapus: ${deleteError.message}`);
      return;
    }
    setAssignments((prev) => prev.filter((a) => a.id !== assignment.id));
    setInfo('Penugasan dihapus.');
  };

  if (loading) return <p className="text-gray-500 mt-6">Memuat mapel…</p>;

  return (
    <div className="mt-8 space-y-6">
      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}
      {info && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2" aria-live="polite">{info}</p>
      )}

      <section className="bg-white rounded-xl border border-gray-200 p-4">
        <h2 className="font-semibold text-gray-900 mb-3">Mata Pelajaran</h2>
        {subjects.length === 0 ? (
          <p className="text-sm text-gray-500 mb-3">Belum ada mata pelajaran.</p>
        ) : (
          <ul className="divide-y divide-gray-200 mb-4">
            {subjects.map((s) => {
              const draftName = subjectDrafts[s.id] ?? s.name;
              const unchanged = draftName.trim().replace(/\s+/g, ' ') === s.name;
              return (
                <li key={s.id} className="py-2 flex flex-col sm:flex-row gap-2 sm:items-center">
                  <input
                    className="flex-1 min-w-0 border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                    value={draftName}
                    onChange={(e) => setSubjectDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))}
                    aria-label={`Nama mapel ${s.name}`}
                  />
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => renameSubject(s)}
                      disabled={savingId === s.id || unchanged}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {savingId === s.id ? 'Menyimpan…' : 'Simpan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSubject(s)}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-white border border-gray-300 text-red-700 text-sm font-medium rounded-lg hover:bg-red-50 active:bg-red-100 transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <form onSubmit={addSubject} className="flex flex-col sm:flex-row gap-2">
          <input
            className="flex-1 min-w-0 border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
            placeholder="Nama mapel"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            aria-label="Nama mapel baru"
          />
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            {adding ? 'Menyimpan…' : 'Tambah Mapel'}
          </button>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 p-4">
        <h2 className="font-semibold text-gray-900 mb-3">Penugasan Guru</h2>
        {teachers.length === 0 ? (
          <p className="text-sm text-gray-500 mb-3">Belum ada akun Guru. Ubah peran pengguna di daftar atas terlebih dahulu.</p>
        ) : (
          <form onSubmit={assign} className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-4">
            <select
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              value={newTeacher}
              onChange={(e) => setNewTeacher(e.target.value)}
              aria-label="Guru"
            >
              <option value="">Pilih guru…</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.full_name || t.email}</option>
              ))}
            </select>
            <select
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              value={newSubjectId}
              onChange={(e) => setNewSubjectId(e.target.value)}
              aria-label="Mapel"
            >
              <option value="">Pilih mapel…</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              value={newClass}
              onChange={(e) => setNewClass(e.target.value)}
              aria-label="Kelas"
            >
              <option value="">Pilih kelas…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={assigning}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              {assigning ? 'Menyimpan…' : 'Tetapkan'}
            </button>
          </form>
        )}
        {sortedAssignments.length === 0 ? (
          <p className="text-sm text-gray-500">Belum ada penugasan.</p>
        ) : (
          <ul className="divide-y divide-gray-200">
            {sortedAssignments.map((a) => (
              <li key={a.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="flex-1 min-w-0 text-sm text-gray-800 break-words">
                  {teacherName[a.teacher_id] ?? 'Guru'}{' — '}
                  {subjectById[a.subject_id]?.name ?? 'Mapel'}{' — '}
                  {getClassLabel(a.class_id)}
                </span>
                <button
                  type="button"
                  onClick={() => removeAssignment(a)}
                  className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-white border border-gray-300 text-red-700 text-sm font-medium rounded-lg hover:bg-red-50 active:bg-red-100 transition-colors shrink-0"
                >
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
