'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { todayLocalISO } from '@/lib/dates';
import type { Appointment } from '@/lib/types';

const statusLabel: Record<string, string> = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

const statusColor: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  completed: 'bg-blue-100 text-blue-800',
  cancelled: 'bg-gray-100 text-gray-800',
};

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const supabase = createClient();

  const loadAppointments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    const { data, error: loadError } = await supabase
      .from('appointments')
      .select('*')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false });
    if (loadError) setError(`Gagal memuat jadwal: ${loadError.message}`);
    setAppointments((data as Appointment[] | null) ?? []);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sesi login tidak ditemukan. Silakan masuk kembali.');
      return;
    }
    setSaving(true);
    const { error: insertError } = await supabase.from('appointments').insert({
      student_id: user.id,
      title,
      description: description || null,
      preferred_date: date,
      preferred_time: time,
    });
    setSaving(false);
    if (insertError) {
      setError(`Gagal mengirim pengajuan: ${insertError.message}`);
      return;
    }
    setShowForm(false);
    setTitle('');
    setDescription('');
    setDate('');
    setTime('');
    await loadAppointments();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold">Jadwal Konseling</h1>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 transition-colors"
        >
          + Ajukan Jadwal
        </button>
      </div>

      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-4 sm:mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-4">
            <input
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              placeholder="Topik konseling"
              aria-label="Topik konseling"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
            <input
              type="date"
              min={todayLocalISO()}
              className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
              aria-label="Tanggal konseling"
              value={date}
              onChange={e => setDate(e.target.value)}
              required
            />
          </div>
          <input
            type="time"
            className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm mb-3 sm:mb-4"
            aria-label="Jam konseling"
            value={time}
            onChange={e => setTime(e.target.value)}
            required
          />
          <textarea
            className="w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm mb-4"
            placeholder="Deskripsi masalah (opsional)"
            aria-label="Deskripsi masalah"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center min-h-11 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              {saving ? 'Mengirim…' : 'Kirim Pengajuan'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex items-center justify-center min-h-11 px-4 py-2 bg-gray-200 text-gray-800 font-medium rounded-lg hover:bg-gray-300 active:bg-gray-400 transition-colors"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : appointments.length === 0 ? (
        <p className="text-gray-500">Belum ada jadwal</p>
      ) : (
        <div className="space-y-3">
          {appointments.map((a) => (
            <div key={a.id} className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <div className="min-w-0">
                <h3 className="font-medium break-words">{a.title}</h3>
                <p className="text-sm text-gray-500 mt-1">{a.preferred_date} {a.preferred_time}</p>
                {a.counselor_notes && <p className="text-sm text-gray-500 mt-1 whitespace-pre-wrap break-words">Catatan: {a.counselor_notes}</p>}
              </div>
              <span className={`self-start sm:self-center shrink-0 px-3 py-1 rounded-full text-xs sm:text-sm ${statusColor[a.status] || 'bg-gray-100 text-gray-800'}`}>
                {statusLabel[a.status] || a.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
