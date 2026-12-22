# Website BK SMPN 1 Sijunjung — content

> Written in the planning design step (rule 17, `planning.md` §6) on 2026-12-21 for Round 3
> (guru mapel grades + flexible Excel import), extended in place for Round 4 (one Guru role,
> `/guru` Kelas/Mapel tabs). `CONTENT.md` holds the words a visitor reads.
> `DESIGN.md` holds the look; `PLAN.md` holds the plan. Update in place when the user changes wording.

## Audience and goal

- Who it is for: Guru BK, Guru, and siswa SMPN 1 Sijunjung.
- What they should do: Guru fills class attendance, class notes, and subject scores in one place
  (class tab and subject tab); siswa and Guru BK read only the data they are allowed to see.
- How the voice sounds: plain Indonesian, same as the existing pages — short labels, no jargon,
  no exclamation marks.

## Page map

- `/guru` — Guru page with two tabs: **Kelas** (attendance, attendance recap, class grade recap, notes) and **Mapel** (assignments, create assessment, assessment list, per-student recap).
- `/guru/nilai/[id]` — assessment detail: score entry → export/import Excel → average.
- `/subject`, `/subject/[id]`, `/teacher/*` — legacy addresses that redirect to `/guru?tab=mapel`, `/guru/nilai/[id]`, `/guru?tab=kelas`.
- `/student/grades` — own grades per mapel.
- `/counselor/grades` — all grades recap with filters.
- `/counselor/teachers` — mapel list + penugasan guru; roles `Siswa`, `Guru`, `Guru BK`.
- `/counselor/students` — student detail adds a "Nilai" block.
- `/counselor/reports` — grade summary counts.
- Navigation labels (`AppHeader`) and dashboard cards for every role.

## Copy

### Navigation and dashboard cards

- **Role label:** `Guru`
- **Nav links:** `Dashboard` → `/dashboard`, `Guru` → `/guru` (Guru); `Nilai` → `/student/grades` (siswa), `/counselor/grades` (Guru BK).
- **Guru dashboard card:** "Guru" / badge "Kelas & Mapel" / "Isi absensi kelas, lihat rekap absensi dan nilai kelas, tulis catatan siswa, serta isi nilai mapel yang Anda ajar."
- **Guru dashboard class block:** heading "Kelas Anda" — class label, or "Belum terdaftar sebagai guru kelas. Hubungi Guru BK bila Anda mengelola kelas tertentu."
- **Siswa card:** "Nilai Saya" / badge "Per Mapel" / "Lihat nilai dan rata-rata setiap mata pelajaran."
- **Guru BK card:** "Rekap Nilai" / badge "Semua Kelas" / "Pantau nilai seluruh mapel dan kelas."

### `/guru` — Guru page (tabs)

- **Heading:** "Guru"
- **Subtitle:** "Tab Kelas untuk absensi, rekap nilai, dan catatan kelas; tab Mapel untuk nilai mapel yang Anda ajar."
- **Tab labels:** `Kelas` · `Mapel` (default `Kelas`; `?tab=mapel` opens `Mapel`).
- **Kelas tab heading:** class label, e.g. "Kelas 7.1"
- **Kelas tab subtitle:** "Isi absensi harian, lihat rekap absensi dan nilai kelas, serta tulis catatan siswa."
- **No class notice:** "Anda belum terdaftar sebagai guru kelas. Hubungi Guru BK bila Anda mengelola kelas tertentu." / "Anda tetap dapat mengisi nilai mapel yang ditugaskan di tab Mapel." / button "Buka Tab Mapel".
- **Attendance section heading:** "Absensi Harian"
- **Attendance recap heading:** "Rekap Absensi" / "Jumlah kehadiran tiap siswa dari absensi yang sudah tercatat." / table columns "Nama", `H (Hadir)`, `S (Sakit)`, `I (Izin)`, `A (Alpha)`, "Hadir (%)".
- **Class grade recap heading:** "Rekap Nilai Kelas" / "Rata-rata semua mapel untuk siswa kelas ini. Nilai diisi oleh guru mapel." / empty: "Belum ada nilai untuk kelas ini."
- **Notes heading:** "Catatan Siswa" / "Catatan ini dapat dibaca Guru BK sebagai informasi dari guru kelas." / subheading "Catatan Kelas" / empty: "Belum ada catatan."
- **Mapel tab heading:** "Nilai Mapel" / "Pilih mapel dan kelas, lalu tambah penilaian atau buka penilaian untuk mengisi nilai."
- **Empty state (no assignment):** "Belum ada penugasan mapel. Hubungi Guru BK untuk menugaskan mapel dan kelas Anda."
- **Assignment picker label:** "Mapel & Kelas"
- **Create form heading:** "Tambah Penilaian"
- **Fields:** "Nama penilaian" (placeholder `UH 1`, `Tugas 1`), "Jenis" (`Tugas`, `UH`, `PTS`, `PAS`, `Lainnya`), "Tanggal", "Simpan Penilaian".
- **Assessment list empty:** "Belum ada penilaian untuk mapel ini."
- **Per-student recap heading:** "Rekap Nilai Siswa" / "Nilai setiap penilaian dan rata-ratanya per siswa untuk mapel dan kelas ini." / columns "Nama", `<judul penilaian>`, "Rata-rata" / empty: "Belum ada siswa di `<kelas>`."
- **Messages:** `Penilaian "${title}" tersimpan.` · `Penilaian "${title}" sudah ada.` · `Nama penilaian tidak boleh sama dengan kolom identitas Excel (email, nama, kelas, status, dll.).` · `Gagal menyimpan: ${message}`

### `/guru/nilai/[id]` — assessment detail

- **Back link:** "← Kembali ke Mapel"
- **Heading:** `<title>` with subtitle `<mapel> · <kelas> · <jenis> · <tanggal>`
- **Toolbar:** "Unduh Template" · "Impor Excel" (label wraps file input) · "Hapus Penilaian"
- **Score column header:** "Nilai (0–100)" · **Average label:** "Rata-rata"
- **Buttons:** "Simpan Nilai"
- **Helper text:** "Nilai kosong berarti belum dinilai. Isi 0–100."
- **Import preview heading:** "Pratinjau Impor"
- **Preview labels:** `Siswa dikenali`, `Nilai siap disimpan`, `Penilaian baru`, `Siswa dilewati`, `Nilai tidak valid`, `Kolom penilaian baru (pilih yang dibuat)`
- **Reserved columns note:** "Kolom email, nama, kelas, nomor, rata-rata, tanggal, jenis, dan status diabaikan."
- **Preview buttons:** "Simpan ke Aplikasi" · "Batal"
- **Messages:** `Nilai tersimpan.` · `Berhasil impor ${n} nilai.` · `Nilai tidak boleh di luar 0–100.` · `Gagal impor: ${message}`
- **Delete confirm (native confirm is fine):** "Hapus penilaian ini? Semua nilai di dalamnya ikut terhapus." (after delete, returns to `/guru?tab=mapel`)

### `/student/grades` — siswa

- **Heading:** "Nilai Saya"
- **Empty state:** "Belum ada nilai untukmu."
- **Per-mapel summary:** "Rata-rata `<mapel>`: `<nilai>`" and assessment rows `"<title> · <jenis> · <tanggal>"` → score.
- **Missing class state:** "Pilih kelasmu di Dashboard agar nilai bisa ditampilkan."

### `/counselor/grades` — Guru BK

- **Heading:** "Rekap Nilai"
- **Filters:** "Kelas" (`Semua Kelas`), "Mapel" (`Semua Mapel`).
- **Empty state:** "Belum ada nilai yang masuk."
- **Student detail block heading:** "Nilai"
- **Reports label:** "Nilai tercatat" / "Penilaian".

### `/counselor/teachers` — mapel & penugasan sections

- **Section heading:** "Mata Pelajaran"
- **Fields:** "Nama mapel", "Tambah Mapel"; row actions "Simpan", "Hapus" (confirm: "Hapus mapel ini? Penugasan guru untuk mapel ini ikut terhapus."; if assessments exist: "Mapel masih memiliki penilaian. Hapus penilaiannya dulu.")
- **Section heading:** "Penugasan Guru"
- **Fields:** "Guru", "Mapel", "Kelas", "Tetapkan"
- **List label:** "`<nama guru>` — `<mapel>` — `<kelas>`" with "Hapus".
- **Role options:** `Siswa` · `Guru` · `Guru BK`
- **Class selector:** enabled for `Siswa` and `Guru` (placeholder for Guru: "Tidak menjadi guru kelas"; for Guru BK: "Tidak perlu kelas").
- **Page subtitle:** "Atur peran, kelas, dan nama tampilan pengguna. Akun baru otomatis menjadi siswa. Guru boleh diberi kelas dan sekaligus mengajar mapel lewat penugasan di bagian bawah."
- **Footer note:** "Guru dengan kelas mengelola absensi, rekap nilai, dan catatan kelasnya. Semua guru dapat mengajar mapel lewat penugasan di bawah. Siswa tetap dapat memilih atau mengganti kelasnya sendiri di dashboard."
- **Messages:** `Mapel "${name}" tersimpan.` · `Penugasan tersimpan.` · `Penugasan dihapus.` · `Gagal menyimpan: ${message}`

### Attendance importer (`AttendanceManager`)

- **Helper text:** "Format bebas: satu baris judul (email atau nama siswa diikuti kolom tanggal atau kolom status), atau format memanjang dengan kolom tanggal, siswa, dan status. Format lama tetap bisa."
- **Preview heading:** "Pratinjau Impor Absensi"
- **Preview labels:** `Siswa dikenali`, `Data siap disimpan`, `Siswa dilewati`, `Sel tidak dikenal`, `Tanggal tidak terbaca`, `Baris bentrok (dilewati)`
- **Preview buttons:** "Simpan ke Aplikasi" · "Batal"
- **Messages:** `Berhasil impor ${n} data absensi.` · `${n} siswa tidak ada di kelas ini dilewati.` · `${n} sel status tidak dikenal dilewati.` · `Kelas berubah. Unggah ulang file Excel.`

## Things we never say

- No English UI labels (except file names like `UH 1` and spreadsheet headers `email`/`nama`).
- No claims about rapor, KKM, or ranking — the app only records scores and averages.
- No "otomatis pintar" or AI wording; imports never guess a student.

## SEO and sharing

- Title: `BK SMPN 1 Sijunjung` (from existing layout) · Description: existing metadata unchanged · OG image: unchanged.
- Language: Indonesian (`<html lang="id">`).

## Placeholders waiting on the user

- None — labels reuse the existing app wording; if the school prefers different terms (e.g. "Penilaian Harian" instead of "UH"), change them here first.
