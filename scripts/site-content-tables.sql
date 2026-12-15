-- Nile CV site: editable content tables (hero/about/skills/certs/contact)
-- Same security posture as public.projects: anyone may read, only the owner account may write.

create table if not exists public.site_content (
  key text primary key,
  value_ar text not null default '',
  value_en text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  desc_ar text,
  desc_en text,
  cert_no text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  meta_ar text,
  meta_en text,
  number text,
  pdf_url text,
  thumb_url text,
  verify_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.site_content enable row level security;
alter table public.skills enable row level security;
alter table public.certificates enable row level security;

grant select on public.site_content, public.skills, public.certificates to anon, authenticated;
grant insert, update, delete on public.site_content, public.skills, public.certificates to authenticated;

drop policy if exists site_content_public_read on public.site_content;
drop policy if exists site_content_admin_write on public.site_content;
drop policy if exists skills_public_read on public.skills;
drop policy if exists skills_admin_write on public.skills;
drop policy if exists certificates_public_read on public.certificates;
drop policy if exists certificates_admin_write on public.certificates;

create policy site_content_public_read on public.site_content
  for select to anon, authenticated using (true);
create policy site_content_admin_write on public.site_content
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy skills_public_read on public.skills
  for select to anon, authenticated using (true);
create policy skills_admin_write on public.skills
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy certificates_public_read on public.certificates
  for select to anon, authenticated using (true);
create policy certificates_admin_write on public.certificates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

select 'ddl ok' as result;
