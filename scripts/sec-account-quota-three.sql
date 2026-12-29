-- Development: existing calculator-account daily allowance, 1 -> 3.
-- Preserve already used import and concurrent reservations; no change to global request gate.
alter table public.sec_account_daily_quota add column if not exists used_count integer not null default 0 check (used_count between 0 and 3);
update public.sec_account_daily_quota set used_count=greatest(used_count,1) where consumed and used_count=0;
update public.sec_account_daily_quota set consumed=(used_count>=3);
create or replace function public.sec_account_quota_v1(p_user uuid,p_action text,p_token uuid default null)
returns jsonb language plpgsql set search_path to 'pg_catalog','public' as $function$
declare b public.sec_account_daily_quota%rowtype; t timestamptz; today date; next_reset timestamptz; state text; n integer; held boolean;
begin
 if p_user is null or p_action is null or p_action not in ('status','reserve','finish','release') or (p_action<>'status' and p_token is null) then return jsonb_build_object('status','unavailable'); end if;
 if p_action='reserve' then insert into public.sec_account_daily_quota(user_id,quota_day) values(p_user,timezone('utc',clock_timestamp())::date) on conflict(user_id) do nothing; end if;
 select * into b from public.sec_account_daily_quota where user_id=p_user for update;
 t:=clock_timestamp();today:=timezone('utc',t)::date;next_reset:=(today+1)::timestamp at time zone 'UTC';
 n:=case when b.quota_day=today then b.used_count else 0 end;
 held:=coalesce(b.quota_day=today and b.reserved_until>t,false);
 if p_action='status' then state:=case when n>=3 then 'daily_limit' when held then 'busy' else 'available' end;
 elsif p_action='reserve' then
  if n>=3 then state:='daily_limit';elsif held then state:='busy';else
   update public.sec_account_daily_quota set quota_day=today,used_count=n,consumed=false,reservation_id=p_token,reserved_until=t+interval '2 minutes' where user_id=p_user;
   held:=true;state:='reserved';end if;
 elsif p_action='finish' then
  if held and n<3 and b.reservation_id=p_token then n:=n+1;update public.sec_account_daily_quota set used_count=n,consumed=(n>=3),reservation_id=null,reserved_until=null where user_id=p_user;held:=false;state:='consumed';else state:='unavailable';end if;
 else
  if b.reservation_id=p_token and b.used_count<3 then update public.sec_account_daily_quota set reservation_id=null,reserved_until=null where user_id=p_user;held:=false;state:='released';else state:='unavailable';end if;
 end if;
 return jsonb_build_object('status',state,'remaining',greatest(0,3-n-case when held then 1 else 0 end),'reset_at',next_reset);
end;$function$;
revoke all on function public.sec_account_quota_v1(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.sec_account_quota_v1(uuid,text,uuid) to service_role;
