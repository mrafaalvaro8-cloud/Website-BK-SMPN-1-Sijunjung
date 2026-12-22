import { getProfile } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import ClassPicker from '@/components/ClassPicker';
import NameEditor from '@/components/NameEditor';
import { getAllClasses, getClassLabel } from '@/lib/classes';
import { ROLE_LABEL, navLinksFor } from '@/lib/nav';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  const isGuruBK = profile.role === 'guru_bk';
  const isGuru = profile.role === 'guru';
  const isSiswa = profile.role === 'siswa';
  const displayName = profile.full_name || profile.email;

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        roleLabel={ROLE_LABEL[profile.role] ?? 'Pengguna'}
        displayName={displayName}
        links={navLinksFor(profile.role)}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-5 sm:p-8 text-white shadow-xl mb-6 sm:mb-8 relative overflow-hidden">
          <div className="relative z-10">
            <span className="inline-block bg-blue-500/40 text-blue-100 text-[11px] sm:text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wider">Ruang BK Ramah Siswa</span>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mt-3 text-balance">Selamat Datang di Portal Layanan Konseling</h2>
            <p className="text-blue-100 mt-2 max-w-xl text-sm leading-relaxed">
              Konseling bukan hanya untuk menyelesaikan masalah, tapi juga tempat berkembang, merencanakan masa depan, dan mencurahkan inspirasi dengan aman.
            </p>
          </div>
          <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 mb-4 sm:mb-6 flex flex-col md:flex-row md:items-center gap-3 sm:gap-4">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-slate-800">Nama Tampilan</h3>
            <p className="text-sm text-slate-500 break-words">
              Nama ini tampil di dashboard dan daftar siswa. Saat ini: {displayName}
            </p>
          </div>
          <NameEditor userId={profile.id} initialName={profile.full_name} />
        </div>

        {isSiswa && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 mb-4 sm:mb-6 flex flex-col md:flex-row md:items-center gap-3 sm:gap-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-slate-800">Kelas Saya</h3>
              <p className="text-sm text-slate-500">
                {profile.class_id ? `Terdaftar di ${getClassLabel(profile.class_id)}` : 'Pilih kelasmu agar kuesioner dan absensi sesuai.'}
              </p>
            </div>
            <ClassPicker userId={profile.id} initialClass={profile.class_id} />
          </div>
        )}

        {isGuru && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 mb-4 sm:mb-6">
            <h3 className="font-bold text-slate-800">Kelas Anda</h3>
            <p className="text-sm text-slate-500">
              {profile.class_id ? getClassLabel(profile.class_id) : 'Belum terdaftar sebagai guru kelas. Hubungi Guru BK bila Anda mengelola kelas tertentu.'}
            </p>
          </div>
        )}

        <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-3 sm:mb-4">
          {isGuruBK ? 'Menu Guru BK' : isGuru ? 'Menu Guru' : 'Menu Layanan Utama'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {isGuruBK ? (
            <>
              <DashboardCard href="/counselor/students" title="Daftar Siswa" badge={`Monitoring ${getAllClasses().length} Kelas`} description="Akses rekapitulasi data seluruh siswa kelas 7, 8, dan 9 SMPN 1 Sijunjung, termasuk catatan dari guru kelas." icon={<UsersIcon />} />
              <DashboardCard href="/counselor/attendance" title="Absensi & EWS" badge="Early Warning System" description="Pantau kehadiran harian, impor/ekspor Excel, dan deteksi dini siswa yang membutuhkan perhatian khusus." icon={<ChartIcon />} />
              <DashboardCard href="/counselor/grades" title="Rekap Nilai" badge="Semua Kelas" description="Pantau nilai seluruh mapel dan kelas." icon={<ChartIcon />} />
              <DashboardCard href="/counselor/teachers" title="Guru & Kelas" badge="Akun & Peran" description="Atur peran pengguna, kelas siswa dan guru, mapel, serta penugasan guru." icon={<UsersIcon />} />
              <DashboardCard href="/counselor/questionnaires" title="Kelola Kuesioner" badge="Kuesioner & Soal" description="Buat kuesioner, tambahkan soal, dan atur status aktifnya." icon={<DocumentIcon />} />
              <DashboardCard href="/counselor/appointments" title="Kelola Jadwal" badge="Persetujuan Konseling" description="Setujui atau tolak pengajuan jadwal konseling dari siswa." icon={<CalendarIcon />} />
              <DashboardCard href="/counselor/anonymous" title="Balas Pertanyaan Anonim" badge="Privasi Terjaga" description="Baca dan jawab pertanyaan anonim yang dikirim siswa." icon={<MessageIcon />} />
              <DashboardCard href="/counselor/reports" title="Laporan Statistik" badge="Rekap Data" description="Lihat ringkasan jumlah kuesioner, jawaban, jadwal, pertanyaan anonim, dan nilai." icon={<ChartIcon />} />
            </>
          ) : isGuru ? (
            <>
              <DashboardCard href="/guru" title="Guru" badge="Kelas & Mapel" description="Isi absensi kelas, lihat rekap absensi dan nilai kelas, tulis catatan siswa, serta isi nilai mapel yang Anda ajar." icon={<ChartIcon />} />
            </>
          ) : (
            <>
              <DashboardCard href="/student/questionnaires" title="Kuesioner Siswa" badge="Kebutuhan Belajar" description="Isi kuesioner pengembangan diri dan peminatan untuk membantu guru BK mengenali kebutuhan belajarmu." icon={<DocumentIcon />} />
              <DashboardCard href="/student/attendance" title="Absensi Saya" badge="Kehadiran" description="Lihat riwayat kehadiran dan persentase absensimu." icon={<ChartIcon />} />
              <DashboardCard href="/student/grades" title="Nilai Saya" badge="Per Mapel" description="Lihat nilai dan rata-rata setiap mata pelajaran." icon={<ChartIcon />} />
              <DashboardCard href="/student/appointments" title="Booking Konseling" badge="Jadwal Tatap Muka" description="Ajukan jadwal pertemuan secara pribadi dengan Guru BK untuk berdiskusi seputar akademik atau pribadi." icon={<CalendarIcon />} />
              <DashboardCard href="/student/anonymous" title="Tanya Anonim" badge="Privasi Terjaga" description="Punya pertanyaan sensitif? Ajukan secara rahasia tanpa takut identitasmu diketahui teman sebaya." icon={<MessageIcon />} />
              <DashboardCard href="/student/history" title="Riwayat Konseling" badge="Catatan Perkembangan" description="Lihat kembali catatan bimbingan dan progress positif yang telah kamu capai bersama guru BK." icon={<ClockIcon />} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function DashboardCard({ href, title, description, badge, icon }: { href: string; title: string; description: string; badge: string; icon: React.ReactNode }) {
  return (
    <Link href={href} className="group bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 hover:shadow-lg hover:border-blue-200 active:scale-[0.99] transition-[box-shadow,border-color,transform] duration-200 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
          <div className="w-11 h-11 sm:w-12 sm:h-12 bg-blue-50 group-hover:bg-blue-600 rounded-xl flex items-center justify-center text-blue-600 group-hover:text-white transition-colors shadow-sm shrink-0">
            {icon}
          </div>
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full text-right">{badge}</span>
        </div>
        <h4 className="font-bold text-slate-900 text-base mb-1.5 group-hover:text-blue-600 transition-colors">{title}</h4>
        <p className="text-sm text-slate-500 leading-relaxed">{description}</p>
      </div>
      <div className="mt-4 sm:mt-6 flex items-center text-xs font-semibold text-blue-600">
        <span>Buka Layanan</span>
        <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </Link>
  );
}

function UsersIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>; }
function DocumentIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>; }
function CalendarIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>; }
function ChartIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>; }
function MessageIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9V18a2 2 0 01-2-2v-3H5a2 2 0 01-2-2v-6a2 2 0 012-2h2V6a2 2 0 01-2-2V3a2 2 0 012-2h14a2 2 0 012 2v3z" /></svg>; }
function ClockIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>; }
