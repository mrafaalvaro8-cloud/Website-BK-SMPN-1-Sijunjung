export interface RosterStudent {
  id: string;
  email: string;
  full_name: string | null;
}

export interface RosterIndex {
  match(value: string): RosterStudent | null;
}

export function normalizeName(value: string | null | undefined): string {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeHeader(value: unknown): string {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.+$/, '');
}

export function isRowEmpty(row: unknown[] | undefined): boolean {
  if (!row) return true;
  return row.every((cell) => String(cell ?? '').trim() === '');
}

export const STUDENT_HEADERS = new Set(['email', 'e-mail', 'nama', 'nama siswa', 'nama lengkap', 'siswa']);

export const RESERVED_GRADE_HEADERS = new Set([
  ...STUDENT_HEADERS,
  'no', 'nomor', 'nis', 'nisn', 'kelas',
  'rata-rata', 'rata rata', 'average',
  'jenis', 'tanggal', 'date', 'status', 'keterangan',
]);

// Match by email first; otherwise by normalized full name only when it is unique in the roster.
export function buildRosterIndex(roster: RosterStudent[]): RosterIndex {
  const byEmail = new Map<string, RosterStudent>();
  const byName = new Map<string, RosterStudent | null>();
  for (const student of roster) {
    const email = student.email.trim().toLowerCase();
    if (email) byEmail.set(email, student);
    const name = normalizeName(student.full_name);
    if (name) byName.set(name, byName.has(name) ? null : student);
  }
  return {
    match(value: string) {
      const raw = String(value ?? '').trim();
      if (!raw) return null;
      if (raw.includes('@')) return byEmail.get(raw.toLowerCase()) ?? null;
      return byName.get(normalizeName(raw)) ?? null;
    },
  };
}
