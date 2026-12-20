-- 013: show Vatican City by its common name (code VA stays the same, so saved picks are unchanged).
update public.countries set name = 'Vatican City' where code = 'VA';
