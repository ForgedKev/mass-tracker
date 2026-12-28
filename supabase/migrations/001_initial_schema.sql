-- ============================================================================
-- Mass Tracker — Initial Supabase Schema, RLS Policies & Storage Setup
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "pgcrypto";

-- Shared updated_at trigger helper
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. WORKOUT SPLITS (7-Day Monday-Sunday Schedule)
-- ============================================================================
create table if not exists public.workout_splits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day_index smallint not null check (day_index between 0 and 6), -- 0 = Monday .. 6 = Sunday
  day_name text not null,                                        -- e.g. 'Monday'
  split_label text not null default 'Training',                  -- e.g. 'Push', 'Pull', 'Legs', 'Rest'
  is_rest_day boolean not null default false,
  notes text default '',
  planned_exercises jsonb not null default '[]'::jsonb,          -- optional template exercise names
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, day_index)
);

create index if not exists idx_workout_splits_user on public.workout_splits(user_id, day_index);

drop trigger if exists set_workout_splits_updated_at on public.workout_splits;
create trigger set_workout_splits_updated_at
  before update on public.workout_splits
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 2. EXERCISES (User's Exercise Library)
-- ============================================================================
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  muscle_group text not null default 'Other',
  default_day_index smallint check (default_day_index between 0 and 6),
  notes text default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, name)
);

create index if not exists idx_exercises_user_name on public.exercises(user_id, name);

drop trigger if exists set_exercises_updated_at on public.exercises;
create trigger set_exercises_updated_at
  before update on public.exercises
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 3. WORKOUT LOGS (Strength Sets & Sessions)
-- ============================================================================
create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete set null,
  exercise_name text not null,
  session_date date not null default current_date,
  day_index smallint not null check (day_index between 0 and 6),
  split_label text not null default '',
  sets jsonb not null default '[]'::jsonb, -- [{ "id": "...", "setNumber": 1, "weightLbs": 185, "reps": 8 }]
  notes text default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_workout_logs_user_date on public.workout_logs(user_id, session_date desc);
create index if not exists idx_workout_logs_user_exercise on public.workout_logs(user_id, exercise_name, session_date desc);

drop trigger if exists set_workout_logs_updated_at on public.workout_logs;
create trigger set_workout_logs_updated_at
  before update on public.workout_logs
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 4. CARDIO LOGS (StairMaster & Run Sessions)
-- ============================================================================
create table if not exists public.cardio_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_date date not null default current_date,
  modality text not null check (modality in ('StairMaster', 'Run')),
  duration_seconds integer not null check (duration_seconds >= 0),
  -- StairMaster fields
  stairmaster_level numeric(4,1),
  total_steps integer,
  floors_climbed numeric(6,1),
  perceived_intensity text check (perceived_intensity in ('Low', 'Moderate', 'High', 'HIIT')),
  -- Run fields (distance stored canonically in miles)
  distance_miles numeric(7,3),
  avg_pace_sec_per_mile integer,
  incline_or_terrain text default '',
  run_intensity_zone text default '',
  -- Heart rate & calories
  avg_heart_rate integer,
  max_heart_rate integer,
  hr_zone smallint check (hr_zone between 1 and 5),
  estimated_calories integer,
  notes text default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_cardio_logs_user_date on public.cardio_logs(user_id, session_date desc);
create index if not exists idx_cardio_logs_user_modality on public.cardio_logs(user_id, modality, session_date desc);

drop trigger if exists set_cardio_logs_updated_at on public.cardio_logs;
create trigger set_cardio_logs_updated_at
  before update on public.cardio_logs
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. BODY COMP LOGS (Body Composition & Daily Nutrition)
-- ============================================================================
create table if not exists public.body_comp_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  body_weight_lbs numeric(6,2) not null,
  body_fat_pct numeric(5,2),
  lean_body_mass_lbs numeric(6,2),
  lean_mass_overridden boolean not null default false,
  muscle_mass_lbs numeric(6,2),
  calories_kcal integer,
  protein_g numeric(6,1),
  carbs_g numeric(6,1),
  fats_g numeric(6,1),
  notes text default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, entry_date)
);

create index if not exists idx_body_comp_logs_user_date on public.body_comp_logs(user_id, entry_date desc);

drop trigger if exists set_body_comp_logs_updated_at on public.body_comp_logs;
create trigger set_body_comp_logs_updated_at
  before update on public.body_comp_logs
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. PROGRESS PHOTOS (Check-in Photos Linked to Date & Stats)
-- ============================================================================
create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  checkin_date date not null,
  pose_tag text not null check (pose_tag in ('Front', 'Side', 'Back')),
  storage_path text not null,
  body_weight_lbs numeric(6,2),
  body_fat_pct numeric(5,2),
  lean_body_mass_lbs numeric(6,2),
  muscle_mass_lbs numeric(6,2),
  notes text default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_progress_photos_user_date on public.progress_photos(user_id, checkin_date desc);

drop trigger if exists set_progress_photos_updated_at on public.progress_photos;
create trigger set_progress_photos_updated_at
  before update on public.progress_photos
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 7. ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.workout_splits enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_logs enable row level security;
alter table public.cardio_logs enable row level security;
alter table public.body_comp_logs enable row level security;
alter table public.progress_photos enable row level security;

-- workout_splits
create policy "Users manage own workout_splits"
  on public.workout_splits for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- exercises
create policy "Users manage own exercises"
  on public.exercises for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- workout_logs
create policy "Users manage own workout_logs"
  on public.workout_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- cardio_logs
create policy "Users manage own cardio_logs"
  on public.cardio_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- body_comp_logs
create policy "Users manage own body_comp_logs"
  on public.body_comp_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- progress_photos
create policy "Users manage own progress_photos"
  on public.progress_photos for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- 8. SUPABASE STORAGE BUCKET & POLICIES FOR PROGRESS PHOTOS
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'progress-photos',
  'progress-photos',
  false,
  10485760, -- 10 MB per photo
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Users view own progress photos in storage"
  on storage.objects for select
  using (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users upload own progress photos in storage"
  on storage.objects for insert
  with check (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users update own progress photos in storage"
  on storage.objects for update
  using (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users delete own progress photos in storage"
  on storage.objects for delete
  using (
    bucket_id = 'progress-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
