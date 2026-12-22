'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { AttendanceRecord, Profile } from '@/lib/types';

const STATUS_COLUMNS = [
  ['hadir', 'Hadir', 'H', 'bg-green-100 text-green-700'],
  ['sakit', 'Sakit', 'S', 'bg-yellow-100 text-yellow-700'],
  ['izin', 'Izin', 'I', 'bg-blue-100 text-blue-700'],
  ['alpha', 'Alpha', 'A', 'bg-red-100 text-red-700'],
] as const;

type StatusKey = (typeof STATUS_COLUMNS)[number][0];
type Counts = Record<StatusKey, number>;

function emptyCounts(): Counts {
  return { hadir: 0, sakit: 0, izin: 0, alpha: 0 };
}

function formatPercent(counts: Counts): string {
  const total = counts.hadir + counts.sakit + counts.izin + counts.alpha;
  if (total === 0) return '-';
  const value = (counts.hadir / total) * 100;
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
}

export default function ClassAttendanceRecap({
  classId,
  refreshToken = 0,
}: {
  classId: string;
  refreshToken?: number;
}) {
  const supabase = createClient();
  const [students, setStudents] = useState<Profile[]>([]);
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadReqRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++loadReqRef.current;
    setError('');
    const [studentRes, attendanceRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'siswa').eq('class_id', classId).order('full_name'),
      supabase.from('attendance').select('student_id, status').eq('class_id', classId),
    ]);
    if (reqId !== loadReqRef.current) return;
    const firstError = studentRes.error || attendanceRes.error;
    if (firstError) setError(`Gagal memuat rekap absensi: ${firstError.message}`);

    setStudents((studentRes.data as Profile[] | null) ?? []);
    const map: Record<string, Counts> = {};
    for (const row of (attendanceRes.data as Pick<AttendanceRecord, 'student_id' | 'status'>[] | null) ?? []) {
      const current = (map[row.student_id] ??= emptyCounts());
      if (row.status in current) current[row.status as StatusKey] += 1;
    }
    setCounts(map);
    setLoading(false);
  }, [supabase, classId]);

  useEffect(() => {
    load();
  }, [load, refreshToken]);

  return (
    <section>
      <h2 className="font-bold text-gray-900 mb-1">Rekap Absensi</h2>
      <p className="text-sm text-gray-500 mb-3">Jumlah kehadiran tiap siswa dari absensi yang sudah tercatat.</p>

      {error && (
        <p className="mb-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : students.length === 0 ? (
        <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-500">Belum ada siswa di kelas ini.</p>
      ) : (
        <>
          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th scope="col" className="text-left px-4 py-3 font-medium text-gray-500 min-w-48">Nama</th>
                  {STATUS_COLUMNS.map(([key, label, letter]) => (
                    <th key={key} scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap" title={label}>
                      {letter} <span className="font-normal">({label})</span>
                    </th>
                  ))}
                  <th scope="col" className="text-right px-4 py-3 font-medium text-gray-500 whitespace-nowrap">Hadir (%)</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const c = counts[s.id] ?? emptyCounts();
                  return (
                    <tr key={s.id} className="border-b last:border-none">
                      <th scope="row" className="text-left font-normal px-4 py-2.5 align-middle">
                        <span className="block font-medium text-gray-900 break-words">{s.full_name || s.email}</span>
                      </th>
                      {STATUS_COLUMNS.map(([key]) => (
                        <td key={key} className="text-right px-4 py-2.5 tabular-nums text-gray-900 whitespace-nowrap">
                          {c[key]}
                        </td>
                      ))}
                      <td className="text-right px-4 py-2.5 tabular-nums font-semibold text-gray-900 whitespace-nowrap">
                        {formatPercent(c)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden bg-white rounded-xl border border-gray-200 divide-y divide-gray-200">
            {students.map((s) => {
              const c = counts[s.id] ?? emptyCounts();
              return (
                <li key={s.id} className="p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-sm text-gray-900 break-words">{s.full_name || s.email}</p>
                    <span className="text-sm font-semibold tabular-nums text-gray-900 shrink-0">{formatPercent(c)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {STATUS_COLUMNS.map(([key, label, , cls]) => (
                      <span key={key} className={`inline-block px-2 py-0.5 rounded text-xs tabular-nums ${cls}`}>
                        {label} {c[key]}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
