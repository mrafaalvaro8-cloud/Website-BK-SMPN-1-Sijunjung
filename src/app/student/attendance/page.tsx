'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { getClassLabel } from '@/lib/classes';
import type { AttendanceRecord, Profile } from '@/lib/types';

const STATUS_LABEL: Record<string, string> = { hadir: 'Hadir', alpha: 'Alpha', sakit: 'Sakit', izin: 'Izin' };
const STATUS_CLASS: Record<string, string> = {
  hadir: 'bg-green-100 text-green-700',
  alpha: 'bg-red-100 text-red-700',
  sakit: 'bg-yellow-100 text-yellow-700',
  izin: 'bg-blue-100 text-blue-700',
};

export default function StudentAttendancePage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Sesi berakhir. Silakan masuk lagi.');
        setLoading(false);
        return;
      }
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      setProfile((profileData as Profile | null) ?? null);

      const { data, error: loadError } = await supabase
        .from('attendance')
        .select('*')
        .eq('student_id', user.id)
        .order('attendance_date', { ascending: false });
      if (loadError) setError(`Gagal memuat absensi: ${loadError.message}`);
      else setRecords((data as AttendanceRecord[] | null) ?? []);
      setLoading(false);
    }
    load();
  }, [supabase]);

  const counts: Record<string, number> = { hadir: 0, alpha: 0, sakit: 0, izin: 0 };
  for (const r of records) counts[r.status] = (counts[r.status] || 0) + 1;
  const total = records.length;
  const percent = total > 0 ? Math.round((counts.hadir / total) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h1 className="text-xl sm:text-2xl font-bold">Absensi Saya</h1>
        <Link href="/dashboard" className="inline-flex items-center min-h-11 sm:min-h-10 text-sm text-blue-600 hover:underline font-medium">
          Kembali ke Dashboard
        </Link>
      </div>
      <p className="text-sm text-gray-500 mb-4 sm:mb-6">
        {profile?.class_id ? getClassLabel(profile.class_id) : 'Kelas belum dipilih. Pilih kelas di dashboard.'}
      </p>

      {error && <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3 mb-4 sm:mb-6">
            <div className="bg-blue-600 text-white rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{percent}%</div>
              <div className="text-[11px] sm:text-xs">Kehadiran</div>
            </div>
            <div className="bg-green-100 text-green-700 rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{counts.hadir}</div>
              <div className="text-[11px] sm:text-xs">Hadir</div>
            </div>
            <div className="bg-red-100 text-red-700 rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{counts.alpha}</div>
              <div className="text-[11px] sm:text-xs">Alpha</div>
            </div>
            <div className="bg-yellow-100 text-yellow-700 rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{counts.sakit}</div>
              <div className="text-[11px] sm:text-xs">Sakit</div>
            </div>
            <div className="bg-blue-100 text-blue-700 rounded-lg p-3 sm:p-4 text-center">
              <div className="text-xl sm:text-2xl font-bold tabular-nums">{counts.izin}</div>
              <div className="text-[11px] sm:text-xs">Izin</div>
            </div>
          </div>

          {records.length === 0 ? (
            <p className="text-gray-500">Belum ada data absensi.</p>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Tanggal</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="border-b last:border-none">
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">{r.attendance_date}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded text-xs ${STATUS_CLASS[r.status] ?? 'bg-gray-100'}`}>
                          {STATUS_LABEL[r.status] ?? r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
