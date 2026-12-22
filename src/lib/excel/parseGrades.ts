import {
  RESERVED_GRADE_HEADERS,
  RosterStudent,
  STUDENT_HEADERS,
  buildRosterIndex,
  collapseSpaces,
  isRowEmpty,
  normalizeHeader,
} from './common';

export interface GradeSheet {
  name: string;
  rows: unknown[][];
}

export interface GradeColumn {
  key: string;
  title: string;
  isNew: boolean;
}

export interface GradeScoreInput {
  student_id: string;
  columnKey: string;
  score: number;
}

export interface GradeParseResult {
  columns: GradeColumn[];
  scores: GradeScoreInput[];
  matchedStudents: number;
  unknownStudents: string[];
  invalidScores: number;
  message?: string;
}

export function titleKey(value: string): string {
  return collapseSpaces(value).toLowerCase();
}

export function parseScore(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 100) return null;
    return Math.round(value * 100) / 100;
  }
  const s = String(value ?? '').trim().replace(',', '.');
  if (!s || !/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

interface GradeHeader {
  rowIdx: number;
  studentCol: number;
  cols: { idx: number; title: string; key: string }[];
}

function findHeader(rows: unknown[][]): GradeHeader | null {
  let seen = 0;
  for (let r = 0; r < rows.length && seen < 20; r++) {
    const row = rows[r];
    if (isRowEmpty(row)) continue;
    seen++;
    let studentCol = -1;
    for (let c = 0; c < row.length; c++) {
      if (STUDENT_HEADERS.has(normalizeHeader(row[c]))) {
        studentCol = c;
        break;
      }
    }
    if (studentCol === -1) continue;
    const cols: { idx: number; title: string; key: string }[] = [];
    const seenKeys = new Set<string>();
    for (let c = 0; c < row.length; c++) {
      if (c === studentCol) continue;
      const cell = row[c];
      if (cell instanceof Date) continue;
      const header = normalizeHeader(cell);
      if (!header || RESERVED_GRADE_HEADERS.has(header)) continue;
      const title = collapseSpaces(String(cell ?? ''));
      const key = titleKey(title);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      cols.push({ idx: c, title, key });
    }
    if (cols.length > 0) return { rowIdx: r, studentCol, cols };
  }
  return null;
}

export function parseGrades(
  sheets: GradeSheet[],
  roster: RosterStudent[],
  existingTitles: string[]
): GradeParseResult {
  const index = buildRosterIndex(roster);
  const existingByKey = new Map<string, string>();
  for (const title of existingTitles) existingByKey.set(titleKey(title), collapseSpaces(title));

  const columns = new Map<string, GradeColumn>();
  const hasValue = new Set<string>();
  const scoreMap = new Map<string, GradeScoreInput>();
  const matched = new Set<string>();
  const unknown = new Set<string>();
  let invalidScores = 0;
  let foundHeader = false;

  for (const sheet of sheets) {
    const header = findHeader(sheet.rows);
    if (!header) continue;
    foundHeader = true;
    for (const col of header.cols) {
      if (!columns.has(col.key)) {
        const existing = existingByKey.get(col.key);
        columns.set(col.key, { key: col.key, title: existing ?? col.title, isNew: !existing });
      }
    }
    for (let r = header.rowIdx + 1; r < sheet.rows.length; r++) {
      const row = sheet.rows[r];
      if (isRowEmpty(row)) continue;
      const identifier = String(row[header.studentCol] ?? '').trim();
      if (!identifier) continue;
      const student = index.match(identifier);
      if (!student) {
        unknown.add(identifier);
        continue;
      }
      matched.add(student.id);
      for (const col of header.cols) {
        const raw = row[col.idx];
        if (String(raw ?? '').trim() === '') continue;
        const score = parseScore(raw);
        if (score === null) {
          invalidScores++;
          continue;
        }
        hasValue.add(col.key);
        scoreMap.set(`${student.id}|${col.key}`, { student_id: student.id, columnKey: col.key, score });
      }
    }
  }

  const keptColumns = Array.from(columns.values()).filter((col) => hasValue.has(col.key));
  const keptKeys = new Set(keptColumns.map((col) => col.key));
  const scores = Array.from(scoreMap.values()).filter((s) => keptKeys.has(s.columnKey));

  const result: GradeParseResult = {
    columns: keptColumns,
    scores,
    matchedStudents: matched.size,
    unknownStudents: Array.from(unknown),
    invalidScores,
  };
  if (keptColumns.length === 0) {
    result.message = foundHeader
      ? 'Kolom penilaian tidak ditemukan. Tambahkan kolom judul penilaian (misalnya UH 1) di sebelah kolom email/nama.'
      : 'Format tidak dikenali. Pastikan ada baris judul berisi kolom email atau nama siswa.';
  }
  return result;
}
