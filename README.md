# BK Digital — SMPN 1 Sijunjung

Website layanan Bimbingan dan Konseling untuk siswa, Guru, dan Guru BK SMPN 1 Sijunjung. Dibangun dengan Next.js 15 (App Router), Supabase (Auth Google + Postgres + RLS), dan Tailwind CSS 4.

## Fitur

**Siswa**
- Dashboard dengan editor nama tampilan dan pemilih kelas (13 kelas: 7.1–7.4, 8.1–8.4, 9.1–9.5)
- Kuesioner konseling (teks, pilihan ganda, skala) sesuai kelas
- Melihat absensi sendiri (riwayat dan persentase kehadiran)
- Melihat nilai dan rata-rata sendiri per mata pelajaran
- Pengajuan jadwal konseling
- Pertanyaan anonim ke Guru BK + feed jawaban
- Riwayat konseling

**Guru**
- Satu peran **Guru** dengan halaman **Guru** dua tab: **Kelas** dan **Mapel** (satu akun bisa punya kelas, mengajar mapel, atau keduanya)
- Tab **Kelas** (bila terdaftar sebagai guru kelas): absensi harian (tandai manual atau impor/ekspor Excel `.xlsx`), rekap absensi dan daftar siswa (jumlah H/S/I/A dan persentase hadir), rekap nilai semua mapel (hanya baca), catatan siswa untuk Guru BK
- Tab **Mapel**: daftar penugasan (mapel + kelas), buat penilaian (Tugas, UH, PTS, PAS, Lainnya), isi nilai 0–100, rata-rata otomatis, rekap nilai per siswa, unduh template Excel, dan impor nilai dengan pratinjau
- Alamat lama `/subject` dan `/teacher/*` dialihkan otomatis ke halaman Guru

**Guru BK**
- Daftar siswa per kelas, termasuk catatan dari Guru dan ringkasan nilai siswa
- Absensi & EWS harian semua kelas, termasuk impor/ekspor Excel
- **Rekap Nilai** semua kelas dan mapel dengan filter
- Halaman **Guru & Kelas**: atur peran (`Siswa`, `Guru`, `Guru BK`), kelas, dan nama tampilan pengguna; kelola daftar mapel dan penugasan guru
- Kelola kuesioner dan soal
- Kelola jadwal konseling (setujui / tolak / selesai)
- Jawab pertanyaan anonim
- Laporan statistik (termasuk jumlah nilai dan penilaian)

## Format Excel absensi

Format bebas: satu baris judul yang memuat kolom siswa (`email` atau `nama`) diikuti kolom tanggal (format lebar), atau kolom memanjang berisi tanggal, siswa, dan status. Semua sheet dibaca, baris judul boleh berada di mana saja dalam 20 baris pertama, dan tanggal boleh ditulis `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, atau nama bulan Indonesia/Inggris. Status: `H` (hadir), `S` (sakit), `I` (izin), `A` (alpha/alpa). Siswa dicocokkan lewat email, lalu nama lengkap yang unik di kelas. Pratinjau menampilkan siswa dikenali, data siap disimpan, siswa dilewati, sel/tanggal tidak terbaca, dan baris bentrok. Format lama (baris pertama `email` + kolom tanggal `YYYY-MM-DD`) tetap bisa. Tombol **Unduh Template**, **Impor Excel**, dan **Ekspor Excel** tersedia di halaman absensi Guru BK dan tab Kelas halaman Guru.

## Format Excel nilai

Template berisi kolom `email`, `nama`, lalu satu kolom untuk setiap judul penilaian mapel dan kelas tersebut dengan nilai tersimpan terisi. Impor membaca semua sheet, mencocokkan siswa lewat email atau nama, mengabaikan kolom identitas (`email`, `nama`, `kelas`, `no`, `rata-rata`, `tanggal`, `jenis`, `status`, dll.), dan menerima nilai 0–100 (koma desimal seperti `87,5` boleh). Judul penilaian yang sudah ada dicocokkan tanpa membedakan huruf besar/kecil; judul baru muncul di pratinjau dengan centang dan baru dibuat setelah **Simpan ke Aplikasi**.

## 1. Siapkan Supabase

1. Buat proyek di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, tempel seluruh isi `docs/sql-init.sql`, lalu jalankan. Skrip ini aman dijalankan ulang dan membuat 16 tabel (termasuk `student_notes`, `subjects`, `teaching_assignments`, `assessments`, `grades`), trigger profil, RLS policy, helper peran, fungsi `import_grades`, 13 data kelas (7.1–7.4, 8.1–8.4, 9.1–9.5), serta 10 mapel awal (Bahasa Indonesia, Bahasa Inggris, Pendidikan Agama Islam, Pendidikan Pancasila, IPS, IPA, Informatika, PJOK, SBDP, Matematika).
3. Buka **Authentication → Providers → Google**, aktifkan Google, dan isi Client ID / Secret dari Google Cloud Console.
4. Di **Authentication → URL Configuration**, set:
   - Site URL: `http://localhost:3000` (lokal) atau URL produksi Vercel
   - Redirect URLs: tambahkan `http://localhost:3000/auth/callback` dan `https://<domain-anda>/auth/callback`
5. User baru otomatis mendapat role `siswa` lewat trigger. Untuk menjadikan akun pertama Guru BK, jalankan di SQL Editor:

```sql
update public.profiles set role = 'guru_bk' where email = 'email-guru@example.com';
```

Setelah itu, Guru BK dapat mengatur peran, kelas, dan nama tampilan pengguna lain lewat halaman **Guru & Kelas** di aplikasi. Setiap pengguna juga dapat mengubah nama tampilannya sendiri di dashboard.

## 2. Konfigurasi lingkungan

Salin `.env.example` menjadi `.env.local`, lalu isi dengan nilai dari **Project Settings → API**:

```bash
cp .env.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

## 3. Jalankan

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Tanpa kedua variabel env di atas, halaman login akan menampilkan pesan "Konfigurasi Belum Lengkap".

## Cek kualitas

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Struktur singkat

- `src/app/` — halaman publik, login, dashboard, `student/*`, `guru/*` (halaman Guru dua tab + detail nilai), `counselor/*`
- `src/app/auth/callback/route.ts` — penukaran kode OAuth PKCE ke sesi
- `src/middleware.ts` — penyegaran cookie sesi Supabase
- `src/components/AttendanceManager.tsx` — absensi manual + impor/ekspor Excel
- `src/components/GuruWorkspace.tsx`, `ClassAttendanceRecap.tsx`, `ClassGradeRecap.tsx`, `ClassNotes.tsx`, `SubjectWorkspace.tsx` — tab Kelas & Mapel halaman Guru
- `src/components/SubjectManager.tsx`, `GradeManager.tsx`, `GradeImport.tsx` — mapel, penugasan, penilaian, dan impor nilai
- `src/lib/excel/` — parser murni absensi dan nilai (tanpa akses jaringan)
- `src/lib/classes.ts` - daftar 13 kelas (`7.1`-`9.5`)
- `src/lib/supabase/` — klien browser dan server
- `src/lib/types.ts` — tipe data bersama
- `docs/sql-init.sql` — skema database, RLS, trigger, RPC, seed kelas dan mapel
- `PLAN.md` — catatan keputusan perbaikan
