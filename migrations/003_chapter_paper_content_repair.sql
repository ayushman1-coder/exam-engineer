-- Chapter↔paper content repair (text-level spot fixes).
-- Full stem/option/asset payloads are also applied by scripts/seed.mjs repair
-- path from seed/bank.json.gz + seed/repair-ids.json when the DB already has rows.
--
-- These statements are no-ops on empty DBs (0 rows updated / guarded inserts).

-- Alternating Current chapter q137: clean paper latex for stem + options A–D.
update questions
set stem_latex = 'Primary coil of a transformer is connected to$220\,\mathrm{V}$AC. Primary and secondary turns of the transformer are$100$and$10$respectively. Secondary coil of transformer is connected to two series resistances as shown in figure. The output voltage$(V_{0})$is:',
    search_text = 'Primary coil of a transformer is connected to 220 V AC. Primary and secondary turns of the transformer are 100 and 10 respectively. Secondary coil of transformer is connected to two series resistances as shown in figure. The output voltage V0 is: physics 2024',
    updated_at = now()
where id = 'physics:alternating-current:q137';

delete from question_options
where question_id = 'physics:alternating-current:q137'
  and exists (select 1 from questions where id = 'physics:alternating-current:q137');

insert into question_options (question_id, label, latex, asset_id, sort_order)
select v.question_id, v.label, v.latex, null, v.sort_order
from (values
  ('physics:alternating-current:q137', 'A', '$7\,\mathrm{V}$', 0),
  ('physics:alternating-current:q137', 'B', '$15\,\mathrm{V}$', 1),
  ('physics:alternating-current:q137', 'C', '$44\,\mathrm{V}$', 2),
  ('physics:alternating-current:q137', 'D', '$22\,\mathrm{V}$', 3)
) as v(question_id, label, latex, sort_order)
where exists (select 1 from questions where id = 'physics:alternating-current:q137');

-- Chemistry aldehydes/ketones q097: clean stem with chem formulas + option latex.
update questions
set stem_latex = 'Isobutyraldehyde on reaction with formaldehyde and $\mathrm{K_2CO_3}$ gives compound ''A''. Compound ''A'' reacts with $\mathrm{KCN}$ and yields compound ''B'', which on hydrolysis gives a stable compound ''C''. The compound ''C'' is',
    correct_option = 'C',
    search_text = 'Isobutyraldehyde on reaction with formaldehyde and K2CO3 gives compound A. Compound A reacts with KCN and yields compound B, which on hydrolysis gives a stable compound C. The compound C is chemistry 2022',
    year = 2022,
    shift = 2,
    session_label = '28 Jun, Shift 2',
    updated_at = now()
where id = 'chemistry:aldehydes-and-ketones:q097';

delete from question_options
where question_id = 'chemistry:aldehydes-and-ketones:q097'
  and exists (select 1 from questions where id = 'chemistry:aldehydes-and-ketones:q097');

insert into question_options (question_id, label, latex, asset_id, sort_order)
select v.question_id, v.label, v.latex, null, v.sort_order
from (values
  ('chemistry:aldehydes-and-ketones:q097', 'A', '$\mathrm{HO{-}CH_2{-}C(CH_3)_2{-}CH(OH){-}COOH}$', 0),
  ('chemistry:aldehydes-and-ketones:q097', 'B', '$\mathrm{HO{-}CH_2CH_2{-}CH(CH_3){-}CH(OH){-}COOH}$', 1),
  ('chemistry:aldehydes-and-ketones:q097', 'C', '', 2),
  ('chemistry:aldehydes-and-ketones:q097', 'D', '', 3)
) as v(question_id, label, latex, sort_order)
where exists (select 1 from questions where id = 'chemistry:aldehydes-and-ketones:q097');
