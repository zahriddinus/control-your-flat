-- Control Your Flat: platforma paneli uchun foydalanuvchilar ro'yxati (faqat platforma egasi).
-- Supabase -> SQL Editor'da bir marta ishga tushiriladi.
--
-- admin_users - hisoblar: email, ro'yxatdan o'tish, oxirgi kirish, tasdiq, reklama manbasi
-- va qaysi uylarda qaysi rolda (xonadosh ismi va telefoni bilan). Qidiruv va sahifalash bilan.

begin;

create or replace function public.admin_users(
  p_search text default null,
  p_sort text default 'created',
  p_limit integer default 50,
  p_offset integer default 0
)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_search text := nullif(lower(btrim(coalesce(p_search, ''))), '');
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 200));
begin
  if not public.is_platform_admin() then
    raise exception 'not_allowed';
  end if;

  return (
    with base as (
      select
        a.id,
        a.email,
        a.created_at,
        a.last_sign_in_at,
        a.email_confirmed_at is not null as confirmed,
        coalesce(nullif(lower(btrim(a.raw_user_meta_data ->> 'utm_source')), ''), 'direct') as source,
        a.raw_user_meta_data ->> 'utm_campaign' as campaign,
        (
          select coalesce(json_agg(json_build_object(
            'flat', f.name,
            'role', m.role,
            'name', btrim(coalesce(u.name, '') || ' ' || coalesce(u.last_name, '')),
            'phone', u.phone_number,
            'nickname', u.nickname,
            'joined_at', m.joined_at
          ) order by m.joined_at), '[]'::json)
          from public.flat_members m
          join public.flats f on f.id = m.flat_id
          left join public.users u on u.user_id = m.resident_id
          where m.auth_user_id = a.id
        ) as flats
      from auth.users a
    ),
    filtered as (
      select * from base b
      where v_search is null
         or lower(b.email) like '%' || v_search || '%'
         or lower(b.flats::text) like '%' || v_search || '%'
    )
    select json_build_object(
      'total', (select count(*) from filtered),
      'rows', coalesce((
        select json_agg(row_to_json(page))
        from (
          select * from filtered
          order by
            case when p_sort = 'last_seen' then last_sign_in_at end desc nulls last,
            case when p_sort = 'email' then email end asc,
            created_at desc
          limit v_limit offset greatest(0, coalesce(p_offset, 0))
        ) as page
      ), '[]'::json)
    )
  );
end;
$$;

revoke execute on function public.admin_users(text, text, integer, integer) from public, anon;
grant execute on function public.admin_users(text, text, integer, integer) to authenticated;

commit;
