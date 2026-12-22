'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { parseGrades, type GradeParseResult } from '@/lib/excel/parseGrades';
import type { RosterStudent } from '@/lib/excel/common';

function PreviewStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-lg border border-blue-100 px-3 py-2">
      <div className="text-lg font-bold tabular-nums text-gray-900">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

export default function GradeImport({
  subjectId,
  classId,
  roster,
  existingTitles,
  onNotify,
  onImported,
}: {
  subjectId: string;
  classId: string;
  roster: RosterStudent[];
  existingTitles: string[];
  onNotify: (kind: 'error' | 'info', message: string) => void;
  onImported: () => Promise<void> | void;
}) {
  const supabase = createClient();
  const [pending, setPending] = useState<GradeParseResult | null>(null);
  const [selectedNew, setSelectedNew] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  const importExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPending(null);
    if (roster.length === 0) {
      onNotify('error', 'Belum ada siswa di kelas ini.');
      return;
    }
    setBusy(true);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const sheets = wb.SheetNames.map((name) => ({
        name,
        rows: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: '', raw: true }),
      }));
      const preview = parseGrades(sheets, roster, existingTitles);
      if (preview.columns.length === 0) {
        onNotify('error', preview.message ?? 'Kolom penilaian tidak ditemukan.');
        return;
      }
      const defaults: Record<string, boolean> = {};
      for (const col of preview.columns) defaults[col.key] = true;
      setSelectedNew(defaults);
      setPending(preview);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membaca file Excel.');
    } finally {
      setBusy(false);
    }
  };

  const selectedColumns = pending
    ? pending.columns.filter((col) => !col.isNew || selectedNew[col.key] !== false)
    : [];
  const selectedKeys = new Set(selectedColumns.map((col) => col.key));
  const selectedScores = pending ? pending.scores.filter((s) => selectedKeys.has(s.columnKey)) : [];
  const newColumns = pending ? pending.columns.filter((col) => col.isNew) : [];
  const selectedNewCount = selectedColumns.filter((col) => col.isNew).length;

  const confirmImport = async () => {
    if (!pending) return;
    if (selectedColumns.length === 0) {
      onNotify('error', 'Pilih minimal satu kolom penilaian untuk disimpan.');
      return;
    }
    setBusy(true);
    try {
      const newTitles = selectedColumns.filter((col) => col.isNew).map((col) => col.title);
      const grades = selectedScores.map((s) => {
        const col = pending.columns.find((c) => c.key === s.columnKey);
        return { student_id: s.student_id, assessment_title: col?.title ?? '', score: s.score };
      });
      const { data, error: rpcError } = await supabase.rpc('import_grades', {
        p_subject_id: subjectId,
        p_class_id: classId,
        p_assessments: newTitles,
        p_grades: grades,
      });
      if (rpcError) throw new Error(rpcError.message);
      const count = typeof data === 'number' ? data : grades.length;
      setPending(null);
      onNotify('info', `Berhasil impor ${count} nilai.`);
      await onImported();
    } catch (err) {
      onNotify('error', `Gagal impor: ${err instanceof Error ? err.message : 'kesalahan tidak dikenal'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <label className={`relative inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 py-2 rounded-lg text-xs sm:text-sm text-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-600 ${busy || pending ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-green-700 text-white hover:bg-green-800 active:bg-green-900 cursor-pointer'}`}>
        {busy ? 'Memproses…' : 'Impor Excel'}
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          className="sr-only"
          onChange={importExcel}
          disabled={busy || !!pending}
        />
      </label>

      {pending && (
        <div className="order-last basis-full w-full mt-1 sm:mt-2 bg-blue-50 border border-blue-200 rounded-xl p-4" aria-live="polite">
          <h3 className="font-semibold text-sm text-blue-900 mb-2">Pratinjau Impor</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-3">
            <PreviewStat label="Siswa dikenali" value={pending.matchedStudents} />
            <PreviewStat label="Nilai siap disimpan" value={selectedScores.length} />
            <PreviewStat label="Penilaian baru" value={selectedNewCount} />
            <PreviewStat label="Siswa dilewati" value={pending.unknownStudents.length} />
            <PreviewStat label="Nilai tidak valid" value={pending.invalidScores} />
          </div>

          {pending.unknownStudents.length > 0 && (
            <p className="text-xs text-gray-600 mb-1 break-words">
              Siswa dilewati: {pending.unknownStudents.slice(0, 5).join(', ')}
              {pending.unknownStudents.length > 5 ? `, +${pending.unknownStudents.length - 5} lainnya` : ''}
            </p>
          )}

          {newColumns.length > 0 ? (
            <fieldset className="mt-3">
              <legend className="text-xs font-medium text-gray-700 mb-1.5">Kolom penilaian baru (pilih yang dibuat)</legend>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-1.5 sm:gap-3">
                {newColumns.map((col) => {
                  const checked = selectedNew[col.key] !== false;
                  return (
                    <label key={col.key} className="inline-flex items-center gap-2 min-h-11 sm:min-h-9 text-sm text-gray-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setSelectedNew((prev) => ({ ...prev, [col.key]: e.target.checked }))}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span className="break-words">{col.title}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <p className="text-xs text-gray-600 mt-2">Semua kolom sudah sesuai dengan penilaian yang ada.</p>
          )}

          <p className="text-xs text-gray-500 mt-2">
            Kolom email, nama, kelas, nomor, rata-rata, tanggal, jenis, dan status diabaikan.
          </p>

          <div className="flex flex-col sm:flex-row gap-2 mt-3">
            <button
              type="button"
              onClick={confirmImport}
              disabled={busy}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              {busy ? 'Menyimpan…' : 'Simpan ke Aplikasi'}
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              disabled={busy}
              className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 transition-colors"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </>
  );
}
