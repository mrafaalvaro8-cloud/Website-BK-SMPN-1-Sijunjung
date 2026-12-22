import Link from 'next/link';

export const dynamic = 'force-dynamic';

const FEATURES = [
  {
    id: 'kuesioner',
    label: 'Kuesioner Konseling',
    desc: 'Isi kuesioner konseling sesuai kelas untuk membantu proses bimbingan.',
    color: 'bg-blue-600',
    icon: 'K',
  },
  {
    id: 'booking',
    label: 'Booking Konseling',
    desc: 'Ajukan jadwal konseling dengan guru BK sesuai waktu yang tersedia.',
    color: 'bg-green-600',
    icon: 'J',
  },
  {
    id: 'anonim',
    label: 'Pertanyaan Anonim',
    desc: 'Ajukan pertanyaan secara anonim kepada guru BK tanpa takut dikenal.',
    color: 'bg-purple-600',
    icon: '?',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="px-4 sm:px-6 py-3 sm:py-4 flex justify-between items-center gap-3 bg-white border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 shrink-0 bg-slate-900 rounded-md flex items-center justify-center">
            <span className="text-white font-bold text-sm tracking-tight">BK</span>
          </div>
          <span className="font-semibold text-slate-900 text-sm truncate">SMPN 1 Sijunjung</span>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center justify-center min-h-11 px-4 bg-slate-900 text-white text-sm font-medium rounded-md hover:bg-slate-800 active:bg-slate-700 transition-colors shrink-0"
        >
          Masuk
        </Link>
      </header>

      {/* Hero */}
      <section className="px-4 sm:px-6 pt-10 sm:pt-16 pb-10 sm:pb-12 md:pt-24 md:pb-16">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs sm:text-sm text-slate-500 uppercase tracking-widest mb-3 sm:mb-4 font-medium">
            Layanan Bimbingan dan Konseling
          </p>
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-bold text-slate-900 leading-tight tracking-tight mb-4 sm:mb-6 text-balance">
            Ruang aman untuk{' '}
            <span className="text-blue-600">berbicara.</span>
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-slate-600 max-w-2xl leading-relaxed mb-8 sm:mb-10">
            Platform digital untuk layanan konseling, kuesioner, dan monitoring siswa SMPN 1 Sijunjung.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-h-12 px-6 bg-slate-900 text-white font-medium rounded-md hover:bg-slate-800 active:bg-slate-700 transition-colors"
            >
              Mulai Sekarang
            </Link>
            <a
              href="#fitur"
              className="inline-flex items-center justify-center min-h-12 px-6 border border-slate-300 text-slate-700 font-medium rounded-md hover:bg-slate-100 active:bg-slate-200 transition-colors"
            >
              Pelajari Lebih Lanjut
            </a>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="fitur" className="px-4 sm:px-6 py-12 sm:py-16 md:py-24 scroll-mt-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
            {FEATURES.map((f) => (
              <Link
                key={f.id}
                href="/login"
                className="block bg-white border border-slate-200 rounded-xl p-5 sm:p-6 hover:shadow-md active:scale-[0.99] transition-[box-shadow,transform] duration-200 group"
              >
                <div className={`w-12 h-12 ${f.color} rounded-lg flex items-center justify-center mb-4 sm:mb-5`} aria-hidden="true">
                  <span className="text-white font-bold text-lg">{f.icon}</span>
                </div>
                <h3 className="font-semibold text-slate-900 text-lg mb-2 group-hover:text-blue-600 transition-colors">
                  {f.label}
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed">{f.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="px-4 sm:px-6 py-12 sm:py-16 md:py-20 bg-slate-900">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-3 sm:mb-4 text-balance">
            Siap memulai?
          </h2>
          <p className="text-slate-400 text-base sm:text-lg mb-6 sm:mb-8 max-w-xl mx-auto">
            Login dengan akun Google sekolah Anda dan akses semua layanan BK.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center min-h-12 w-full sm:w-auto px-8 bg-white text-slate-900 font-semibold rounded-md hover:bg-slate-100 active:bg-slate-200 transition-colors"
          >
            Masuk ke Dashboard
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-4 sm:px-6 py-6 sm:py-8 bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-3 sm:gap-4 text-center md:text-left">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-slate-900 rounded-md flex items-center justify-center">
              <span className="text-white font-bold text-xs">BK</span>
            </div>
            <span className="text-sm text-slate-600">
              BK SMPN 1 Sijunjung &copy; 2026
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Khusus untuk Siswa dan Guru BK SMPN 1 Sijunjung
          </p>
        </div>
      </footer>
    </div>
  );
}
