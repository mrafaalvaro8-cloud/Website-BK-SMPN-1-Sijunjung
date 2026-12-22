-- Website BK SMPN 1 Sijunjung — database schema
-- Idempotent: paste into Supabase SQL Editor and run.
-- After creating your account, make it a Guru BK:
--   update public.profiles set role = 'guru_bk' where email = 'guru@example.com';
-- After that, Guru BK manages roles, classes, and display names from the Guru & Kelas page.

-- 1. Classes (13 classes: 7.1-7.4, 8.1-8.4, 9.1-9.5)
create table if not exists public.classes (
  id text primary key,
  name text not null,
  grade int not null,
  section text not null,
  created_at timestamptz not null default now()
);

insert into public.classes (id, name, grade, section) values
  ('7.1','Kelas 7.1',7,'1'),('7.2','Kelas 7.2',7,'2'),('7.3','Kelas 7.3',7,'3'),('7.4','Kelas 7.4',7,'4'),
  ('8.1','Kelas 8.1',8,'1'),('8.2','Kelas 8.2',8,'2'),('8.3','Kelas 8.3',8,'3'),('8.4','Kelas 8.4',8,'4'),
  ('9.1','Kelas 9.1',9,'1'),('9.2','Kelas 9.2',9,'2'),('9.3','Kelas 9.3',9,'3'),('9.4','Kelas 9.4',9,'4'),('9.5','Kelas 9.5',9,'5')
on conflict (id) do nothing;

-- 2. Profiles (linked to auth.users; role defaults to siswa)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text,
  role text not null default 'siswa' check (role in ('siswa', 'guru_bk', 'guru')),
  class_id text references public.classes(id),
  created_at timestamptz not null default now()
);

-- Upgrade older profiles.role checks (Round 4 merges guru_kelas/guru_mapel into guru)
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'guru' where role in ('guru_kelas', 'guru_mapel');
alter table public.profiles
  add constraint profiles_role_check check (role in ('siswa', 'guru_bk', 'guru'));

-- 3. Questionnaires (created by guru BK)
create table if not exists public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  class_id text references public.classes(id),  -- null = all classes
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 4. Questions (per questionnaire)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  questionnaire_id uuid not null references public.questionnaires(id) on delete cascade,
  question_text text not null,
  question_type text not null check (question_type in ('text', 'multiple_choice', 'rating', 'scale')),
  options text[],
  max_value int default 5,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Answers (student responses)
create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  questionnaire_id uuid not null references public.questionnaires(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  answer_text text,
  answer_value text,
  submitted_at timestamptz not null default now(),
  unique (questionnaire_id, student_id, question_id)
);

-- 6. Counseling sessions
create table if not exists public.counseling_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  counselor_id uuid not null references public.profiles(id),
  title text not null,
  description text,
  session_type text not null check (session_type in ('individual', 'group')),
  scheduled_at timestamptz,
  completed_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- 7. Appointments (student booking)
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  counselor_id uuid references public.profiles(id),
  title text not null,
  description text,
  preferred_date date not null,
  preferred_time text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'completed', 'cancelled')),
  counselor_notes text,
  created_at timestamptz not null default now()
);

-- 8. Anonymous questions (no author column on purpose)
create table if not exists public.anonymous_questions (
  id uuid primary key default gen_random_uuid(),
  question_text text not null,
  category text,
  status text not null default 'pending' check (status in ('pending', 'answered', 'archived')),
  counselor_answer text,
  answered_by uuid references public.profiles(id),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. Attendance (for EWS)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_id text not null references public.classes(id),
  attendance_date date not null,
  status text not null check (status in ('hadir', 'alpha', 'sakit', 'izin')),
  noted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);

-- 10. Violations
create table if not exists public.violations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_id text not null references public.classes(id),
  violation_type text not null,
  description text,
  severity text not null check (severity in ('ringan', 'sedang', 'berat')),
  reported_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 11. Achievements
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_id text not null references public.classes(id),
  achievement_type text not null,
  description text,
  date date not null,
  noted_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 12. Student notes (guru kelas -> guru BK)
create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_id text references public.classes(id),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('pelanggaran', 'prestasi', 'perlu_konseling', 'lainnya')),
  note text not null,
  created_at timestamptz not null default now()
);

create index if not exists student_notes_student_id_idx on public.student_notes(student_id);

-- Role helper: SECURITY DEFINER so profiles policies do not recurse
create or replace function public.is_guru()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'guru_bk'
  );
$$;

revoke all on function public.is_guru() from public;
grant execute on function public.is_guru() to authenticated;

-- Guru kelas helper: true only for a Guru assigned to that class (Round 4: role = 'guru')
create or replace function public.is_guru_kelas_of(cls text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'guru' and class_id = cls
  );
$$;

revoke all on function public.is_guru_kelas_of(text) from public;
grant execute on function public.is_guru_kelas_of(text) to authenticated;

-- Questionnaire visibility helper: guru sees all; siswa sees active, in-window,
-- all-class or own-class questionnaires only.
create or replace function public.can_view_questionnaire(qid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- Check is_guru() first so INSERT ... RETURNING works for Guru BK:
  -- the new row is not visible to the EXISTS subquery yet.
  select public.is_guru()
    or exists (
      select 1 from public.questionnaires q
      where q.id = qid
        and q.is_active
        and q.starts_at <= now()
        and (q.ends_at is null or q.ends_at >= now())
        and (
          q.class_id is null
          or q.class_id = (select p.class_id from public.profiles p where p.id = auth.uid())
        )
    );
$$;

revoke all on function public.can_view_questionnaire(uuid) from public;
grant execute on function public.can_view_questionnaire(uuid) to authenticated;

-- Counselor check by id (SECURITY DEFINER so siswa can reference a guru profile in policies)
create or replace function public.is_guru_id(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = uid and role = 'guru_bk'
  );
$$;

revoke all on function public.is_guru_id(uuid) from public;
grant execute on function public.is_guru_id(uuid) to authenticated;

revoke execute on function public.is_guru() from anon;
revoke execute on function public.is_guru_kelas_of(text) from anon;
revoke execute on function public.can_view_questionnaire(uuid) from anon;
revoke execute on function public.is_guru_id(uuid) from anon;

-- Guru kelas may edit own full_name but not move themselves to another class
create or replace function public.guard_profile_class_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.id
     and not public.is_guru()
     and old.role = 'guru'
     and new.class_id is distinct from old.class_id then
    raise exception 'Hanya Guru BK yang dapat mengubah kelas guru.';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_profile_class_change() from public;
revoke execute on function public.guard_profile_class_change() from anon, authenticated;

drop trigger if exists guard_profile_class_change on public.profiles;
create trigger guard_profile_class_change
  before update on public.profiles
  for each row execute function public.guard_profile_class_change();

-- Guru BK-only profile management: role, class, and display name in one call
create or replace function public.admin_update_profile(
  p_profile_id uuid,
  p_role text,
  p_class_id text,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class text;
begin
  if not public.is_guru() then
    raise exception 'Hanya Guru BK yang dapat mengubah profil pengguna.';
  end if;
  if p_role not in ('siswa', 'guru_bk', 'guru') then
    raise exception 'Peran tidak valid.';
  end if;
  if p_role = 'guru_bk' then
    v_class := null;
  else
    v_class := nullif(trim(p_class_id), '');
    if v_class is not null and not exists (select 1 from public.classes where id = v_class) then
      raise exception 'Kelas tidak ditemukan.';
    end if;
  end if;
  update public.profiles
     set role = p_role,
         class_id = v_class,
         full_name = nullif(trim(coalesce(p_full_name, '')), '')
   where id = p_profile_id;
  if not found then
    raise exception 'Pengguna tidak ditemukan.';
  end if;
  if p_role <> 'guru' then
    delete from public.teaching_assignments where teacher_id = p_profile_id;
  end if;
end;
$$;

revoke all on function public.admin_update_profile(uuid, text, text, text) from public;
revoke execute on function public.admin_update_profile(uuid, text, text, text) from anon;
grant execute on function public.admin_update_profile(uuid, text, text, text) to authenticated;

-- Auto-create a profile (siswa) for every new auth user
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    'siswa'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
revoke execute on function public.handle_new_user() from anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users created before the trigger existed
insert into public.profiles (id, email, full_name, role)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
  'siswa'
from auth.users u
on conflict (id) do nothing;

-- Row Level Security
alter table public.classes enable row level security;
alter table public.profiles enable row level security;
alter table public.questionnaires enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.counseling_sessions enable row level security;
alter table public.appointments enable row level security;
alter table public.anonymous_questions enable row level security;
alter table public.attendance enable row level security;
alter table public.violations enable row level security;
alter table public.achievements enable row level security;
alter table public.student_notes enable row level security;

-- Drop policies first so the script can be re-run
-- Old draft policy names (from the first schema attempt), if present
drop policy if exists "questionnaires read all" on public.questionnaires;
drop policy if exists "answers read guru" on public.answers;
drop policy if exists "anon questions read guru" on public.anonymous_questions;
drop policy if exists "classes read" on public.classes;
drop policy if exists "users read own profile" on public.profiles;
drop policy if exists "users insert own profile" on public.profiles;
drop policy if exists "users update own profile" on public.profiles;
drop policy if exists "questionnaires read" on public.questionnaires;
drop policy if exists "questionnaires insert guru" on public.questionnaires;
drop policy if exists "questionnaires update guru" on public.questionnaires;
drop policy if exists "questionnaires delete guru" on public.questionnaires;
drop policy if exists "questions read" on public.questions;
drop policy if exists "questions manage guru" on public.questions;
drop policy if exists "questions insert guru" on public.questions;
drop policy if exists "questions update guru" on public.questions;
drop policy if exists "questions delete guru" on public.questions;
drop policy if exists "answers read own or guru" on public.answers;
drop policy if exists "answers insert own" on public.answers;
drop policy if exists "answers update own" on public.answers;
drop policy if exists "answers delete guru" on public.answers;
drop policy if exists "counseling own" on public.counseling_sessions;
drop policy if exists "counseling insert siswa" on public.counseling_sessions;
drop policy if exists "counseling update guru" on public.counseling_sessions;
drop policy if exists "counseling delete guru" on public.counseling_sessions;
drop policy if exists "appointments own" on public.appointments;
drop policy if exists "appointments insert siswa" on public.appointments;
drop policy if exists "appointments update guru" on public.appointments;
drop policy if exists "appointments delete guru" on public.appointments;
drop policy if exists "anon questions insert" on public.anonymous_questions;
drop policy if exists "anon questions read" on public.anonymous_questions;
drop policy if exists "anon questions update guru" on public.anonymous_questions;
drop policy if exists "anon questions delete guru" on public.anonymous_questions;
drop policy if exists "attendance guru" on public.attendance;
drop policy if exists "attendance read" on public.attendance;
drop policy if exists "attendance insert" on public.attendance;
drop policy if exists "attendance update" on public.attendance;
drop policy if exists "attendance delete" on public.attendance;
drop policy if exists "violations guru" on public.violations;
drop policy if exists "achievements guru" on public.achievements;
drop policy if exists "student notes read" on public.student_notes;
drop policy if exists "student notes insert" on public.student_notes;
drop policy if exists "student notes delete" on public.student_notes;

-- classes: everyone authenticated can read
create policy "classes read" on public.classes
  for select to authenticated using (auth.uid() is not null);

-- profiles: read own, all for Guru BK, own class for Guru Kelas;
-- insert own as siswa; update own (only full_name, class_id columns)
create policy "users read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id or public.is_guru() or public.is_guru_kelas_of(class_id));
create policy "users insert own profile" on public.profiles
  for insert to authenticated with check (auth.uid() = id and role = 'siswa');
create policy "users update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id or public.is_guru())
  with check (auth.uid() = id or public.is_guru());

-- Column-level guard: users may only edit full_name and class_id on their own row
revoke update on public.profiles from authenticated;
grant update (full_name, class_id) on public.profiles to authenticated;

-- questionnaires: visible ones readable by authenticated (see helper); guru manage
create policy "questionnaires read" on public.questionnaires
  for select to authenticated using (auth.uid() is not null and public.can_view_questionnaire(id));
create policy "questionnaires insert guru" on public.questionnaires
  for insert to authenticated with check (public.is_guru());
create policy "questionnaires update guru" on public.questionnaires
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "questionnaires delete guru" on public.questionnaires
  for delete to authenticated using (public.is_guru());

-- questions: readable only when parent questionnaire is visible; guru manage
create policy "questions read" on public.questions
  for select to authenticated using (public.can_view_questionnaire(questionnaire_id));
create policy "questions insert guru" on public.questions
  for insert to authenticated with check (public.is_guru());
create policy "questions update guru" on public.questions
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "questions delete guru" on public.questions
  for delete to authenticated using (public.is_guru());

-- answers: student reads/writes own for visible questionnaires; guru reads all
create policy "answers read own or guru" on public.answers
  for select to authenticated using (auth.uid() = student_id or public.is_guru());
create policy "answers insert own" on public.answers
  for insert to authenticated with check (
    auth.uid() = student_id
    and public.can_view_questionnaire(questionnaire_id)
    and exists (
      select 1 from public.questions q
      where q.id = question_id and q.questionnaire_id = answers.questionnaire_id
    )
  );
create policy "answers update own" on public.answers
  for update to authenticated using (auth.uid() = student_id)
  with check (
    auth.uid() = student_id
    and public.can_view_questionnaire(questionnaire_id)
    and exists (
      select 1 from public.questions q
      where q.id = question_id and q.questionnaire_id = answers.questionnaire_id
    )
  );
create policy "answers delete guru" on public.answers
  for delete to authenticated using (public.is_guru());

-- counseling_sessions: own or guru read; siswa insert own; guru update
create policy "counseling own" on public.counseling_sessions
  for select to authenticated using (auth.uid() = student_id or public.is_guru());
create policy "counseling insert siswa" on public.counseling_sessions
  for insert to authenticated with check (
    auth.uid() = student_id
    and status = 'scheduled'
    and completed_at is null
    and notes is null
    and counselor_id is not null
    and public.is_guru_id(counselor_id)
  );
create policy "counseling update guru" on public.counseling_sessions
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "counseling delete guru" on public.counseling_sessions
  for delete to authenticated using (public.is_guru());

-- appointments: own or guru read; siswa insert own; guru update
create policy "appointments own" on public.appointments
  for select to authenticated using (auth.uid() = student_id or public.is_guru());
create policy "appointments insert siswa" on public.appointments
  for insert to authenticated with check (
    auth.uid() = student_id
    and status = 'pending'
    and counselor_id is null
    and counselor_notes is null
  );
create policy "appointments update guru" on public.appointments
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "appointments delete guru" on public.appointments
  for delete to authenticated using (public.is_guru());

-- anonymous_questions: logged-in insert; answered feed readable by all logged-in; guru reads all + answers
create policy "anon questions insert" on public.anonymous_questions
  for insert to authenticated with check (
    auth.uid() is not null
    and status = 'pending'
    and counselor_answer is null
    and answered_by is null
    and answered_at is null
  );
create policy "anon questions read" on public.anonymous_questions
  for select to authenticated using (public.is_guru() or status = 'answered');
create policy "anon questions update guru" on public.anonymous_questions
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "anon questions delete guru" on public.anonymous_questions
  for delete to authenticated using (public.is_guru());

-- attendance: student reads own; Guru BK all; Guru Kelas own class only
create policy "attendance read" on public.attendance
  for select to authenticated using (
    auth.uid() = student_id
    or public.is_guru()
    or public.is_guru_kelas_of(class_id)
  );
create policy "attendance insert" on public.attendance
  for insert to authenticated with check (
    public.is_guru()
    or (
      public.is_guru_kelas_of(class_id)
      and exists (
        select 1 from public.profiles s
        where s.id = attendance.student_id and s.class_id = attendance.class_id
      )
    )
  );
create policy "attendance update" on public.attendance
  for update to authenticated
  using (public.is_guru() or public.is_guru_kelas_of(class_id))
  with check (
    public.is_guru()
    or (
      public.is_guru_kelas_of(class_id)
      and exists (
        select 1 from public.profiles s
        where s.id = attendance.student_id and s.class_id = attendance.class_id
      )
    )
  );
create policy "attendance delete" on public.attendance
  for delete to authenticated using (public.is_guru() or public.is_guru_kelas_of(class_id));

-- student_notes: Guru BK reads all; Guru Kelas reads/writes own class; author or Guru BK deletes
create policy "student notes read" on public.student_notes
  for select to authenticated using (public.is_guru() or public.is_guru_kelas_of(class_id));
create policy "student notes insert" on public.student_notes
  for insert to authenticated with check (
    author_id = auth.uid()
    and (public.is_guru() or public.is_guru_kelas_of(class_id))
    and exists (
      select 1 from public.profiles s
      where s.id = student_notes.student_id and s.class_id = student_notes.class_id
    )
  );
create policy "student notes delete" on public.student_notes
  for delete to authenticated using (public.is_guru() or author_id = auth.uid());

-- violations, achievements: guru only
create policy "violations guru" on public.violations
  for all to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "achievements guru" on public.achievements
  for all to authenticated using (public.is_guru()) with check (public.is_guru());

-- Round 2 upgrade: clear old class assignments, then remove old Round 1 class IDs when unreferenced
update public.profiles
  set class_id = null
  where class_id in ('7A','7B','7C','7D','8A','8B','8C','8D','9A','9B','9C','9D','9E');

do $$
declare
  v_id text;
begin
  foreach v_id in array array['7A','7B','7C','7D','8A','8B','8C','8D','9A','9B','9C','9D','9E'] loop
    begin
      delete from public.classes where id = v_id;
    exception when foreign_key_violation then
      raise notice 'Kelas lama % masih direferensikan, dilewati.', v_id;
    end;
  end loop;
end $$;

-- ============================================================================
-- Round 3: subjects, teaching assignments, assessments, grades (2026-12-21)
-- ============================================================================

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists subjects_name_lower_idx on public.subjects (lower(btrim(name)));

insert into public.subjects (name, order_index)
select v.name, v.ord
from (values
  ('Bahasa Indonesia', 1),
  ('Bahasa Inggris', 2),
  ('Pendidikan Agama Islam', 3),
  ('Pendidikan Pancasila', 4),
  ('IPS', 5),
  ('IPA', 6),
  ('Informatika', 7),
  ('PJOK', 8),
  ('SBDP', 9),
  ('Matematika', 10)
) as v(name, ord)
where not exists (
  select 1 from public.subjects s where lower(btrim(s.name)) = lower(v.name)
);

create table if not exists public.teaching_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  class_id text not null references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (subject_id, class_id)
);
create index if not exists teaching_assignments_teacher_idx on public.teaching_assignments(teacher_id);
create index if not exists teaching_assignments_class_idx on public.teaching_assignments(class_id);

create or replace function public.validate_teaching_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.teacher_id and p.role = 'guru'
  ) then
    raise exception 'Guru harus berperan Guru.';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_teaching_assignment() from public;
revoke execute on function public.validate_teaching_assignment() from anon, authenticated;

drop trigger if exists validate_teaching_assignment on public.teaching_assignments;
create trigger validate_teaching_assignment
  before insert or update on public.teaching_assignments
  for each row execute function public.validate_teaching_assignment();

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  class_id text not null references public.classes(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete set null,
  title text not null,
  type text not null default 'lainnya' check (type in ('tugas', 'uh', 'pts', 'pas', 'lainnya')),
  assessment_date date not null default current_date,
  created_at timestamptz not null default now()
);
create unique index if not exists assessments_title_lower_idx
  on public.assessments (subject_id, class_id, lower(btrim(title)));
create index if not exists assessments_class_idx on public.assessments(class_id);
create index if not exists assessments_subject_idx on public.assessments(subject_id);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  score numeric(5,2) not null check (score >= 0 and score <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assessment_id, student_id)
);
create index if not exists grades_student_idx on public.grades(student_id);

create or replace function public.teaches_subject_class(subject uuid, cls text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teaching_assignments ta
    join public.profiles p on p.id = ta.teacher_id
    where ta.teacher_id = auth.uid()
      and ta.subject_id = subject
      and ta.class_id = cls
      and p.role = 'guru'
  );
$$;

create or replace function public.is_assigned_teacher_of_class(cls text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teaching_assignments ta
    join public.profiles p on p.id = ta.teacher_id
    where ta.teacher_id = auth.uid()
      and ta.class_id = cls
      and p.role = 'guru'
  );
$$;

create or replace function public.can_grade_assessment(aid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assessments a
    where a.id = aid
      and public.teaches_subject_class(a.subject_id, a.class_id)
  );
$$;

create or replace function public.can_grade_student(aid uuid, sid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_grade_assessment(aid)
    and exists (
      select 1
      from public.assessments a
      join public.profiles s on s.id = sid
      where a.id = aid
        and s.role = 'siswa'
        and s.class_id = a.class_id
    );
$$;

create or replace function public.is_guru_kelas_of_assessment(aid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assessments a
    where a.id = aid
      and public.is_guru_kelas_of(a.class_id)
  );
$$;

revoke all on function public.teaches_subject_class(uuid, text) from public;
revoke all on function public.is_assigned_teacher_of_class(text) from public;
revoke all on function public.can_grade_assessment(uuid) from public;
revoke all on function public.can_grade_student(uuid, uuid) from public;
revoke all on function public.is_guru_kelas_of_assessment(uuid) from public;
revoke execute on function public.teaches_subject_class(uuid, text) from anon;
revoke execute on function public.is_assigned_teacher_of_class(text) from anon;
revoke execute on function public.can_grade_assessment(uuid) from anon;
revoke execute on function public.can_grade_student(uuid, uuid) from anon;
revoke execute on function public.is_guru_kelas_of_assessment(uuid) from anon;
grant execute on function public.teaches_subject_class(uuid, text) to authenticated;
grant execute on function public.is_assigned_teacher_of_class(text) to authenticated;
grant execute on function public.can_grade_assessment(uuid) to authenticated;
grant execute on function public.can_grade_student(uuid, uuid) to authenticated;
grant execute on function public.is_guru_kelas_of_assessment(uuid) to authenticated;

alter table public.subjects enable row level security;
alter table public.teaching_assignments enable row level security;
alter table public.assessments enable row level security;
alter table public.grades enable row level security;

drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles
  for select to authenticated using (
    auth.uid() = id
    or public.is_guru()
    or public.is_guru_kelas_of(class_id)
    or (role = 'siswa' and public.is_assigned_teacher_of_class(class_id))
  );

drop policy if exists "subjects read" on public.subjects;
drop policy if exists "subjects insert guru" on public.subjects;
drop policy if exists "subjects update guru" on public.subjects;
drop policy if exists "subjects delete guru" on public.subjects;
create policy "subjects read" on public.subjects
  for select to authenticated using (auth.uid() is not null);
create policy "subjects insert guru" on public.subjects
  for insert to authenticated with check (public.is_guru());
create policy "subjects update guru" on public.subjects
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "subjects delete guru" on public.subjects
  for delete to authenticated using (public.is_guru());

drop policy if exists "teaching assignments read" on public.teaching_assignments;
drop policy if exists "teaching assignments insert guru" on public.teaching_assignments;
drop policy if exists "teaching assignments update guru" on public.teaching_assignments;
drop policy if exists "teaching assignments delete guru" on public.teaching_assignments;
create policy "teaching assignments read" on public.teaching_assignments
  for select to authenticated using (public.is_guru() or teacher_id = auth.uid() or public.is_guru_kelas_of(class_id));
create policy "teaching assignments insert guru" on public.teaching_assignments
  for insert to authenticated with check (public.is_guru());
create policy "teaching assignments update guru" on public.teaching_assignments
  for update to authenticated using (public.is_guru()) with check (public.is_guru());
create policy "teaching assignments delete guru" on public.teaching_assignments
  for delete to authenticated using (public.is_guru());

drop policy if exists "assessments read" on public.assessments;
drop policy if exists "assessments insert teacher" on public.assessments;
drop policy if exists "assessments update teacher" on public.assessments;
drop policy if exists "assessments delete teacher" on public.assessments;
create policy "assessments read" on public.assessments
  for select to authenticated using (
    public.is_guru()
    or public.teaches_subject_class(subject_id, class_id)
    or public.is_guru_kelas_of(class_id)
    or class_id = (select p.class_id from public.profiles p where p.id = auth.uid())
  );
create policy "assessments insert teacher" on public.assessments
  for insert to authenticated with check (
    public.teaches_subject_class(subject_id, class_id)
    and teacher_id = auth.uid()
  );
create policy "assessments update teacher" on public.assessments
  for update to authenticated
  using (public.teaches_subject_class(subject_id, class_id))
  with check (public.teaches_subject_class(subject_id, class_id));
create policy "assessments delete teacher" on public.assessments
  for delete to authenticated using (public.is_guru() or public.teaches_subject_class(subject_id, class_id));

drop policy if exists "grades read" on public.grades;
drop policy if exists "grades insert teacher" on public.grades;
drop policy if exists "grades update teacher" on public.grades;
drop policy if exists "grades delete teacher" on public.grades;
create policy "grades read" on public.grades
  for select to authenticated using (
    public.is_guru()
    or public.can_grade_assessment(assessment_id)
    or public.is_guru_kelas_of_assessment(assessment_id)
    or student_id = auth.uid()
  );
create policy "grades insert teacher" on public.grades
  for insert to authenticated with check (public.can_grade_student(assessment_id, student_id));
create policy "grades update teacher" on public.grades
  for update to authenticated
  using (public.can_grade_student(assessment_id, student_id))
  with check (public.can_grade_student(assessment_id, student_id));
create policy "grades delete teacher" on public.grades
  for delete to authenticated using (public.is_guru() or public.can_grade_student(assessment_id, student_id));

create or replace function public.import_grades(
  p_subject_id uuid,
  p_class_id text,
  p_assessments jsonb,
  p_grades jsonb
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_title text;
  v_aid uuid;
  v_count int := 0;
  v_sid uuid;
  v_score numeric;
begin
  if v_uid is null or not public.teaches_subject_class(p_subject_id, p_class_id) then
    raise exception 'Anda tidak ditugaskan untuk mapel dan kelas ini.';
  end if;
  if not exists (select 1 from public.subjects where id = p_subject_id) then
    raise exception 'Mapel tidak ditemukan.';
  end if;
  if not exists (select 1 from public.classes where id = p_class_id) then
    raise exception 'Kelas tidak ditemukan.';
  end if;
  if p_assessments is not null and jsonb_typeof(p_assessments) <> 'array' then
    raise exception 'Format penilaian tidak valid.';
  end if;
  if p_grades is not null and jsonb_typeof(p_grades) <> 'array' then
    raise exception 'Format nilai tidak valid.';
  end if;

  if p_grades is not null then
    for v_item in select * from jsonb_array_elements(p_grades) loop
      begin
        v_sid := nullif(v_item->>'student_id', '')::uuid;
        v_score := (v_item->>'score')::numeric;
      exception when others then
        raise exception 'Data nilai tidak valid.';
      end;
      v_title := nullif(btrim(coalesce(v_item->>'assessment_title', '')), '');
      if v_title is null then
        raise exception 'Nama penilaian tidak boleh kosong.';
      end if;
      if v_score is null or v_score < 0 or v_score > 100 then
        raise exception 'Nilai harus 0-100.';
      end if;
      if not exists (
        select 1 from public.profiles s
        where s.id = v_sid and s.role = 'siswa' and s.class_id = p_class_id
      ) then
        raise exception 'Ada siswa yang tidak terdaftar di kelas ini.';
      end if;
    end loop;
  end if;

  if p_assessments is not null then
    for v_item in select * from jsonb_array_elements(p_assessments) loop
      v_title := nullif(btrim(coalesce(v_item #>> '{}', '')), '');
      if v_title is null then
        raise exception 'Nama penilaian tidak boleh kosong.';
      end if;
      if not exists (
        select 1 from public.assessments a
        where a.subject_id = p_subject_id
          and a.class_id = p_class_id
          and lower(btrim(a.title)) = lower(v_title)
      ) then
        insert into public.assessments (subject_id, class_id, teacher_id, title, type)
        values (p_subject_id, p_class_id, v_uid, v_title, 'lainnya');
      end if;
    end loop;
  end if;

  if p_grades is not null then
    for v_item in select * from jsonb_array_elements(p_grades) loop
      v_sid := (v_item->>'student_id')::uuid;
      v_title := btrim(coalesce(v_item->>'assessment_title', ''));
      v_score := (v_item->>'score')::numeric;
      select a.id into v_aid
      from public.assessments a
      where a.subject_id = p_subject_id
        and a.class_id = p_class_id
        and lower(btrim(a.title)) = lower(v_title)
      limit 1;
      if v_aid is null then
        raise exception 'Penilaian tidak ditemukan.';
      end if;
      insert into public.grades (assessment_id, student_id, score)
      values (v_aid, v_sid, v_score)
      on conflict (assessment_id, student_id)
      do update set score = excluded.score, updated_at = now();
      v_count := v_count + 1;
    end loop;
  end if;

  return v_count;
end;
$$;
revoke all on function public.import_grades(uuid, text, jsonb, jsonb) from public;
revoke execute on function public.import_grades(uuid, text, jsonb, jsonb) from anon;
grant execute on function public.import_grades(uuid, text, jsonb, jsonb) to authenticated;

-- If an older draft schema was already applied, drop the old policies/tables first:
-- drop table if exists students cascade;
