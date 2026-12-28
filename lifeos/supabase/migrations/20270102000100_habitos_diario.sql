-- LifeOS · Fase 5: o diário é sempre privado, garantido pelo banco.
alter table public.notes add constraint diario_privado check (kind <> 'diary' or visibility = 'private');
