-- Pieza de contenido: qué dice la gráfica, los textos de la foto / cada slide del
-- carrusel y el link al diseño en Canva (se pega a mano).
alter table public.mk_content add column if not exists visual_brief text;
alter table public.mk_content add column if not exists slides text[] not null default '{}';
alter table public.mk_content add column if not exists canva_url text;
