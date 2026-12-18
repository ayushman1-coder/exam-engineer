-- Persist figure bytes so /assets keeps working even when the publish pack
-- cannot ship the full archive (50MB limit).
alter table assets add column if not exists content bytea;
create index if not exists assets_path_idx on assets (path);
