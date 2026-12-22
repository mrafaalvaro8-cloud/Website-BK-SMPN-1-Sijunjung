'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Appointment } from '@/lib/types';

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  completed: 'bg-blue-100 text-blue-800',
  cancelled: 'bg-gray-100 text-gray-800',
};

const statusLabels: Record<string, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export default function AppointmentsPage() {
  const [list, setList] = useState<Appointment[]>([]);
  const [filter, setFilter] = useState('pending');
  const [error, setError] = useState('');
  const supabase = createClient();

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('appointments')
      .select('*')
      .order('created_at', { ascending: false });
    if (loadError) {
      setError(`Gagal memuat jadwal: ${loadError.message}`);
      return;
    }
    setList((data as Appointment[] | null) ?? []);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: Appointment['status']) => {
    setError('');
    const { error: updateError } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (updateError) {
      setError(`Gagal memperbarui status: ${updateError.message}`);
      return;
    }
    setList(list.map(a => a.id === id ? { ...a, status } : a));
  };

  const deleteAppointment = async (a: Appointment) => {
    setError('');
    if (!window.confirm(`Hapus jadwal "${a.title}"?`)) return;
    const { error: deleteError } = await supabase.from('appointments').delete().eq('id', a.id);
    if (deleteError) {
      setError(`Gagal menghapus jadwal: ${deleteError.message}`);
      return;
    }
    setList((prev) => prev.filter((item) => item.id !== a.id));
  };

  const filtered = filter === 'all' ? list : list.filter(a => a.status === filter);
  const tabs = ['all', 'pending', 'approved', 'rejected', 'completed', 'cancelled'];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Kelola Jadwal</h1>
      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      <div className="flex gap-2 mb-4 sm:mb-6 flex-wrap">
        {tabs.map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            aria-pressed={filter === t}
            className={`min-h-11 sm:min-h-10 px-4 py-2 rounded-lg text-sm transition-colors ${filter === t ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100'}`}
          >
            {t === 'all' ? 'Semua' : statusLabels[t]}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <p className="text-gray-500">Belum ada data</p>
      ) : filtered.map((a) => (
        <div key={a.id} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 mb-3">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
            <div className="min-w-0">
              <h3 className="font-semibold break-words">{a.title}</h3>
              <p className="text-sm text-gray-500 mt-1">{a.preferred_date} {a.preferred_time}</p>
              {a.description && <p className="text-sm text-gray-500 mt-1 whitespace-pre-wrap break-words">{a.description}</p>}
            </div>
            <span className={`self-start shrink-0 px-3 py-1 rounded-full text-xs sm:text-sm ${statusColors[a.status] || 'bg-gray-100 text-gray-800'}`}>
              {statusLabels[a.status] || a.status}
            </span>
          </div>
          <div className="mt-4 flex flex-col sm:flex-row gap-2">
            {a.status === 'pending' && (
              <>
                <button
                  type="button"
                  onClick={() => updateStatus(a.id, 'approved')}
                  className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-green-700 text-white rounded-lg text-sm font-medium hover:bg-green-800 active:bg-green-900 transition-colors"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus(a.id, 'rejected')}
                  className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 active:bg-red-800 transition-colors"
                >
                  Tolak
                </button>
              </>
            )}
            {a.status === 'approved' && (
              <button
                type="button"
                onClick={() => updateStatus(a.id, 'completed')}
                className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:bg-blue-800 transition-colors"
              >
                Tandai Selesai
              </button>
            )}
            <button
              type="button"
              onClick={() => deleteAppointment(a)}
              aria-label={`Hapus jadwal ${a.title}`}
              className="sm:ml-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-white border border-gray-300 text-red-700 rounded-lg text-sm font-medium hover:bg-red-50 active:bg-red-100 transition-colors"
            >
              Hapus
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
