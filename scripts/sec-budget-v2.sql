-- Additive migration; original boolean RPC and counter remain intact.
begin;
create or replace function public.sec_reserve_request_v2()
returns text
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
    b public.sec_request_budget%rowtype;
    t timestamptz;
    today date;
begin
    select * into b from public.sec_request_budget
    where id = 1 for update;
    if not found then return 'unavailable'; end if;
    t := clock_timestamp();
    today := timezone('utc', t)::date;
    if b.utc_day = today and b.used >= 120 then
        return 'daily_limit';
    end if;
    if t - b.last_request < interval '1 second' then
        return 'busy';
    end if;
    update public.sec_request_budget
    set last_request = t, utc_day = today,
        used = case when b.utc_day = today then b.used + 1 else 1 end
    where id = 1;
    return 'ok';
end;
$$;
revoke all on function public.sec_reserve_request_v2()
from public, anon, authenticated;
grant execute on function public.sec_reserve_request_v2()
to service_role;
commit;
