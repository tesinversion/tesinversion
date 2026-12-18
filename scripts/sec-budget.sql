-- Proposed migration, not executed. One quota shared by all function instances.
begin;
create table if not exists public.sec_request_budget (
 id smallint primary key check (id=1),
 last_request timestamptz not null default '-infinity',
 utc_day date not null default (timezone('utc',now())::date),
 used integer not null default 0 check (used>=0)
);
alter table public.sec_request_budget enable row level security;
revoke all on table public.sec_request_budget from public, anon, authenticated;
insert into public.sec_request_budget(id) values(1) on conflict do nothing;
create or replace function public.sec_reserve_request() returns boolean
language plpgsql security definer set search_path = pg_catalog, public as $$
declare b public.sec_request_budget%rowtype; t timestamptz; today date;
begin
 select * into b from public.sec_request_budget where id=1 for update;
 if not found then return false; end if;
 t := clock_timestamp(); today := timezone('utc',t)::date;
 if t-b.last_request < interval '1 second' then return false; end if;
 if b.utc_day=today and b.used>=120 then return false; end if;
 update public.sec_request_budget set last_request=t,utc_day=today,used=case when b.utc_day=today then b.used+1 else 1 end where id=1;
 return true;
end;
$$;
revoke all on function public.sec_reserve_request() from public, anon, authenticated;
grant execute on function public.sec_reserve_request() to service_role;
commit;
