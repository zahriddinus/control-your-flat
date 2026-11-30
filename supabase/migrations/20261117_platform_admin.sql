-- Control Your Flat: platforma egasi uchun /admin panel (faqat raqamlar, shaxsiy ma'lumotsiz).
-- Supabase -> SQL Editor'da bir marta ishga tushiriladi (hammasi bitta tranzaksiyada).
--
-- platform_admins - panelni ko'ra oladigan hisoblar. O'zingizni qo'shish (email'ni o'zingiz yozasiz,
-- bu faylga yozilmaydi):
--   insert into public.platform_admins (auth_user_id)
--   select id from auth.users where email = 'SIZNING@EMAIL';
--
-- Reklama manbasi: sayt ro'yxatdan o'tishda havoladagi utm_source/utm_medium/utm_campaign ni
-- hisob metama'lumotiga (raw_user_meta_data) yozadi; admin_stats ularni faqat sanaydi.

begin;

create table if not exists public.platform_admins (
  auth_user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.platform_admins a where a.auth_user_id = auth.uid());
$$;

-- p_days kunlik grafiklar uchun (7..180). Hamma natija - faqat sonlar
create or replace function public.admin_stats(p_days integer default 30)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(7, least(coalesce(p_days, 30), 180));
  v_from date := (now() at time zone 'Asia/Tashkent')::date - (v_days - 1);
begin
  if not public.is_platform_admin() then
    raise exception 'not_allowed';
  end if;

  return json_build_object(
    'days', v_days,

    'totals', json_build_object(
      'accounts', (select count(*) from auth.users),
      'confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
      'flats', (select count(*) from public.flats),
      'residents', (select count(*) from public.users),
      'members', (select count(*) from public.flat_members),
      'custom_tasks', (select count(*) from public.flat_tasks where is_custom),
      'active_7', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
      'active_30', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
      'new_period', (select count(*) from auth.users
                     where (created_at at time zone 'Asia/Tashkent')::date >= v_from)
    ),

    -- Har kuni: yangi hisoblar, yangi uylar, "Bajardim" belgilari
    'daily', (
      select json_agg(json_build_object(
        'day', d.day,
        'signups', (select count(*) from auth.users u
                    where (u.created_at at time zone 'Asia/Tashkent')::date = d.day),
        'flats', (select count(*) from public.flats f
                  where (f.created_at at time zone 'Asia/Tashkent')::date = d.day),
        'done', (select count(*) from public.duty_done x where x.day = d.day)
      ) order by d.day)
      from (select generate_series(v_from, v_from + (v_days - 1), interval '1 day')::date as day) as d
    ),

    -- Reklama manbalari (ro'yxatdan o'tganlar bo'yicha)
    'sources', (
      select coalesce(json_agg(json_build_object('source', s.source, 'count', s.count) order by s.count desc), '[]'::json)
      from (
        select coalesce(nullif(lower(btrim(raw_user_meta_data ->> 'utm_source')), ''), 'direct') as source,
               count(*) as count
        from auth.users
        group by 1
      ) as s
    ),

    -- Voronka: hisob -> uyga a'zo -> o'z uyini yaratgan -> taklif yuborgan -> taklif bilan qo'shilgan
    'funnel', json_build_object(
      'accounts', (select count(*) from auth.users),
      'with_flat', (select count(distinct auth_user_id) from public.flat_members),
      'created_flat', (select count(distinct created_by) from public.flats where created_by is not null),
      'sent_invite', (select count(distinct created_by) from public.invites where created_by is not null),
      'joined_by_invite', (select count(*) from public.invites where used_at is not null)
    ),

    'engagement', json_build_object(
      'done_period', (select count(*) from public.duty_done where day >= v_from),
      'swaps_period', (select count(*) from public.swap_requests
                       where status = 'accepted' and resolved_at >= v_from),
      'invites_period', (select count(*) from public.invites where created_at >= v_from)
    )
  );
end;
$$;

revoke execute on function public.is_platform_admin(), public.admin_stats(integer) from public, anon;
grant execute on function public.is_platform_admin(), public.admin_stats(integer) to authenticated;

commit;
