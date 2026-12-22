'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { getAllClasses } from '@/lib/classes';

export default function ClassPicker({ userId, initialClass }: { userId: string; initialClass: string | null }) {
  const [value, setValue] = useState(initialClass ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();
  const classes = getAllClasses();

  const save = async () => {
    setSaving(true);
    setMessage('');
    const supabase = createClient();
    const { error } = await supabase.from('profiles').update({ class_id: value || null }).eq('id', userId);
    setSaving(false);
    if (error) {
      setMessage('Gagal menyimpan kelas');
      return;
    }
    setMessage('Kelas tersimpan');
    router.refresh();
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
      <select
        className="border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm w-full sm:w-44"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Pilih kelas"
        name="class_id"
      >
        <option value="">Belum memilih</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
      >
        {saving ? 'Menyimpan…' : 'Simpan'}
      </button>
      {message && <span className="text-xs text-slate-500" aria-live="polite">{message}</span>}
    </div>
  );
}
