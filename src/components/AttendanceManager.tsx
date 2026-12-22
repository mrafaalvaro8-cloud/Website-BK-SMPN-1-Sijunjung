'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getClassLabel } from '@/lib/classes';
import { todayLocalISO } from '@/lib/dates';
import { parseAttendance, type AttendanceParseResult } from '@/lib/excel/parseAttendance';
import type { AttendanceRecord, Profile } from '@/lib/types';

const STATUSES = [
  ['hadir', 'Hadir', 'bg-green-100 text-green-700'],
  ['alpha', 'Alpha', 'bg-red-100 text-red-700'],
  ['sakit', 'Sakit', 'bg-yellow-100 text-yellow-700'],
  ['izin', 'Izin', 'bg-blue-100 text-blue-700'],
] as const;

const STATUS_LABEL: Record<string, string> = { hadir: 'Hadir', alpha: 'Alpha', sakit: 'Sakit', izin: 'Izin' };
const STATUS_LETTER: Record<string, string> = { hadir: 'H', alpha: 'A', sakit: 'S', izin: 'I' };

function PreviewStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-lg border border-blue-100 px-3 py-2">
      <div className="text-lg font-bold tabular-nums text-gray-900">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

async function downloadXlsx(sheetName: string, rows: string[][], filename: string) {
  const XLSX = await import('xlsx');
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AttendanceManager({
  classes,
  fixedClassId,
  allowExcel = true,
  allowDelete = true,
  onChanged,
}: {
  classes: { id: string; name: string }[];
  fixedClassId?: string;
  allowExcel?: boolean;
  allowDelete?: boolean;
  onChanged?: () => void;
}) {
  const [selectedClass, setSelectedClass] = useState(fixedClassId ?? classes[0]?.id ?? '');
  const [date, setDate] = useState(todayLocalISO());
  const [students, setStudents] = useState<Profile[]>([]);
  const [statusByStudent, setStatusByStudent] = useState<Record<string, AttendanceRecord['status']>>({});
  const [loading, setLoading] = useState(false);
  const [loadedClass, setLoadedClass] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ classId: string; result: AttendanceParseResult } | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const loadReqRef = useRef(0);
  const supabase = createClient();
  const rosterReady = loadedClass === selectedClass && !loading;

  const load = useCallback(async () => {
    if (!selectedClass) return;
    const cls = selectedClass;
    const reqId = ++loadReqRef.current;
    setLoading(true);
    setLoadedClass('');
    setStudents([]);
    setStatusByStudent({});
    setSavingId(null);
    setPendingImport(null);
    setError('');
    const { data: studentData, error: studentError } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'siswa')
      .eq('class_id', cls)
      .order('full_name');
    if (reqId !== loadReqRef.current) return;
    if (studentError) {
      setError(`Gagal memuat siswa: ${studentError.message}`);
      setLoading(false);
      return;
    }
    const list = (studentData as Profile[] | null) ?? [];
    setStudents(list);

    const { data: att, error: attError } = await supabase
      .from('attendance')
      .select('*')
      .eq('class_id', cls)
      .eq('attendance_date', date);
    if (reqId !== loadReqRef.current) return;
    if (attError) {
      setError(`Gagal memuat absensi: ${attError.message}`);
      setLoading(false);
      return;
    }
    const map: Record<string, AttendanceRecord['status']> = {};
    for (const r of (att as AttendanceRecord[] | null) ?? []) {
      map[r.student_id] = r.status;
    }
    setStatusByStudent(map);
    setLoadedClass(cls);
    setLoading(false);
  }, [supabase, selectedClass, date]);

  useEffect(() => {
    load();
  }, [load]);

  const mark = async (studentId: string, status: AttendanceRecord['status']) => {
    const reqId = loadReqRef.current;
    setSavingId(studentId);
    setError('');
    const { data: { user } } = await supabase.auth.getUser();
    const { error: upsertError } = await supabase.from('attendance').upsert(
      {
        student_id: studentId,
        class_id: selectedClass,
        attendance_date: date,
        status,
        noted_by: user?.id ?? null,
      },
      { onConflict: 'student_id,attendance_date' }
    );
    if (reqId !== loadReqRef.current) return;
    setSavingId(null);
    if (upsertError) {
      setError(`Gagal menyimpan: ${upsertError.message}`);
      return;
    }
    setStatusByStudent((prev) => ({ ...prev, [studentId]: status }));
    onChanged?.();
  };

  const deleteAttendance = async () => {
    if (!selectedClass || !date) return;
    setError('');
    setInfo('');
    if (!window.confirm(`Hapus absensi ${getClassLabel(selectedClass)} tanggal ${date}?`)) return;
    setDeleting(true);
    const { error: deleteError } = await supabase
      .from('attendance')
      .delete()
      .eq('class_id', selectedClass)
      .eq('attendance_date', date);
    setDeleting(false);
    if (deleteError) {
      setError(`Gagal menghapus absensi: ${deleteError.message}`);
      return;
    }
    setInfo(`Absensi ${getClassLabel(selectedClass)} tanggal ${date} dihapus.`);
    await load();
    onChanged?.();
  };

  const downloadTemplate = async () => {
    setError('');
    if (!rosterReady) {
      setError('Tunggu daftar siswa selesai dimuat.');
      return;
    }
    if (students.length === 0) {
      setError('Belum ada siswa di kelas ini untuk dijadikan template.');
      return;
    }
    const rows: string[][] = [['email', date], ...students.map((s) => [s.email, ''])];
    await downloadXlsx('Template Absensi', rows, `template-absensi-${selectedClass}-${date}.xlsx`);
  };

  const exportAttendance = async () => {
    setError('');
    setInfo('');
    if (!rosterReady) {
      setError('Tunggu daftar siswa selesai dimuat.');
      return;
    }
    const cls = selectedClass;
    const roster = students;
    setExporting(true);
    try {
      const { data, error: attError } = await supabase
        .from('attendance')
        .select('student_id, attendance_date, status')
        .eq('class_id', cls)
        .order('attendance_date');
      if (attError) throw new Error(attError.message);
      const records = (data as Pick<AttendanceRecord, 'student_id' | 'attendance_date' | 'status'>[] | null) ?? [];
      const dates = Array.from(new Set(records.map((r) => r.attendance_date))).sort();
      if (dates.length === 0) throw new Error('Belum ada data absensi untuk diekspor.');
      const byStudent: Record<string, Record<string, AttendanceRecord['status']>> = {};
      for (const r of records) {
        byStudent[r.student_id] ??= {};
        byStudent[r.student_id][r.attendance_date] = r.status;
      }
      const rows: string[][] = [
        ['email', 'nama', ...dates],
        ...roster.map((s) => [
          s.email,
          s.full_name || '',
          ...dates.map((d) => (byStudent[s.id]?.[d] ? STATUS_LETTER[byStudent[s.id][d]] : '')),
        ]),
      ];
      await downloadXlsx('Absensi', rows, `absensi-${cls}.xlsx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor absensi.');
    } finally {
      setExporting(false);
    }
  };

  const importExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setInfo('');
    setPendingImport(null);
    if (!rosterReady) {
      setError('Tunggu daftar siswa selesai dimuat.');
      return;
    }
    if (students.length === 0) {
      setError('Belum ada siswa di kelas ini.');
      return;
    }
    setImporting(true);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const sheets = wb.SheetNames.map((name) => ({
        name,
        rows: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: '', raw: true }),
      }));
      const preview = parseAttendance(sheets, students);
      if (preview.records.length === 0) {
        setError(preview.message ?? 'Tidak ada data absensi yang bisa diimpor.');
        return;
      }
      setPendingImport({ classId: selectedClass, result: preview });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      setImporting(false);
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    const { classId: previewClassId, result: preview } = pendingImport;
    setError('');
    setInfo('');
    if (previewClassId !== selectedClass) {
      setPendingImport(null);
      setError('Kelas berubah. Unggah ulang file Excel.');
      return;
    }
    setImporting(true);
    try {
      const cls = previewClassId;
      const { data: { user } } = await supabase.auth.getUser();
      const payload = preview.records.map((r) => ({
        ...r,
        class_id: cls,
        noted_by: user?.id ?? null,
      }));
      let saved = 0;
      for (let i = 0; i < payload.length; i += 500) {
        const chunk = payload.slice(i, i + 500);
        const { error: upsertError } = await supabase
          .from('attendance')
          .upsert(chunk, { onConflict: 'student_id,attendance_date' });
        if (upsertError) {
          if (saved > 0) {
            setPendingImport(null);
            await load();
            onChanged?.();
          }
          throw new Error(
            saved > 0
              ? `Impor berhenti setelah ${saved} data tersimpan: ${upsertError.message}`
              : `Gagal impor: ${upsertError.message}`
          );
        }
        saved += chunk.length;
      }
      const parts = [`Berhasil impor ${saved} data absensi.`];
      if (preview.unknownStudents.length > 0) parts.push(`${preview.unknownStudents.length} siswa tidak ada di kelas ini dilewati.`);
      if (preview.invalidCells > 0) parts.push(`${preview.invalidCells} sel status tidak dikenal dilewati.`);
      setInfo(parts.join(' '));
      setPendingImport(null);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor absensi.');
    } finally {
      setImporting(false);
    }
  };

  const stats: Record<string, number> = {};
  for (const status of Object.values(statusByStudent)) {
    stats[status] = (stats[status] || 0) + 1;
  }
  const preview = pendingImport?.result ?? null;
  const controlsLocked = importing || deleting || !!pendingImport;

  if (!selectedClass) {
    return <p className="text-gray-500">Kelas belum diatur. Hubungi Guru BK untuk mengatur kelas Anda.</p>;
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 p-3 sm:p-4 mb-4 sm:mb-6 flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center sm:flex-wrap">
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 w-full sm:w-auto">
          {fixedClassId ? (
            <span className="px-3 py-2.5 sm:py-2 text-sm font-medium bg-gray-50 rounded-lg inline-flex items-center justify-center sm:justify-start">{getClassLabel(fixedClassId)}</span>
          ) : (
            <select
              className="w-full sm:w-auto border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm disabled:opacity-50"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              disabled={controlsLocked}
              aria-label="Kelas"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
          <input
            type="date"
            className="w-full sm:w-auto border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm disabled:opacity-50"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={controlsLocked}
            aria-label="Tanggal"
          />
          <button
            type="button"
            onClick={load}
            disabled={controlsLocked}
            className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            Muat Ulang
          </button>
          {allowDelete && (
            <button
              type="button"
              onClick={deleteAttendance}
              disabled={controlsLocked || !rosterReady || Object.keys(statusByStudent).length === 0}
              aria-label={`Hapus absensi ${getClassLabel(selectedClass)} tanggal ${date}`}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-white border border-gray-300 text-red-700 rounded-lg text-sm font-medium hover:bg-red-50 active:bg-red-100 disabled:opacity-50 transition-colors"
            >
              {deleting ? 'Menghapus…' : 'Hapus Absensi'}
            </button>
          )}
        </div>
        {allowExcel && (
          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:ml-auto sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={downloadTemplate}
              disabled={!rosterReady || importing || exporting || deleting}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 transition-colors"
            >
              Unduh Template
            </button>
            <label className={`relative inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 rounded-lg text-xs sm:text-sm text-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-600 ${!rosterReady || importing || exporting || deleting || pendingImport ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-green-700 text-white hover:bg-green-800 active:bg-green-900 cursor-pointer'}`}>
              {importing ? 'Mengimpor…' : 'Impor Excel'}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="sr-only"
                onChange={importExcel}
                disabled={importing || !rosterReady || exporting || deleting || !!pendingImport}
              />
            </label>
            <button
              type="button"
              onClick={exportAttendance}
              disabled={!rosterReady || exporting || importing || deleting}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 transition-colors"
            >
              {exporting ? 'Mengekspor…' : 'Ekspor Excel'}
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-gray-500 leading-relaxed mb-4">
        Format bebas: satu baris judul (email atau nama siswa diikuti kolom tanggal atau kolom status), atau format memanjang dengan kolom tanggal, siswa, dan status. Format lama tetap bisa.
      </p>

      {error && <p className="mb-3 sm:mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>}
      {info && <p className="mb-3 sm:mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2" aria-live="polite">{info}</p>}

      {preview && (
        <div className="mb-4 sm:mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4" aria-live="polite">
          <h3 className="font-semibold text-sm text-blue-900 mb-2">Pratinjau Impor Absensi</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
            <PreviewStat label="Siswa dikenali" value={preview.matchedStudents} />
            <PreviewStat label="Data siap disimpan" value={preview.records.length} />
            <PreviewStat label="Siswa dilewati" value={preview.unknownStudents.length} />
            <PreviewStat label="Sel tidak dikenal" value={preview.invalidCells} />
            <PreviewStat label="Tanggal tidak terbaca" value={preview.badDates.length} />
            <PreviewStat label="Baris bentrok (dilewati)" value={preview.conflicts} />
          </div>
          {preview.unknownStudents.length > 0 && (
            <p className="text-xs text-gray-600 mb-1 break-words">
              Siswa dilewati: {preview.unknownStudents.slice(0, 5).join(', ')}
              {preview.unknownStudents.length > 5 ? `, +${preview.unknownStudents.length - 5} lainnya` : ''}
            </p>
          )}
          {preview.badDates.length > 0 && (
            <p className="text-xs text-gray-600 mb-1 break-words">
              Tanggal tidak terbaca: {preview.badDates.slice(0, 5).join(', ')}
              {preview.badDates.length > 5 ? `, +${preview.badDates.length - 5} lainnya` : ''}
            </p>
          )}
          <div className="flex flex-col sm:flex-row gap-2 mt-3">
            <button
              type="button"
              onClick={confirmImport}
              disabled={importing}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              {importing ? 'Menyimpan…' : 'Simpan ke Aplikasi'}
            </button>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              disabled={importing}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 transition-colors"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mb-4 sm:mb-6">
        {STATUSES.map(([key, label, cls]) => (
          <div key={key} className={`${cls} rounded-lg p-3 sm:p-4 text-center`}>
            <div className="text-xl sm:text-2xl font-bold tabular-nums">{stats[key] || 0}</div>
            <div className="text-xs sm:text-sm">{label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : students.length === 0 ? (
        <p className="text-gray-500">Belum ada siswa di {getClassLabel(selectedClass)}. Minta siswa memilih kelasnya di dashboard.</p>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <ul className="divide-y divide-gray-200">
            {students.map((s) => {
              const current = statusByStudent[s.id];
              return (
                <li key={s.id} className="p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-gray-900 break-words">{s.full_name || s.email}</p>
                    <div className="mt-1">
                      {current ? (
                        <span className={`inline-block px-2 py-0.5 rounded text-xs ${STATUSES.find(([k]) => k === current)?.[2] ?? 'bg-gray-100 text-gray-700'}`}>
                          {STATUS_LABEL[current]}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500">Belum diabsen</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-1.5 shrink-0">
                    {STATUSES.map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => mark(s.id, key)}
                        disabled={savingId === s.id || deleting}
                        aria-pressed={current === key}
                        className={`min-h-11 sm:min-h-10 px-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                          current === key ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 active:bg-gray-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
