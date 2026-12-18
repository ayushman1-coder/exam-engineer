-- Fix OCR/import year typos that leaked into the question bank.
update questions set year = 2026, updated_at = now() where year = 2028;
update questions set year = 2018, updated_at = now() where year = 2038;
update questions set year = 2016, updated_at = now() where year = 2076;

-- Clamp any remaining absurd future years using a safe bound.
update questions
set year = null, updated_at = now()
where year is not null and (year < 2000 or year > 2026);
