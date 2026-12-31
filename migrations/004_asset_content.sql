-- Optional: keep the bytes of a figure in the database.
alter table assets add column if not exists content bytea;
create index if not exists assets_path_idx on assets (path);
