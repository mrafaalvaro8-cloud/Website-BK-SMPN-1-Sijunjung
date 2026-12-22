import {
  RosterStudent,
  STUDENT_HEADERS,
  buildRosterIndex,
  isRowEmpty,
  normalizeHeader,
} from './common';

export type AttendanceStatus = 'hadir' | 'alpha' | 'sakit' | 'izin';

export interface AttendanceSheet {
  name: string;
  rows: unknown[][];
}

export interface AttendanceRecordInput {
  student_id: string;
  attendance_date: string;
  status: AttendanceStatus;
}

export interface AttendanceParseResult {
  records: AttendanceRecordInput[];
  sheetsRead: number;
  matchedStudents: number;
  unknownStudents: string[];
  invalidCells: number;
  badDates: string[];
  conflicts: number;
  message?: string;
}

const MONTHS: Record<string, number> = {
  januari: 1, january: 1, jan: 1,
  februari: 2, february: 2, feb: 2,
  maret: 3, march: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, june: 6, jun: 6,
  juli: 7, july: 7, jul: 7,
  agustus: 8, august: 8, agu: 8, agt: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, october: 10, okt: 10, oct: 10,
  november: 11, nov: 11,
  desember: 12, december: 12, des: 12, dec: 12,
};

const STATUS_WORDS: Record<string, AttendanceStatus> = {
  h: 'hadir', hadir: 'hadir',
  s: 'sakit', sakit: 'sakit',
  i: 'izin', izin: 'izin',
  a: 'alpha', alpha: 'alpha', alpa: 'alpha',
};

function toISODate(year: number, month: number, day: number): string | null {
  let y = year;
  if (y < 100) y += 2000;
  if (y < 1900 || y > 2200) return null;
  const dt = new Date(Date.UTC(y, month - 1, day));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
  return `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateValue(value: unknown): string | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return toISODate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Excel serial date (days since 1899-12-30)
    if (value < 1 || value > 2958465) return null;
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000);
    return toISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  let s = String(value ?? '').trim();
  if (!s) return null;
  const dayPrefix = s.match(/^([A-Za-z\u00C0-\u024F]+)\.?[,\s]+(?=\d)/);
  if (dayPrefix && !MONTHS[dayPrefix[1].toLowerCase()]) {
    s = s.slice(dayPrefix[0].length).trim();
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (m) return toISODate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return toISODate(Number(m[3]), Number(m[2]), Number(m[1]));
  m = s.match(/^(\d{1,2})[\s/.-]+([A-Za-z]+)[\s/.,-]+(\d{2,4})$/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) return toISODate(Number(m[3]), month, Number(m[1]));
  }
  m = s.match(/^([A-Za-z]+)[\s/.-]+(\d{1,2})[,\s/.-]+(\d{2,4})$/);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month) return toISODate(Number(m[3]), month, Number(m[2]));
  }
  return null;
}

export function parseAttendanceStatus(value: unknown): AttendanceStatus | null {
  const s = String(value ?? '').trim().toLowerCase();
  return STATUS_WORDS[s] ?? null;
}

type HeaderInfo =
  | { rowIdx: number; mode: 'wide'; studentCols: number[]; dateCols: { idx: number; date: string }[] }
  | { rowIdx: number; mode: 'long'; studentCols: number[]; dateCol: number; statusCol: number };

function findHeader(rows: unknown[][]): HeaderInfo | null {
  let seen = 0;
  for (let r = 0; r < rows.length && seen < 20; r++) {
    const row = rows[r];
    if (isRowEmpty(row)) continue;
    seen++;
    const emailCols: number[] = [];
    const nameCols: number[] = [];
    for (let c = 0; c < row.length; c++) {
      const h = normalizeHeader(row[c]);
      if (h === 'email' || h === 'e-mail') emailCols.push(c);
      else if (STUDENT_HEADERS.has(h)) nameCols.push(c);
    }
    const studentCols = [...emailCols, ...nameCols];
    if (studentCols.length === 0) continue;
    const dateCols: { idx: number; date: string }[] = [];
    let dateCol = -1;
    let statusCol = -1;
    for (let c = 0; c < row.length; c++) {
      if (studentCols.includes(c)) continue;
      const h = normalizeHeader(row[c]);
      if (h === 'tanggal' || h === 'date') {
        if (dateCol === -1) dateCol = c;
        continue;
      }
      if (h === 'status' || h === 'kehadiran' || h === 'keterangan') {
        if (statusCol === -1) statusCol = c;
        continue;
      }
      const date = parseDateValue(row[c]);
      if (date) dateCols.push({ idx: c, date });
    }
    if (dateCols.length > 0) return { rowIdx: r, mode: 'wide', studentCols, dateCols };
    if (dateCol !== -1 && statusCol !== -1) {
      return { rowIdx: r, mode: 'long', studentCols, dateCol, statusCol };
    }
  }
  return null;
}

export function parseAttendance(sheets: AttendanceSheet[], roster: RosterStudent[]): AttendanceParseResult {
  const index = buildRosterIndex(roster);
  const records = new Map<string, AttendanceRecordInput>();
  // A duplicate cell (same student + date) with a different status is dropped from the result and reported.
  const conflictKeys = new Set<string>();
  const matched = new Set<string>();
  const unknown = new Set<string>();
  const badDates = new Set<string>();
  let invalidCells = 0;
  let conflicts = 0;
  let sheetsRead = 0;

  const add = (studentId: string, date: string, status: AttendanceStatus) => {
    const key = `${studentId}|${date}`;
    if (conflictKeys.has(key)) return;
    const existing = records.get(key);
    if (existing && existing.status !== status) {
      records.delete(key);
      conflictKeys.add(key);
      conflicts++;
      return;
    }
    records.set(key, { student_id: studentId, attendance_date: date, status });
  };

  for (const sheet of sheets) {
    const header = findHeader(sheet.rows);
    if (!header) continue;
    sheetsRead++;
    for (let r = header.rowIdx + 1; r < sheet.rows.length; r++) {
      const row = sheet.rows[r];
      if (isRowEmpty(row)) continue;
      let identifier = '';
      for (const col of header.studentCols) {
        const value = String(row[col] ?? '').trim();
        if (value) {
          identifier = value;
          break;
        }
      }
      if (!identifier) continue;
      const student = index.match(identifier);
      if (!student) {
        unknown.add(identifier);
        continue;
      }
      matched.add(student.id);
      if (header.mode === 'wide') {
        for (const { idx, date } of header.dateCols) {
          const raw = row[idx];
          if (String(raw ?? '').trim() === '') continue;
          const status = parseAttendanceStatus(raw);
          if (!status) {
            invalidCells++;
            continue;
          }
          add(student.id, date, status);
        }
      } else {
        const dateRaw = row[header.dateCol];
        const dateText = String(dateRaw ?? '').trim();
        if (!dateText) continue;
        const date = parseDateValue(dateRaw);
        if (!date) {
          badDates.add(dateText);
          continue;
        }
        const rawStatus = row[header.statusCol];
        if (String(rawStatus ?? '').trim() === '') continue;
        const status = parseAttendanceStatus(rawStatus);
        if (!status) {
          invalidCells++;
          continue;
        }
        add(student.id, date, status);
      }
    }
  }

  const result: AttendanceParseResult = {
    records: Array.from(records.values()),
    sheetsRead,
    matchedStudents: matched.size,
    unknownStudents: Array.from(unknown),
    invalidCells,
    badDates: Array.from(badDates),
    conflicts,
  };
  if (result.records.length === 0) {
    result.message = sheetsRead === 0
      ? 'Format tidak dikenali. Pastikan ada baris judul berisi kolom email/nama siswa dengan kolom tanggal, atau kolom tanggal dan status.'
      : 'Tidak ada data absensi yang bisa diimpor.';
  }
  return result;
}
