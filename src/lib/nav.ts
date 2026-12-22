import type { Role } from '@/lib/types';

export interface NavLink {
  href: string;
  label: string;
}

export const ROLE_LABEL: Record<Role, string> = {
  siswa: 'Siswa',
  guru_bk: 'Guru Bimbingan Konseling',
  guru: 'Guru',
};

const LINKS: Record<Role, NavLink[]> = {
  guru_bk: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/counselor/students', label: 'Siswa' },
    { href: '/counselor/attendance', label: 'Absensi' },
    { href: '/counselor/grades', label: 'Nilai' },
    { href: '/counselor/teachers', label: 'Guru & Kelas' },
    { href: '/counselor/questionnaires', label: 'Kuesioner' },
    { href: '/counselor/appointments', label: 'Jadwal' },
    { href: '/counselor/anonymous', label: 'Anonim' },
    { href: '/counselor/reports', label: 'Laporan' },
  ],
  guru: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/guru', label: 'Guru' },
  ],
  siswa: [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/student/questionnaires', label: 'Kuesioner' },
    { href: '/student/attendance', label: 'Absensi' },
    { href: '/student/grades', label: 'Nilai' },
    { href: '/student/appointments', label: 'Jadwal' },
    { href: '/student/anonymous', label: 'Anonim' },
    { href: '/student/history', label: 'Riwayat' },
  ],
};

export function navLinksFor(role: Role): NavLink[] {
  return LINKS[role] ?? [];
}
