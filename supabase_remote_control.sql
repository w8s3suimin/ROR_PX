-- ============================================================================
-- 遠端設定（rc_*）：只限擁有者本人使用
--   rc_devices  : 電腦端裝置（以 token 雜湊驗證）＋ 最新狀態心跳
--   rc_settings : 可遠端調整的設定（current = 電腦回報值，desired = 網頁要求值）
--   rc_commands : 一次性指令（pause / resume / reset_fatigue / reset_usage）
-- 電腦端只透過 rc_sync() 存取；網頁端靠 RLS 只允許擁有者。
-- 本檔只新增物件，不修改既有資料表或 RPC。可重複執行。
-- ============================================================================

create table if not exists public.rc_devices (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'PC',
  token_hash  text not null unique,
  status      jsonb not null default '{}'::jsonb,
  meta        jsonb not null default '{}'::jsonb,
  last_seen   timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists public.rc_settings (
  device_id   uuid not null references public.rc_devices(id) on delete cascade,
  key         text not null,
  current     jsonb,
  desired     jsonb,
  desired_at  timestamptz,
  applied_at  timestamptz,
  error       text,
  primary key (device_id, key)
);

create table if not exists public.rc_commands (
  id          bigint generated always as identity primary key,
  device_id   uuid not null references public.rc_devices(id) on delete cascade,
  cmd         text not null check (cmd in ('pause', 'resume', 'reset_fatigue', 'reset_usage')),
  status      text not null default 'pending' check (status in ('pending', 'done', 'rejected', 'expired')),
  result      text,
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);
create index if not exists rc_commands_device_status_idx on public.rc_commands (device_id, status, created_at);

-- ---------------------------------------------------------------------------
-- 擁有者判斷
-- ---------------------------------------------------------------------------
create or replace function public.rc_is_owner()
returns boolean
language sql stable
set search_path = public
as $$
  select auth.uid() = 'eb89c56d-14c1-40d2-ab18-cf2d7dd2fdab'::uuid
$$;

-- ---------------------------------------------------------------------------
-- 權限：預設全收回，只開網頁需要的欄位
-- ---------------------------------------------------------------------------
alter table public.rc_devices  enable row level security;
alter table public.rc_settings enable row level security;
alter table public.rc_commands enable row level security;

revoke all on public.rc_devices, public.rc_settings, public.rc_commands from anon, authenticated;
grant select on public.rc_devices, public.rc_settings, public.rc_commands to authenticated;
grant update (desired, desired_at) on public.rc_settings to authenticated;
grant insert (device_id, cmd) on public.rc_commands to authenticated;

drop policy if exists rc_devices_owner_select on public.rc_devices;
create policy rc_devices_owner_select on public.rc_devices
  for select to authenticated using (public.rc_is_owner());

drop policy if exists rc_settings_owner_select on public.rc_settings;
create policy rc_settings_owner_select on public.rc_settings
  for select to authenticated using (public.rc_is_owner());

drop policy if exists rc_settings_owner_update on public.rc_settings;
create policy rc_settings_owner_update on public.rc_settings
  for update to authenticated using (public.rc_is_owner()) with check (public.rc_is_owner());

drop policy if exists rc_commands_owner_select on public.rc_commands;
create policy rc_commands_owner_select on public.rc_commands
  for select to authenticated using (public.rc_is_owner());

drop policy if exists rc_commands_owner_insert on public.rc_commands;
create policy rc_commands_owner_insert on public.rc_commands
  for insert to authenticated with check (public.rc_is_owner() and status = 'pending');

-- ---------------------------------------------------------------------------
-- 電腦端同步：回報狀態與目前設定、回覆已處理項目，取回待處理的指令與設定
--   p_acks: [{"type":"cmd","id":1,"status":"done|rejected","result":"..."},
--            {"type":"set","key":"autoLoop","desired_at":"...","error":""}]
-- ---------------------------------------------------------------------------
create or replace function public.rc_sync(
  p_token   text,
  p_status  jsonb default null,
  p_current jsonb default null,
  p_acks    jsonb default null,
  p_meta    jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  d_id uuid;
  a    jsonb;
begin
  if p_token is null or length(p_token) < 32 then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select id into d_id from public.rc_devices
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if d_id is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  update public.rc_devices
     set status = coalesce(p_status, status),
         meta = coalesce(p_meta, meta),
         last_seen = now()
   where id = d_id;

  if p_current is not null and jsonb_typeof(p_current) = 'object' then
    insert into public.rc_settings (device_id, key, current)
    select d_id, t.k, t.v from jsonb_each(p_current) as t(k, v)
    on conflict (device_id, key) do update set current = excluded.current;
  end if;

  if p_acks is not null and jsonb_typeof(p_acks) = 'array' then
    for a in select value from jsonb_array_elements(p_acks) loop
      if a->>'type' = 'cmd' and a->>'status' in ('done', 'rejected') then
        update public.rc_commands
           set status = a->>'status', result = left(a->>'result', 300), done_at = now()
         where id = (a->>'id')::bigint and device_id = d_id and status = 'pending';
      elsif a->>'type' = 'set' then
        update public.rc_settings
           set desired = null, desired_at = null, applied_at = now(),
               error = nullif(left(a->>'error', 300), '')
         where device_id = d_id and key = a->>'key'
           and desired_at = (a->>'desired_at')::timestamptz;
      end if;
    end loop;
  end if;

  -- 過久沒被電腦取走的指令作廢（避免離線很久後才執行舊的「繼續」）
  update public.rc_commands
     set status = 'expired', done_at = now()
   where device_id = d_id and status = 'pending' and created_at < now() - interval '10 minutes';
  delete from public.rc_commands
   where device_id = d_id and created_at < now() - interval '7 days';

  return jsonb_build_object(
    'server_time', now(),
    'commands', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'cmd', c.cmd) order by c.id)
        from public.rc_commands c
       where c.device_id = d_id and c.status = 'pending'), '[]'::jsonb),
    'settings', coalesce((
      select jsonb_agg(jsonb_build_object('key', s.key, 'value', s.desired, 'desired_at', s.desired_at))
        from public.rc_settings s
       where s.device_id = d_id and s.desired_at is not null), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.rc_sync(text, jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.rc_sync(text, jsonb, jsonb, jsonb, jsonb) to anon, authenticated;
grant execute on function public.rc_is_owner() to authenticated;
