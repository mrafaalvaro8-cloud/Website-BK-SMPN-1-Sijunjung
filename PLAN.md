# Website BK SMPN 1 Sijunjung — PLAN

## What it is
Digital guidance & counseling (BK) platform for SMPN 1 Sijunjung: students (siswa) fill questionnaires, book counseling, ask anonymously, and see their history; Guru BK manage questionnaires, appointments, anonymous replies, student list, attendance/EWS, and reports.

## Stack (existing, kept)
Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS v4 · Supabase (`@supabase/ssr`) · Vercel.

## This round: fix the plumbing
Goal: make the core loop work end-to-end before touching visual design.
1. Schema lives in `docs/sql-init.sql` as idempotent SQL (12 -> 11 tables; `students` folded into `profiles.class_id`): `is_guru()` SECURITY DEFINER helper (no RLS recursion), profile auto-created by trigger on signup, seeded 13 classes, per-table RLS policies.
2. Auth: `src/middleware.ts` refreshes the session; `/auth/callback` route handler exchanges the PKCE code; role-gated `/counselor/*` layout.
3. Fix broken writes/reads: appointments insert with `student_id`; student questionnaire filter (started, not ended, class); anonymous feed readable; attendance upsert per student; student class picker on dashboard; questionnaire question builder + answering flow; reports count queries.
4. Remove dead code, stop ignoring TS/ESLint build errors, update README setup.

## Calls made (user said proceed: "fix first, then UI")
- Guru BK role is set manually in Supabase (`update profiles set role='guru_bk' where email='...'`), documented in README; every new user defaults to `siswa`.
- Anonymous questions: students submit (must be logged in, no author stored) and see a shared feed of answered questions; only Guru BK reads pending ones.
- Student list and attendance read from `profiles` (role='siswa'); no separate `students` table.
- No visual redesign this round; UI pass comes after these fixes, using the CLI/UI skill then.

## Round 2: kelas baru, absensi, guru kelas (agreed 2026-12-21)
User answers: (1) Guru BK manages roles/classes from the app; (2a) students see their own attendance for now; (3) teachers import attendance from Excel or other ways (manual entry kept); (4) guru kelas also sends notes to Guru BK, subject grades come later with the user's subject list; (5) test account `jefrid507@gmail.com` deleted, `mrafaalvaro8@gmail.com` renamed to "M Raffa Alvaro", everyone can edit their own display name.

- Classes: 13 classes — `7.1`–`7.4`, `8.1`–`8.4`, `9.1`–`9.5` (old `7A`–`9E` replaced).
- Roles: add `guru_kelas`; one class per guru kelas (`profiles.class_id`). Guru BK changes role/class/name via the `Guru & Kelas` page (RPC `admin_update_profile`).
- Student: dashboard name editor + class picker; `/student/attendance` shows own attendance history and percentage (own records only).
- Guru kelas: `/teacher/attendance` (manual per-day marking, Excel `.xlsx` import template + export) and `/teacher/notes` (catatan kategori pelanggaran / prestasi / perlu_konseling / lainnya). RLS: guru kelas reads/writes attendance and notes for own class students only.
- Guru BK: `/counselor/attendance` also supports Excel; `/counselor/students` shows notes from guru kelas; `/counselor/teachers` manages users.
- New table `student_notes`; subjects/grades deferred until the user sends the subject list (resolved in Round 3 below).
- Out of scope this round: UI visual polish, grades per subject, class-wide attendance visible to students.

## Round 3: absensi Excel fleksibel + guru mapel & nilai (agreed 2026-12-21)

**Approved:** 2026-12-21 — user replied `ya` in chat after the plan review.

**User answers (2026-12-21):**
- Q1 yes — new role `guru_mapel`; mapel assignment can also be attached to an existing `guru_kelas` account.
- Q2 — subject list given by the user, in this order: Bahasa Indonesia, Bahasa Inggris, Pendidikan Agama Islam, Pendidikan Pancasila, IPS, IPA, Informatika, PJOK, SBDP, Matematika. Guru BK can add/rename/delete subjects and assign teachers later.
- Q3 yes — per subject + class assessments (free title, type Tugas/UH/PTS/PAS/Lainnya, date), scores 0–100, average computed automatically, no weights.
- Q4 yes — flexible attendance Excel: match by email or name, many date formats, header anywhere, all sheets, wide + long formats, preview report before saving, old template still accepted.
- Q5 yes — grade export template, tolerant import (header detection, email/name match, all sheets, preview), new assessment columns created after confirmation.
- Q6 yes — visibility: siswa sees own grades; guru kelas sees own class (read-only); Guru BK sees all grades + recap + student detail; guru mapel only assigned classes/subjects.
- Stack confirmed unchanged: Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS v4 · Supabase (`@supabase/ssr`) · `xlsx` · Vercel. No new dependency.

### Data model (live Supabase + `docs/sql-init.sql` mirror)
- `subjects` — `id uuid pk`, `name text not null`, `order_index int not null`, `created_at timestamptz`; unique index on `lower(btrim(name))`. Seeded with the 10 subjects above in the user's order (`on conflict do nothing` on the index); names trimmed before save.
- `teaching_assignments` — `id uuid pk`, `teacher_id uuid references profiles(id) on delete cascade`, `subject_id uuid references subjects(id) on delete cascade`, `class_id text references classes(id) on delete cascade`, `created_at`; `unique (subject_id, class_id)` (one assigned teacher per subject per class); index on `teacher_id`. Trigger `validate_teaching_assignment` (before insert/update) raises unless the teacher profile's role is `guru_mapel` or `guru_kelas`. `admin_update_profile` deletes the user's assignments when the new role is not `guru_mapel`/`guru_kelas` (no stale grading rights after demotion).
- `assessments` — `id uuid pk`, `subject_id uuid references subjects(id) on delete restrict` (a subject with assessments cannot be deleted; UI says to delete its assessments first), `class_id text references classes(id) on delete cascade`, `teacher_id uuid references profiles(id) on delete set null` (creator/audit only), `title text not null`, `type text check in ('tugas','uh','pts','pas','lainnya') default 'lainnya'`, `assessment_date date not null default current_date`, `created_at`; unique index on `(subject_id, class_id, lower(btrim(title)))`; titles trimmed/collapsed before save.
- `grades` — `id uuid pk`, `assessment_id uuid references assessments(id) on delete cascade`, `student_id uuid references profiles(id) on delete cascade`, `score numeric(5,2) not null check (score >= 0 and score <= 100)`, `created_at`, `updated_at`; `unique (assessment_id, student_id)`. Clearing a score deletes the row.
- `profiles.role` check adds `guru_mapel`; `admin_update_profile` accepts `guru_mapel` (class forced null; only `siswa`/`guru_kelas` carry `class_id`); `guard_profile_class_change` also blocks a `guru_mapel` changing their own class.
- Helpers (all `SECURITY DEFINER`, `stable`, `set search_path = public`, `revoke all ... from public`, `revoke execute ... from anon`, `grant execute ... to authenticated` — existing helper pattern):
  - `teaches_subject_class(subject uuid, cls text)` — assignment row for `auth.uid()` AND that profile's role is `guru_mapel`/`guru_kelas`.
  - `is_assigned_teacher_of_class(cls text)` — `auth.uid()` has any assignment for that class (lets a guru mapel read the student roster of their class).
  - `can_grade_assessment(aid uuid)` — assessment joins an assignment for `auth.uid()` via `teaches_subject_class`.
  - `can_grade_student(aid uuid, sid uuid)` — `can_grade_assessment(aid)` AND `sid` is a profile with `role = 'siswa'` and `class_id` equal to the assessment's class.
  - `is_guru_kelas_of_assessment(aid uuid)` — assessment class passes `is_guru_kelas_of`.
- RLS:
  - `profiles` select policy extended: own profile OR `is_guru()` OR `is_guru_kelas_of(class_id)` OR (`role = 'siswa'` AND `is_assigned_teacher_of_class(class_id)`). Other policies unchanged.
  - `subjects`: select all authenticated; insert/update/delete `is_guru()`.
  - `teaching_assignments`: select `is_guru()` or own `teacher_id` or `is_guru_kelas_of(class_id)`; write `is_guru()` only (trigger checks teacher role).
  - `assessments`: select `is_guru()` or `teaches_subject_class(subject_id, class_id)` or `is_guru_kelas_of(class_id)` or own profile class = `class_id`; insert with check `teaches_subject_class(subject_id, class_id) and teacher_id = auth.uid()`; update using+with check `teaches_subject_class(subject_id, class_id)` (authorization follows the current assignment, not `teacher_id`, so a new assignee can edit old assessments); delete using `teaches_subject_class(subject_id, class_id)`.
  - `grades`: select `is_guru()` or `can_grade_assessment(assessment_id)` or `is_guru_kelas_of_assessment(assessment_id)` or `student_id = auth.uid()`; insert with check `can_grade_student(assessment_id, student_id)`; update/delete using `can_grade_student(assessment_id, student_id)` (with check on update too).
  - RPC `import_grades(p_subject_id uuid, p_class_id text, p_assessments jsonb, p_grades jsonb)` — `SECURITY DEFINER`, validates `teaches_subject_class` and that every grade's student is `siswa` in that class, creates the confirmed assessments (`type 'lainnya'`, date today, `teacher_id = auth.uid()`) and upserts grades in one transaction (nothing saved if any check fails); revoke/grant as above.

### Excel rules
- **Attendance** (`AttendanceManager` → pure parser in `src/lib/excel/parseAttendance.ts`):
  - Reads all sheets (`.xlsx/.xls/.csv` via existing `xlsx`), ignores empty rows.
  - Detects the header row within the first 20 non-empty rows of each sheet.
  - Wide format: student column (`email`/`e-mail`/`nama`/`nama siswa`/`nama lengkap`/`siswa`) + one or more date columns. Long format: date column (`tanggal`/`date`), student column, status column (`status`/`kehadiran`/`keterangan`).
  - Dates: Excel Date cell, `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, Indonesian/English month names; day-name prefix stripped.
  - Status: `H`/`hadir`, `S`/`sakit`, `I`/`izin`, `A`/`alpha`/`alpa` (case-insensitive); blank skipped; unknown counted as invalid.
  - Student match: email (lowercase) first; else normalized full name (lowercase, collapsed spaces) only when unique in the class roster; duplicates/unknowns reported, never guessed.
  - Conflicting duplicate cells (same student + date with different statuses) are reported and skipped, never silently overwritten; identical repeats count once.
  - Preview panel before saving: matched students, records ready, unknown students, invalid cells, bad dates, conflicts; "Simpan" upserts in 500-row chunks; if a chunk fails, the message reports how many rows were saved and the list reloads. Old template (email + date columns) remains valid.
- **Grades** (pure parser in `src/lib/excel/parseGrades.ts`):
  - Export template: `email, nama, <existing assessment titles…>` with saved scores prefilled; re-import updates.
  - Import: all sheets, header detected, student column email/nama; reserved headers excluded from assessment columns: `email`, `e-mail`, `nama`, `nama siswa`, `nama lengkap`, `siswa`, `no`, `nomor`, `nis`, `nisn`, `kelas`, `rata-rata`, `rata rata`, `average`, `jenis`, `tanggal`, `date`, `status`, `keterangan`. Empty columns skipped. Existing titles match case-insensitively; new titles appear in preview with checkboxes (default checked) and are created only on confirm through the `import_grades` RPC (all-or-nothing).
  - Score: number 0–100, comma decimal accepted (`87,5`), blank skipped, invalid reported.

### Routes and files
- `src/app/subject/layout.tsx` — role gate: `guru_mapel` or `guru_kelas`, others → `/dashboard`; `AppHeader` + role nav.
- `src/app/subject/page.tsx` — guru mapel dashboard: assignments (mapel + kelas), assessments per assignment, create assessment form; empty state when none.
- `src/app/subject/[id]/page.tsx` — assessment detail: roster score entry (desktop table, phone cards), 0–100 inputs, save, average, export template, Excel import preview + confirm, delete assessment.
- `src/app/student/grades/page.tsx`, `src/app/teacher/grades/page.tsx`, `src/app/counselor/grades/page.tsx` — read-only grade views per visibility rules.
- `src/app/counselor/students/page.tsx` — student detail also shows grades; `src/app/counselor/reports/page.tsx` — grade recap counts.
- `src/app/counselor/teachers/page.tsx` — role option `guru_mapel`, subject list CRUD, assignment manager (guru → mapel → kelas).
- `src/lib/types.ts` (`guru_mapel`, Subject, TeachingAssignment, Assessment, Grade), `src/lib/nav.ts` (labels + links for all roles), `src/app/dashboard/page.tsx` (cards for all roles).
- Components: `src/components/SubjectManager.tsx`, `src/components/GradeManager.tsx`, `src/components/GradeImport.tsx`.
- `docs/sql-init.sql` + live Supabase migration.

### Must-haves (tick only when built and verified)
- [x] Schema live + mirror + 10 seeded subjects + role/RLS helpers + `import_grades` RPC — live Supabase migration `round3_subjects_grades_schema` applied and checked by SQL (tables, 10 subjects in order, policies, helpers, trigger, RPC), `docs/sql-init.sql` mirrored. The behavioral checks (guru mapel sees only their class roster, out-of-class grade rejected, student cannot be teacher, demotion removes rights) were verified by reading the policies/RPC, **not** executed live: `profiles` references `auth.users`, so synthetic test users cannot be created from the SQL editor; live behavior needs real Google logins.
- [x] Role & assignment UI — `/counselor/teachers` has the `guru_mapel` role, subjects CRUD, and assignment manager (reloads after a profile save so new teachers appear); verified by type/lint/build and reviewer pass, UI clicks not driven with a real login.
- [x] Guru mapel dashboard `/subject` + `/subject/[id]` — assignment picker, create assessment (reserved Excel header titles rejected), score entry, average, template, import, delete; `/subject/layout.tsx` redirects non-`guru_mapel`/`guru_kelas` to `/dashboard`; verified by type/lint/build and reviewer pass.
- [x] Grade export + import with preview — template includes `email, nama, <all assessment titles>` with saved scores; parser tests passed for existing-title case-insensitive match, new column checkbox, reserved/empty column skip, comma decimal, out-of-range score; RPC call shape reviewed; not exercised end-to-end with a real login.
- [x] Flexible attendance import — parser tests passed for old wider template, long format with header after junk rows, mixed Indonesian/English/numeric dates, status words, multi-sheet conflicts, duplicate-name non-match, email-over-name priority, and no-header message; preview saves in 500-row chunks with class/date controls locked while a preview is pending; save path not driven with a real login.
- [x] Grade views for siswa, guru kelas, Guru BK (+ student detail, reports recap) — pages built and gated by existing layouts/RLS; role visibility verified structurally in `docs/sql-init.sql`, not executed live.
- [x] Navigation, role labels, dashboard cards for every role — `navLinksFor`, `ROLE_LABEL`, dashboard cards for `siswa`/`guru_kelas`/`guru_mapel`/`guru_bk`; `/subject/[id]` keeps the `Nilai Mapel` tab active.
- [x] Checks — `npx tsc --noEmit` clean, `npm run lint` clean, clean `npm run build` (25 routes), reviewer pass + re-review 6/6 green, Vercel production deploy ready (`website-bk-smpn-1-sijunjung-fnx5b7ylv-azq3.vercel.app` -> `https://website-bk-smpn-1-sijunjung.vercel.app`), live smoke `/` 200, `/login` 200, protected routes (`/dashboard`, `/subject`, `/subject/abc`, `/student/grades`, `/teacher/grades`, `/counselor/grades`, `/counselor/teachers`, `/counselor/students`, `/counselor/reports`) 307 -> `/login`.

### Non-goals
- No grade weighting/KKM or rapor printing; no semester lock/archive; guru mapel does not take attendance; students cannot edit grades; no new dependency; no full visual redesign.

### Approaches considered
- Grade model: one final score per subject (rejected — no progress view) vs assessments with scores (picked, Q3) vs weighted categories (rejected — unneeded complexity).
- Parser: extend `AttendanceManager` in place (rejected — untestable mix of IO and UI) vs pure parser module `src/lib/excel/*` + preview state in the component (picked).
- Grade import: flat CSV only (rejected — user asked for Excel) vs `xlsx` wide template with tolerant parsing (picked, matches attendance importer).

### My calls (agent proposals the user has not objected to)
- Route names in English like existing routes: `/subject`, `/subject/[id]`, `/student/grades`, `/teacher/grades`, `/counselor/grades`.
- One assigned teacher per subject per class (`unique (subject_id, class_id)`); Guru BK reassigns when a teacher changes.
- Guru BK reads all grades/assessments; only the currently assigned teacher writes them (authorization follows the assignment, `assessments.teacher_id` is creator audit); Guru BK manages subjects and assignments.
- Deleting a subject that still has assessments is blocked (FK restrict); UI tells Guru BK to delete the assessments first. Deleting an assessment cascades its grades (confirmed in the UI).
- `guru_mapel` has `class_id = null`; assignments hold mapel + kelas.
- Assessment types: `tugas`, `uh`, `pts`, `pas`, `lainnya`; average is an unweighted mean of filled scores shown with 2 decimals.
- Name matching only when exact (normalized) and unique in class; email always wins.
- Import preview is an inline panel, not a modal (same pattern as attendance import results); no new modal library.
- Unknown students are skipped and reported, never auto-created.

### Open questions
- Optional: a real attendance Excel file from the user to test the parser against (owner: user) — samples will be generated for the build check if none is sent.
- No blocking questions; build starts after the user's yes.

### Verification
- Plan reviewed by read-only reviewer `ses_d683c9ac6ffexGdfWTvdtqiskM` on 2026-12-21; its 3 blockers (roster access for guru mapel, grade RLS student check, assignment teacher role check) and should-fixes (case-insensitive unique indexes, FK actions, reassignment writes, reserved headers + atomic import RPC, function grants, attendance conflicts/partial-save message) are folded into the sections above; doc wording nits applied to `DESIGN.md`/`CONTENT.md`.
- `npx tsc --noEmit`, `npm run lint`, clean `npm run build` (stop node processes + remove `.next` first).
- Importer sample check with generated `.xlsx` files (wide old format, long format, multi-sheet, name-only, date variants) via a temporary script removed afterwards.
- Reviewer subagent `ses_d682951f8ffeY3vLsBPgBV46b8` found 1 blocker (attendance preview wrote to the wrong class if the class changed after preview), 2 should-fix (stale teacher dropdown after role save; assessment title matching a reserved Excel header broke template round-trip) and 3 nits (email column priority in attendance parser, Excel serial `Math.floor`, `/subject/[id]` tab highlight); all fixed and re-reviewed clean.
- Vercel production deploy + live smoke (`/`, `/login` 200; protected routes 307).

## Round 4: satu peran Guru + halaman Guru dua tab (agreed 2026-12-21)

**Approved:** 2026-12-21 — user answered `1 ya 2 ya 3 ya 4 ya` in chat.

**User answers (2026-12-21):**
- Q1 yes — merge `guru_kelas` and `guru_mapel` into one role `guru`; existing accounts migrate automatically; class is optional (a Guru may have a class, teach subjects, or both).
- Q2 yes — **Kelas** tab: attendance (fill, import, recap), student list, grade recap of all subjects for the class, student notes.
- Q3 yes — **Mapel** tab: keep add assessment, enter scores, import/download Excel, plus per-student grade recap.
- Q4 yes — Siswa and Guru BK unchanged; Guru BK page stays **Guru & Kelas**.
- Stack confirmed unchanged: Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS v4 · Supabase (`@supabase/ssr`) · `xlsx` · Vercel. No new dependency.
- Requirement: everything stays connected ("pastikan semua ini saling bersambung") — profiles, class, students, attendance, notes, subjects, assessments, and grades keep using the same tables; a Guru with `class_id` sees their class data, and a Guru with teaching assignments sees those subjects/classes, even on one account.

### Data model (live Supabase + `docs/sql-init.sql` mirror)
- `profiles.role` check becomes `('siswa', 'guru_bk', 'guru')`. Migration order: drop old check, update `guru_kelas`/`guru_mapel` rows to `guru`, add the new check. `profiles.class_id` stays optional for `guru` (null = not a class teacher).
- Helpers updated in place (names unchanged so policies keep working):
  - `is_guru_kelas_of(cls)` → `role = 'guru' and class_id = cls`.
  - `validate_teaching_assignment` / `teaches_subject_class` / `is_assigned_teacher_of_class` → teacher profile `role = 'guru'`.
  - `guard_profile_class_change` → blocks `old.role = 'guru'` changing their own class (message: `Hanya Guru BK yang dapat mengubah kelas guru.`).
  - `admin_update_profile` → accepts `siswa`, `guru`, `guru_bk`; `guru_bk` forces class null; `guru` class optional (null or valid class); `siswa` unchanged; deletes teaching assignments when the new role is not `guru`.
- Existing policies (`attendance`, `student_notes`, `profiles`, `assessments`, `grades`, `teaching_assignments`, `import_grades`) stay as they are and inherit the updated helpers; no new tables.
- Live migration `round4_unify_guru_role` + mirror in `docs/sql-init.sql`; verified by SQL (role constraint, zero old roles, function bodies, admin RPC behavior).

### UI
- `src/lib/types.ts`: `Role = 'siswa' | 'guru' | 'guru_bk'`. `src/lib/nav.ts`: `ROLE_LABEL.guru = 'Guru'`; links for guru: `Dashboard` → `/dashboard`, `Guru` → `/guru`.
- `src/app/guru/layout.tsx`: role gate `profile.role !== 'guru'` → `/dashboard`; `AppHeader` with role nav.
- `src/app/guru/page.tsx` + `src/components/GuruWorkspace.tsx`: two tabs (accessible `tablist`) — **Kelas** and **Mapel**; `?tab=mapel` opens Mapel, default Kelas.
  - **Kelas** tab (needs `profile.class_id`; otherwise a notice to contact Guru BK and a hint to open Mapel): class heading → `AttendanceManager` (manual + import/export) → `ClassAttendanceRecap` (student list + per-student H/S/I/A counts + attendance percentage from `attendance`) → `ClassGradeRecap` (read-only table/cards of all subject averages for the class, from `assessments` + `grades`) → `ClassNotes` (notes form + list, same `student_notes` table).
  - **Mapel** tab: `SubjectWorkspace` — assignments (mapel + kelas), create assessment (same reserved-header guard), assessment list linking to `/guru/nilai/[id]`, and `SubjectRecap` per selected assignment (per-student scores for every assessment in that mapel/class + average). Empty state when no assignments.
- `src/app/guru/nilai/[id]/page.tsx`: renders `GradeManager` inside the Guru layout; `GradeManager` gets a back link to `/guru?tab=mapel` and delete redirects there.
- Legacy routes redirect instead of 404: `/subject` → `/guru?tab=mapel`, `/subject/:id` → `/guru/nilai/:id`, `/teacher/:path*` → `/guru?tab=kelas` (via `next.config.ts`); old `/subject` and `/teacher` page/layout files removed.
- `src/app/dashboard/page.tsx`: single `guru` branch — `Kelas Anda` block when `class_id` is set (shows class or "Bukan guru kelas" hint), heading `Menu Guru`, one card `Guru` (badge `Kelas & Mapel`) → `/guru`.
- `src/app/counselor/teachers/page.tsx`: role options `Siswa`, `Guru`, `Guru BK`; filters/counts `Semua`, `Guru BK`, `Guru`, `Siswa`; class selector works for `siswa` and `guru` (optional for guru, label `Tidak menjadi guru kelas`); copy updated to explain Guru can have a class and/or teach subjects.
- `src/components/SubjectManager.tsx`: teacher list filters `role = 'guru'`; section copy/empty state use `Guru`.
- `README.md`, `DESIGN.md`, `CONTENT.md` updated for the merged role, `/guru` tabs, and legacy redirects.

### Must-haves (tick only when built and verified)
- [x] Live migration + mirror — `profiles.role` check accepts `siswa`/`guru`/`guru_bk`, no `guru_kelas`/`guru_mapel` rows remain, helpers/trigger/RPC updated; verified with live SQL queries (behavioral auth tests still need real Google logins).
- [x] Types, nav, dashboard — `Role` union `guru`, `ROLE_LABEL.guru = 'Guru'`, nav `Guru` → `/guru`, dashboard card + `Kelas Anda` block.
- [x] `/guru` page — role gate, two tabs; Kelas tab has attendance fill/import, attendance recap + student list, all-subject grade recap, notes; Mapel tab has assignments, create assessment, assessment list → detail, per-student recap.
- [x] `/guru/nilai/[id]` detail + legacy redirects — score entry, export/import, delete returns to `/guru?tab=mapel`; `/subject`, `/subject/:id`, `/teacher/*` redirect.
- [x] Guru BK `Guru & Kelas` — role options `Siswa`/`Guru`/`Guru BK`, optional class for Guru, SubjectManager filters `guru`.
- [x] Docs + checks — README/DESIGN/CONTENT/PLAN updated; `npx tsc --noEmit`, `npm run lint`, clean `npm run build`; independent reviewer pass; live smoke `/`, `/login`, `/guru`, `/dashboard`, legacy redirects.
- [x] Deploy — Vercel production deploy (if deployment is part of the ship step) + smoke.

### Non-goals
- No grade weighting/KKM/rapor; no semester lock; no new dependency; no visual redesign; siswa and Guru BK pages otherwise unchanged; Excel parsers unchanged; no automatic migration of `class_id` beyond keeping what a `guru_kelas` already had.

### My calls
- Keep helper names (`is_guru_kelas_of`, `is_guru_kelas_of_assessment`) so existing policies and RPCs need no signature changes; only the role literal inside changes.
- A Guru's `class_id` means "guru kelas" (attendance/notes/class recap); teaching assignments mean "guru mapel"; one account may have both.
- Assessment detail moves to `/guru/nilai/[id]`; old `/subject` links redirect so bookmarks keep working.
- Attendance recap counts rows in `attendance` per student: H/S/I/A totals and percentage = hadir / total recorded (rounded 1 decimal), no new table.
- Subject recap shows every assessment score for the selected assignment's class + overall average across filled scores (same `averageScore` helper as the rest of the app).

### Open questions
- None blocking; build starts after the approved answers.

### Verification
- Plan follows the approved Q1–Q4 answers; reviewer pass after implementation.
- `npx tsc --noEmit`, `npm run lint`, clean `npm run build`.
- Live SQL checks after migration (role constraint definition, role counts, function source checks).
- Reviewer subagent (read-only) on the Round 4 diff; fixes re-verified.
- Vercel production deploy + live smoke (`/`, `/login` 200; `/guru`, `/dashboard`, `/subject`, `/teacher/attendance` redirects as expected).
