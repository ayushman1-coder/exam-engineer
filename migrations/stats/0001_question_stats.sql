-- Cloudflare D1. One row for each question: totals of all visitors, nothing about a single visitor.
create table if not exists question_stats (
  question_id text primary key,
  correct integer not null default 0,
  partial integer not null default 0,
  incorrect integer not null default 0,
  skipped integer not null default 0,
  timed integer not null default 0,
  seconds integer not null default 0
) without rowid;
