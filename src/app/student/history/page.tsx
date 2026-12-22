'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { CounselingSession } from '@/lib/types';

export default function HistoryPage() {
  const [sessions, setSessions] = useState<CounselingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Sesi berakhir. Silakan masuk lagi.');
        setLoading(false);
        return;
      }
      const { data, error: loadError } = await supabase
        .from('counseling_sessions')
        .select('*')
        .order('scheduled_at', { ascending: false });
      if (loadError) setError(`Gagal memuat riwayat: ${loadError.message}`);
      else setSessions((data as CounselingSession[] | null) ?? []);
      setLoading(false);
    }
    load();
  }, [supabase]);

  const statusColor: Record<string, string> = {
    scheduled: 'bg-yellow-100 text-yellow-800',
    in_progress: 'bg-blue-100 text-blue-800',
    completed: 'bg-green-100 text-green-800',
    cancelled: 'bg-gray-100 text-gray-800',
  };

  const statusLabel: Record<string, string> = {
    scheduled: 'Dijadwalkan',
    in_progress: 'Berlangsung',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Riwayat Konseling</h1>
      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : sessions.length === 0 ? (
        <p className="text-gray-500">Belum ada riwayat konseling</p>
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => (
            <div key={s.id} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 break-words">{s.title}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {s.scheduled_at ? new Date(s.scheduled_at).toLocaleDateString('id') : 'Belum dijadwalkan'} · {s.session_type === 'individual' ? 'Individu' : 'Kelompok'}
                  </p>
                  {s.notes && <p className="text-sm text-gray-500 mt-2 whitespace-pre-wrap break-words">{s.notes}</p>}
                </div>
                <span className={`self-start shrink-0 px-3 py-1 rounded-full text-xs sm:text-sm ${statusColor[s.status] || 'bg-gray-100'}`}>
                  {statusLabel[s.status] || s.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
