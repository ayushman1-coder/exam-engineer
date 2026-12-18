-- JEE Main PYQ Practice Platform — core schema (Phase 1+)

create table if not exists subjects (
  id text primary key,
  name text not null
);

create table if not exists chapters (
  id text primary key,
  subject_id text not null references subjects(id),
  slug text not null,
  name text not null,
  source_page_url text,
  source_pdf_url text,
  unique (subject_id, slug)
);

create table if not exists topics (
  id text primary key,
  chapter_id text not null references chapters(id) on delete cascade,
  slug text not null,
  name text not null,
  unique (chapter_id, slug)
);

create table if not exists exam_papers (
  id text primary key,
  exam text not null default 'jee-main',
  year int not null,
  exam_date date,
  shift int,
  session_label text,
  question_count int not null default 0,
  source_page_url text,
  source_pdf_url text,
  unique (exam, year, id)
);

create table if not exists marking_schemes (
  id text primary key,
  paper_id text references exam_papers(id) on delete cascade,
  question_type text not null,
  marks numeric not null default 4,
  negative_marks numeric not null default 1,
  notes text,
  unique (paper_id, question_type)
);

create table if not exists assets (
  id text primary key,
  path text not null,
  url text,
  kind text not null,
  width int,
  height int,
  bytes int,
  alt text,
  created_at timestamptz not null default now()
);

create table if not exists questions (
  id text primary key,
  subject_id text not null references subjects(id),
  chapter_id text references chapters(id),
  topic_id text references topics(id),
  paper_id text references exam_papers(id),
  q_no int,
  section text,
  type text not null check (type in ('mcq_single','mcq_multi','numerical','assert_reason','other')),
  stem_latex text not null default '',
  marks numeric,
  negative_marks numeric,
  difficulty text check (difficulty is null or difficulty in ('easy','medium','hard')),
  correct_option text,
  correct_value numeric,
  value_tolerance numeric default 0,
  solution_latex text,
  solution_status text not null default 'pending',
  source_kind text not null check (source_kind in ('chapter_pdf','full_paper_pdf','manual')),
  source_pdf text,
  source_pages int[],
  year int,
  shift int,
  exam_date date,
  session_label text,
  search_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists question_options (
  question_id text not null references questions(id) on delete cascade,
  label text not null,
  latex text,
  asset_id text references assets(id),
  sort_order int not null default 0,
  primary key (question_id, label)
);

create table if not exists question_chapters (
  question_id text not null references questions(id) on delete cascade,
  chapter_id text not null references chapters(id) on delete cascade,
  is_primary boolean not null default true,
  primary key (question_id, chapter_id)
);

create table if not exists question_assets (
  question_id text not null references questions(id) on delete cascade,
  asset_id text not null references assets(id),
  role text not null,
  position int not null default 0,
  primary key (question_id, asset_id, role)
);

create table if not exists guest_users (
  id text primary key,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  display_label text,
  migrated_to_user_id text
);

create table if not exists test_attempts (
  id text primary key,
  guest_id text not null references guest_users(id) on delete cascade,
  mode text not null check (mode in ('practice','test')),
  source_type text not null check (source_type in ('paper','chapter','custom','revision','bookmark')),
  title text not null,
  paper_id text references exam_papers(id),
  filter_json jsonb not null default '{}'::jsonb,
  question_ids text[] not null,
  duration_seconds int,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  expires_at timestamptz,
  status text not null default 'in_progress' check (status in ('in_progress','submitted','expired','abandoned')),
  total_marks numeric,
  marks_obtained numeric,
  correct_count int not null default 0,
  incorrect_count int not null default 0,
  unattempted_count int not null default 0,
  accuracy numeric,
  total_active_seconds int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists attempt_questions (
  id text primary key,
  attempt_id text not null references test_attempts(id) on delete cascade,
  question_id text not null references questions(id),
  position int not null,
  selected_option text,
  numerical_value numeric,
  is_correct boolean,
  marks_awarded numeric,
  status text not null default 'not_visited' check (status in (
    'not_visited','not_answered','answered','marked_for_review','answered_marked_for_review'
  )),
  active_seconds int not null default 0,
  first_seen_at timestamptz,
  last_active_at timestamptz,
  answered_at timestamptz,
  unique (attempt_id, question_id),
  unique (attempt_id, position)
);

create table if not exists bookmarks (
  guest_id text not null references guest_users(id) on delete cascade,
  question_id text not null references questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guest_id, question_id)
);

create table if not exists question_reports (
  id text primary key,
  guest_id text not null references guest_users(id) on delete cascade,
  question_id text not null references questions(id) on delete cascade,
  category text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  admin_note text
);

create table if not exists saved_custom_tests (
  id text primary key,
  guest_id text not null references guest_users(id) on delete cascade,
  name text not null,
  filter_json jsonb not null default '{}'::jsonb,
  question_count int,
  duration_seconds int,
  mode text not null default 'test' check (mode in ('practice','test')),
  order_mode text not null default 'random' check (order_mode in ('original','random')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists daily_activity (
  guest_id text not null references guest_users(id) on delete cascade,
  activity_date date not null,
  questions_solved int not null default 0,
  correct_count int not null default 0,
  incorrect_count int not null default 0,
  practice_seconds int not null default 0,
  test_seconds int not null default 0,
  primary key (guest_id, activity_date)
);

create table if not exists import_runs (
  id text primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running',
  report_json jsonb not null default '{}'::jsonb
);

create index if not exists exam_papers_year_idx on exam_papers(year, session_label, exam_date, shift);
create index if not exists questions_chapter_idx on questions(chapter_id, q_no);
create index if not exists questions_paper_idx on questions(paper_id, q_no);
create index if not exists questions_subject_year_idx on questions(subject_id, year, shift);
create index if not exists questions_type_idx on questions(type);
create index if not exists questions_difficulty_idx on questions(difficulty);
create index if not exists questions_search_text_idx on questions(search_text);
create index if not exists question_chapters_chapter_idx on question_chapters(chapter_id);
create index if not exists test_attempts_guest_idx on test_attempts(guest_id, created_at desc);
create index if not exists attempt_questions_attempt_idx on attempt_questions(attempt_id, position);
create index if not exists bookmarks_guest_idx on bookmarks(guest_id, created_at desc);
create index if not exists daily_activity_guest_idx on daily_activity(guest_id, activity_date desc);
create index if not exists question_reports_status_idx on question_reports(status, created_at desc);
