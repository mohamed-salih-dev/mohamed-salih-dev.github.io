-- Items he adds from the admin: about paragraphs, points under the hero
-- buttons, and rows in the side card. Same posture as the other tables:
-- anyone may read, only the owner account may write.

create table if not exists public.site_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('about_para', 'hero_meta', 'side_fact')),
  title_ar text,
  title_en text,
  body_ar text,
  body_en text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.site_items enable row level security;
grant select on public.site_items to anon, authenticated;
grant insert, update, delete on public.site_items to authenticated;

drop policy if exists site_items_public_read on public.site_items;
drop policy if exists site_items_admin_write on public.site_items;

create policy site_items_public_read on public.site_items
  for select to anon, authenticated using (true);
create policy site_items_admin_write on public.site_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

select 'ddl ok' as result;
