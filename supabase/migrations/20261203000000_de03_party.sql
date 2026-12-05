-- =====================================================================
-- LifeQuest · Đề 03 · Tổ đội (party): kết nối nhỏ + tiến độ hạn chế
--                      + xếp hạng tuần, bảo vệ dữ liệu cá nhân
-- Đội 08 AI FUS · AI Spin-off Innovation Hackathon 2026
--
-- Nguyên tắc:
--   1. KHÔNG cấp quyền đọc bảng save/quest gốc cho người khác.
--      Bạn cùng tổ đội chỉ thấy số liệu rút gọn qua RPC get_party_board.
--   2. Client không ghi trực tiếp bảng nào của tính năng này (trừ share_settings
--      và 2 sự kiện app_open/board_viewed): mọi thao tác ghi đi qua RPC
--      SECURITY DEFINER hoặc trigger trên public.quest_completions.
--   3. Mặc định từ chối (RLS bật, thu hồi quyền mặc định, chỉ mở SELECT tối thiểu).
--   4. Không đổi công thức EXP/gold gốc: điểm tổ đội là số đếm riêng.
-- =====================================================================

-- ---------- Bảng ----------------------------------------------------

create table public.parties (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 40),
  owner_id      uuid not null references auth.users(id) on delete cascade,
  goal_category text check (
    goal_category is null or goal_category in (
      'health', 'fitness', 'learning', 'work',
      'mindfulness', 'social', 'creative', 'exploration', 'home'
    )
  ),
  max_members   int  not null default 5 check (max_members between 2 and 30),
  weekly_goal   int  check (weekly_goal is null or weekly_goal between 1 and 500),
  created_at    timestamptz not null default now()
);

create table public.party_members (
  party_id   uuid not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nickname   text not null check (char_length(btrim(nickname)) between 1 and 24),
  role       text not null default 'member' check (role in ('owner', 'member')),
  invited_by uuid references auth.users(id) on delete set null,
  joined_at  timestamptz not null default now(),
  primary key (party_id, user_id)
);
create index party_members_user_idx on public.party_members (user_id);
create index party_members_invited_by_idx on public.party_members (invited_by);

-- Mã mời 8 ký tự, bỏ I và O để khỏi đọc nhầm với 1 và 0
create table public.party_invites (
  code       text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  party_id   uuid not null references public.parties(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  max_uses   int  not null default 10 check (max_uses between 1 and 50),
  uses       int  not null default 0,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

-- Người chơi tự chọn trường được chia sẻ (điểm cộng của đề)
create table public.share_settings (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  share_today     boolean not null default true,   -- số quest xong hôm nay
  share_week      boolean not null default true,   -- số ngày hoạt động / quest tuần này
  share_character boolean not null default true,   -- class và cấp nhân vật
  show_rank       boolean not null default true,   -- có mặt trên bảng xếp hạng tuần
  updated_at      timestamptz not null default now()
);

-- Nhật ký hoàn thành rút gọn theo tổ đội: chỉ trigger ghi, không lưu tiêu đề/mô tả/thưởng
create table public.quest_progress_log (
  party_id   uuid not null references public.parties(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  quest_id   uuid not null,
  period_key text not null check (char_length(btrim(period_key)) between 1 and 64),
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (party_id, user_id, quest_id, period_key)
);
create index quest_progress_log_party_day_idx
  on public.quest_progress_log (party_id, day, user_id);

-- Tín hiệu "tổ đội X vừa có thay đổi" cho Realtime: không chứa user_id hay số liệu
create table public.party_pings (
  id         bigint generated always as identity primary key,
  party_id   uuid not null references public.parties(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index party_pings_party_idx on public.party_pings (party_id, created_at);

-- Sự kiện để đo chỉ số thành công
create table public.app_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null check (name in (
               'app_open', 'party_created', 'party_joined', 'party_connected',
               'board_viewed', 'invite_created')),
  created_at timestamptz not null default now()
);
create index app_events_user_idx on public.app_events (user_id, name, created_at);

-- ---------- Hàm tiện ích -------------------------------------------

create or replace function public.lq_today() returns date
language sql stable set search_path = public as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;

-- Tuần bắt đầu thứ Hai, giờ Việt Nam
create or replace function public.lq_week_start() returns date
language sql stable set search_path = public as $$
  select date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;

-- SECURITY DEFINER để policy của party_members không tự gọi lại chính nó
create or replace function public.is_party_member(p_party uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.party_members
    where party_id = p_party and user_id = auth.uid()
  )
$$;

create or replace function public._require_uid() returns uuid
language plpgsql stable set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return v_uid;
end $$;

create or replace function public._mark_connected(p_user uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.app_events (user_id, name)
  select p_user, 'party_connected'
  where not exists (
    select 1 from public.app_events where user_id = p_user and name = 'party_connected'
  )
$$;

-- ---------- RLS ------------------------------------------------------

alter table public.parties            enable row level security;
alter table public.party_members      enable row level security;
alter table public.party_invites      enable row level security;
alter table public.share_settings     enable row level security;
alter table public.quest_progress_log enable row level security;
alter table public.party_pings        enable row level security;
alter table public.app_events         enable row level security;

revoke all on public.parties, public.party_members, public.party_invites,
              public.share_settings, public.quest_progress_log,
              public.party_pings, public.app_events
  from anon, authenticated;

grant select on public.parties, public.party_members, public.party_invites,
                public.party_pings, public.quest_progress_log
  to authenticated;
grant select, insert, update on public.share_settings to authenticated;
grant insert on public.app_events to authenticated;

create policy parties_select on public.parties
  for select to authenticated using (public.is_party_member(id));

create policy party_members_select on public.party_members
  for select to authenticated using (public.is_party_member(party_id));

create policy party_invites_select on public.party_invites
  for select to authenticated using (public.is_party_member(party_id));

create policy party_pings_select on public.party_pings
  for select to authenticated using (public.is_party_member(party_id));

-- Nhật ký chỉ chủ sở hữu đọc được; bạn bè chỉ thấy số đã gộp qua RPC
create policy quest_progress_log_select_own on public.quest_progress_log
  for select to authenticated using (user_id = auth.uid());

create policy share_settings_select_own on public.share_settings
  for select to authenticated using (user_id = auth.uid());
create policy share_settings_insert_own on public.share_settings
  for insert to authenticated with check (user_id = auth.uid());
create policy share_settings_update_own on public.share_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Client chỉ được tự ghi 2 sự kiện; các sự kiện còn lại do RPC ghi
create policy app_events_insert_own on public.app_events
  for insert to authenticated
  with check (user_id = auth.uid() and name in ('app_open', 'board_viewed'));

-- ---------- Trigger trên quest_completions ---------------------------

create or replace function public.trg_quest_completion_to_party()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_day        date;
  v_period_key text;
  v_party      record;
  v_day_count  int;
  v_rows       int;
begin
  -- Chặn ghi lùi/ghi trước: lệch đồng hồ máy chủ > 10 phút thì bỏ qua, không chặn lưu quest gốc
  if new.completed_at is null
     or abs(extract(epoch from (now() - new.completed_at))) > 600 then
    return new;
  end if;

  v_day := (new.completed_at at time zone 'Asia/Ho_Chi_Minh')::date;
  v_period_key := coalesce(nullif(btrim(new.period_key), ''), 'once');

  for v_party in
    select p.id
    from public.party_members m
    join public.parties p on p.id = m.party_id
    where m.user_id = new.player_id
      and (p.goal_category is null or p.goal_category = new.category)
  loop
    -- Tối đa 10 lần/ngày cho mỗi thành viên trong một tổ đội
    select count(*) into v_day_count
    from public.quest_progress_log
    where party_id = v_party.id
      and user_id = new.player_id
      and day = v_day;

    if v_day_count >= 10 then
      continue;
    end if;

    insert into public.quest_progress_log (party_id, user_id, quest_id, period_key, day)
    values (v_party.id, new.player_id, new.quest_id, v_period_key, v_day)
    on conflict do nothing;

    get diagnostics v_rows = row_count;
    if v_rows > 0 then
      insert into public.party_pings (party_id) values (v_party.id);
    end if;
  end loop;

  return new;
end $$;

drop trigger if exists quest_completion_to_party_trigger on public.quest_completions;
create trigger quest_completion_to_party_trigger
  after insert on public.quest_completions
  for each row
  execute function public.trg_quest_completion_to_party();

-- ---------- RPC --------------------------------------------------------

create or replace function public.create_party(
  p_name          text,
  p_nickname      text,
  p_goal_category text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := public._require_uid();
  v_id   uuid;
  v_goal text := nullif(btrim(p_goal_category), '');
begin
  if (select count(*) from party_members where user_id = v_uid) >= 3 then
    raise exception 'too_many_parties';
  end if;
  insert into parties (name, owner_id, goal_category)
    values (btrim(p_name), v_uid, v_goal)
    returning id into v_id;
  insert into party_members (party_id, user_id, nickname, role)
    values (v_id, v_uid, btrim(p_nickname), 'owner');
  insert into share_settings (user_id) values (v_uid) on conflict do nothing;
  insert into app_events (user_id, name) values (v_uid, 'party_created');
  return v_id;
end $$;

create or replace function public.create_invite(p_party uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_alpha constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 ký tự
  v_bytes bytea;
  v_code  text;
  v_idx   int;
begin
  if not exists (select 1 from party_members where party_id = p_party and user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  loop
    -- gen_random_uuid() là hàm lõi; byte 6 và 8 chứa bit phiên bản nên bỏ qua
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := '';
    foreach v_idx in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
      v_code := v_code || substr(v_alpha, 1 + (get_byte(v_bytes, v_idx) % 32), 1);
    end loop;
    begin
      insert into party_invites (code, party_id, created_by) values (v_code, p_party, v_uid);
      exit;
    exception when unique_violation then
      -- trùng mã: sinh lại
    end;
  end loop;
  insert into app_events (user_id, name) values (v_uid, 'invite_created');
  return v_code;
end $$;

create or replace function public.join_party(p_code text, p_nickname text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_inv   party_invites%rowtype;
  v_max   int;
  v_count int;
begin
  select * into v_inv from party_invites where code = upper(btrim(p_code)) for update;
  if not found or v_inv.expires_at < now() then
    raise exception 'invite_invalid';
  end if;
  if exists (select 1 from party_members where party_id = v_inv.party_id and user_id = v_uid) then
    return v_inv.party_id;  -- đã ở trong tổ đội: không làm gì thêm
  end if;
  if v_inv.uses >= v_inv.max_uses then
    raise exception 'invite_used_up';
  end if;
  if (select count(*) from party_members where user_id = v_uid) >= 3 then
    raise exception 'too_many_parties';
  end if;
  select max_members into v_max from parties where id = v_inv.party_id for update;
  select count(*) into v_count from party_members where party_id = v_inv.party_id;
  if v_count >= v_max then
    raise exception 'party_full';
  end if;

  insert into party_members (party_id, user_id, nickname, invited_by)
    values (v_inv.party_id, v_uid, btrim(p_nickname), v_inv.created_by);
  update party_invites set uses = uses + 1 where code = v_inv.code;
  insert into share_settings (user_id) values (v_uid) on conflict do nothing;
  insert into app_events (user_id, name) values (v_uid, 'party_joined');
  -- Mốc "có >= 1 bạn" của cả hai phía, dùng để đo mở lại app trong 24h
  perform public._mark_connected(v_uid);
  perform public._mark_connected(v_inv.created_by);
  insert into party_pings (party_id) values (v_inv.party_id);
  return v_inv.party_id;
end $$;

create or replace function public.leave_party(p_party uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := public._require_uid();
  v_new_owner uuid;
begin
  delete from party_members where party_id = p_party and user_id = v_uid;
  if not found then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  select user_id into v_new_owner from party_members
    where party_id = p_party order by joined_at limit 1;
  if v_new_owner is null then
    delete from parties where id = p_party;          -- tổ đội rỗng
    return;
  end if;
  if (select owner_id from parties where id = p_party) = v_uid then
    update parties set owner_id = v_new_owner where id = p_party;
    update party_members set role = 'owner' where party_id = p_party and user_id = v_new_owner;
  end if;
  insert into party_pings (party_id) values (p_party);
end $$;

create or replace function public.set_weekly_goal(p_party uuid, p_goal int)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public._require_uid();
begin
  update parties set weekly_goal = p_goal where id = p_party and owner_id = v_uid;
  if not found then
    raise exception 'only_owner' using errcode = '42501';
  end if;
  insert into party_pings (party_id) values (p_party);
end $$;

-- Bảng tiến độ của tổ đội. Chỉ thành viên gọi được.
-- Xếp hạng theo số ngày hoạt động trong tuần, hòa thì theo số quest đã xong.
-- Trường bạn bè tắt chia sẻ trả về NULL; tắt share_week hoặc show_rank thì không có hạng.
create or replace function public.get_party_board(p_party uuid)
returns table (
  user_id          uuid,
  nickname         text,
  is_me            boolean,
  class_id         text,
  level            int,
  today_done       int,
  week_active_days int,
  week_done        int,
  week_rank        int
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := public._require_uid();
begin
  if not exists (select 1 from party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  with daily as (
    select l.user_id, l.day,
           least(count(*), 10) as done
    from quest_progress_log l
    join party_members m on m.user_id = l.user_id and m.party_id = p_party
    where l.party_id = p_party
      and l.day >= public.lq_week_start()
    group by l.user_id, l.day
  ), agg as (
    select m.user_id,
           m.nickname,
           c.class_id,
           c.level,
           coalesce(sum(d.done) filter (where d.day = public.lq_today()), 0)::int as today_done,
           count(d.day)::int                                                    as week_active_days,
           coalesce(sum(d.done), 0)::int                                        as week_done
    from party_members m
    left join characters c on c.player_id = m.user_id
    left join daily d on d.user_id = m.user_id
    where m.party_id = p_party
    group by m.user_id, m.nickname, c.class_id, c.level
  ), vis as (
    select a.*,
           a.user_id = v_uid                                            as me,
           coalesce(s.share_today, true)                                as s_today,
           coalesce(s.share_week, true)                                 as s_week,
           coalesce(s.share_character, true)                            as s_char,
           coalesce(s.show_rank, true) and coalesce(s.share_week, true) as in_rank
    from agg a
    left join share_settings s on s.user_id = a.user_id
  ), ranked as (
    select v.*,
           case when v.in_rank then
             (rank() over (partition by v.in_rank
                           order by v.week_active_days desc, v.week_done desc))::int
           end as r
    from vis v
  )
  select x.user_id,
         x.nickname,
         x.me,
         case when x.me or x.s_char  then x.class_id end,
         case when x.me or x.s_char  then x.level end,
         case when x.me or x.s_today then x.today_done end,
         case when x.me or x.s_week  then x.week_active_days end,
         case when x.me or x.s_week  then x.week_done end,
         x.r
  from ranked x
  order by x.r nulls last, x.nickname;
end $$;

-- Thông tin chung của tổ đội + mục tiêu tuần (mỗi người góp tối đa 1/3 mục tiêu) + số người đã mời
create or replace function public.get_party_overview(p_party uuid)
returns table (
  name            text,
  goal_category   text,
  member_count    int,
  max_members     int,
  weekly_goal     int,
  team_week_done  int,
  my_invite_count int,
  is_owner        boolean
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := public._require_uid();
begin
  if not exists (select 1 from party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  select p.name,
         p.goal_category,
         (select count(*) from party_members m where m.party_id = p.id)::int,
         p.max_members,
         p.weekly_goal,
         -- chỉ cộng số của người cho phép chia sẻ tuần (và của chính mình), tối đa ceil(goal/3) mỗi người
         (select coalesce(sum(
           case
             when b.week_done is null then 0
             when p.weekly_goal is null then b.week_done
             else least(b.week_done, ceil(p.weekly_goal / 3.0)::int)
           end
         ), 0) from public.get_party_board(p.id) b)::int,
         (select count(*) from party_members m where m.party_id = p.id and m.invited_by = v_uid)::int,
         p.owner_id = v_uid
  from parties p
  where p.id = p_party;
end $$;

-- ---------- Quyền gọi hàm ------------------------------------------------

revoke execute on function
  public.is_party_member(uuid), public._require_uid(), public._mark_connected(uuid),
  public.trg_quest_completion_to_party(),
  public.create_party(text, text, text), public.create_invite(uuid),
  public.join_party(text, text), public.leave_party(uuid),
  public.set_weekly_goal(uuid, int),
  public.get_party_board(uuid), public.get_party_overview(uuid)
  from public, anon;

revoke execute on function
  public._mark_connected(uuid),
  public.trg_quest_completion_to_party()
  from authenticated;

grant execute on function
  public.is_party_member(uuid), public._require_uid(),
  public.create_party(text, text, text), public.create_invite(uuid),
  public.join_party(text, text), public.leave_party(uuid),
  public.set_weekly_goal(uuid, int),
  public.get_party_board(uuid), public.get_party_overview(uuid)
  to authenticated;

-- ---------- Realtime -------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.party_pings;
  end if;
end $$;