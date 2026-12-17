-- AI StudyMate - Initial Database Schema & RLS Policies
-- Conforms to Supabase Security & Postgres Best Practices

create extension if not exists pgcrypto;

-- Private schema for internal trigger helpers (not exposed via Data API)
create schema if not exists private;

-- Generic updated_at trigger function (SECURITY INVOKER)
create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  school_level text not null default '',
  is_minor boolean not null default false,
  consent_accepted_at timestamptz,
  preferred_locale text not null default 'nl' check (preferred_locale in ('nl', 'en')),
  daily_study_hours numeric(4, 2) not null default 2.50 check (daily_study_hours >= 0.5 and daily_study_hours <= 14),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_study_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Auto-create profile on user signup
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    full_name,
    is_minor,
    consent_accepted_at,
    preferred_locale
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce((new.raw_user_meta_data ->> 'is_minor')::boolean, false),
    case
      when coalesce((new.raw_user_meta_data ->> 'consent_accepted')::boolean, false)
      then now()
      else null
    end,
    case
      when (new.raw_user_meta_data ->> 'preferred_locale') in ('nl', 'en')
      then (new.raw_user_meta_data ->> 'preferred_locale')
      else 'nl'
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 2. Subjects (Vakken)
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  color text not null default '#4F46E5' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);

create index if not exists idx_subjects_user_id on public.subjects(user_id);
alter table public.subjects enable row level security;

create policy "subjects_select_own" on public.subjects for select to authenticated using ((select auth.uid()) = user_id);
create policy "subjects_insert_own" on public.subjects for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "subjects_update_own" on public.subjects for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "subjects_delete_own" on public.subjects for delete to authenticated using ((select auth.uid()) = user_id);

-- 3. Assignments (Opdrachten)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null default '',
  deadline timestamptz not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  estimated_minutes integer not null default 60 check (estimated_minutes >= 5 and estimated_minutes <= 1200),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assignments_user_deadline on public.assignments(user_id, deadline);
create index if not exists idx_assignments_user_status on public.assignments(user_id, status);
alter table public.assignments enable row level security;

create policy "assignments_select_own" on public.assignments for select to authenticated using ((select auth.uid()) = user_id);
create policy "assignments_insert_own" on public.assignments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "assignments_update_own" on public.assignments for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "assignments_delete_own" on public.assignments for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_assignments_updated_at
  before update on public.assignments
  for each row execute function private.set_updated_at();

-- 4. Exams (Toetsen)
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  exam_date timestamptz not null,
  difficulty integer not null default 3 check (difficulty between 1 and 5),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_exams_user_date on public.exams(user_id, exam_date);
alter table public.exams enable row level security;

create policy "exams_select_own" on public.exams for select to authenticated using ((select auth.uid()) = user_id);
create policy "exams_insert_own" on public.exams for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "exams_update_own" on public.exams for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "exams_delete_own" on public.exams for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_exams_updated_at
  before update on public.exams
  for each row execute function private.set_updated_at();

-- 5. Study Blocks (Slimme planning)
create table if not exists public.study_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  assignment_id uuid references public.assignments(id) on delete set null,
  exam_id uuid references public.exams(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  start_time timestamptz not null,
  end_time timestamptz not null,
  block_type text not null default 'study' check (block_type in ('study', 'break')),
  status text not null default 'planned' check (status in ('planned', 'completed', 'missed')),
  ai_generated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_study_blocks_user_time on public.study_blocks(user_id, start_time, end_time);
alter table public.study_blocks enable row level security;

create policy "study_blocks_select_own" on public.study_blocks for select to authenticated using ((select auth.uid()) = user_id);
create policy "study_blocks_insert_own" on public.study_blocks for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "study_blocks_update_own" on public.study_blocks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "study_blocks_delete_own" on public.study_blocks for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_study_blocks_updated_at
  before update on public.study_blocks
  for each row execute function private.set_updated_at();

-- Integrity trigger: prevent overlapping active study blocks & scheduling after deadlines
create or replace function private.validate_study_block()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deadline timestamptz;
  v_exam_date timestamptz;
begin
  if new.end_time <= new.start_time then
    raise exception 'Eindtijd moet na starttijd liggen.';
  end if;

  -- Check overlapping planned/completed blocks for same user (missed blocks can be replaced/rescheduled)
  if new.status <> 'missed' and exists (
    select 1
    from public.study_blocks sb
    where sb.user_id = new.user_id
      and sb.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
      and sb.status <> 'missed'
      and tstzrange(sb.start_time, sb.end_time, '[)') && tstzrange(new.start_time, new.end_time, '[)')
  ) then
    raise exception 'Studieblok overlapt met een bestaand blok.';
  end if;

  if new.assignment_id is not null then
    select deadline into v_deadline
    from public.assignments
    where id = new.assignment_id and user_id = new.user_id;

    if v_deadline is not null and new.end_time > v_deadline then
      raise exception 'Studieblok mag niet na de deadline van de opdracht vallen.';
    end if;
  end if;

  if new.exam_id is not null then
    select exam_date into v_exam_date
    from public.exams
    where id = new.exam_id and user_id = new.user_id;

    if v_exam_date is not null and new.end_time > v_exam_date then
      raise exception 'Studieblok mag niet na het tijdstip van de toets vallen.';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_validate_study_block
  before insert or update on public.study_blocks
  for each row execute function private.validate_study_block();

-- 6. Materials (Geüploade lesstof)
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  source_type text not null check (source_type in ('pdf', 'docx', 'txt', 'image', 'pasted')),
  storage_path text,
  mime_type text,
  file_size_bytes integer check (file_size_bytes is null or (file_size_bytes >= 0 and file_size_bytes <= 20971520)),
  extracted_text text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_materials_user_id on public.materials(user_id, created_at desc);
alter table public.materials enable row level security;

create policy "materials_select_own" on public.materials for select to authenticated using ((select auth.uid()) = user_id);
create policy "materials_insert_own" on public.materials for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "materials_update_own" on public.materials for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "materials_delete_own" on public.materials for delete to authenticated using ((select auth.uid()) = user_id);

-- 7. Summaries (AI-samenvattingen)
create table if not exists public.summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  format text not null check (format in ('short', 'detailed', 'bullets', 'flashcards')),
  content_markdown text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_summaries_user_id on public.summaries(user_id, created_at desc);
alter table public.summaries enable row level security;

create policy "summaries_select_own" on public.summaries for select to authenticated using ((select auth.uid()) = user_id);
create policy "summaries_insert_own" on public.summaries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "summaries_update_own" on public.summaries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "summaries_delete_own" on public.summaries for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_summaries_updated_at
  before update on public.summaries
  for each row execute function private.set_updated_at();

-- 8. Flashcards
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  summary_id uuid not null references public.summaries(id) on delete cascade,
  question text not null check (char_length(trim(question)) > 0),
  answer text not null check (char_length(trim(answer)) > 0),
  mastered boolean not null default false,
  review_count integer not null default 0 check (review_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_flashcards_summary on public.flashcards(summary_id);
create index if not exists idx_flashcards_user on public.flashcards(user_id);
alter table public.flashcards enable row level security;

create policy "flashcards_select_own" on public.flashcards for select to authenticated using ((select auth.uid()) = user_id);
create policy "flashcards_insert_own" on public.flashcards for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "flashcards_update_own" on public.flashcards for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "flashcards_delete_own" on public.flashcards for delete to authenticated using ((select auth.uid()) = user_id);

-- 9. Chats
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  mode text not null default 'normal' check (mode in ('normal', 'simple', 'example', 'quiz')),
  selected_material_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chats_user_updated on public.chats(user_id, updated_at desc);
alter table public.chats enable row level security;

create policy "chats_select_own" on public.chats for select to authenticated using ((select auth.uid()) = user_id);
create policy "chats_insert_own" on public.chats for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "chats_update_own" on public.chats for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "chats_delete_own" on public.chats for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_chats_updated_at
  before update on public.chats
  for each row execute function private.set_updated_at();

-- 10. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id uuid not null references public.chats(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_chat_created on public.messages(chat_id, created_at asc);
create index if not exists idx_messages_user on public.messages(user_id);
alter table public.messages enable row level security;

create policy "messages_select_own" on public.messages for select to authenticated using ((select auth.uid()) = user_id);
create policy "messages_insert_own" on public.messages for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "messages_update_own" on public.messages for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "messages_delete_own" on public.messages for delete to authenticated using ((select auth.uid()) = user_id);

-- 11. AI Rate Limits (per-user fixed window)
create table if not exists public.ai_rate_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  window_start timestamptz not null,
  request_count integer not null default 1 check (request_count >= 1),
  unique (user_id, endpoint, window_start)
);

create index if not exists idx_ai_rate_limits_lookup on public.ai_rate_limits(user_id, endpoint, window_start);
alter table public.ai_rate_limits enable row level security;

create policy "ai_rate_limits_select_own" on public.ai_rate_limits for select to authenticated using ((select auth.uid()) = user_id);
create policy "ai_rate_limits_insert_own" on public.ai_rate_limits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "ai_rate_limits_update_own" on public.ai_rate_limits for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ai_rate_limits_delete_own" on public.ai_rate_limits for delete to authenticated using ((select auth.uid()) = user_id);

-- Private Storage bucket for uploaded study materials (max 20 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials',
  'materials',
  false,
  20971520,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do nothing;

-- Storage RLS: users can only read/write/update/delete inside their own {user_id}/ folder
create policy "materials_storage_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "materials_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "materials_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "materials_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
