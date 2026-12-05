-- =====================================================================
-- LifeQuest · Đề 03 · Tổ đội Plus (Điểm cộng + Bước 6)
--   - Công tắc chia sẻ mở rộng (share_streak, allow_nudges) + Realtime ping
--   - Thử thách theo dịp (occasion_challenges) + huy hiệu tuần server-side
--   - Bộ sưu tập mùa (12 vật phẩm Giáng sinh) + vật phẩm Đồng lòng / Tuần
--   - Chuỗi ngày + lượt khôi phục (1..3/mùa) + bạn bảo lãnh chuỗi
--   - Ảnh khoảnh khắc (party_moments + Storage bucket & RLS theo tổ đội)
--   - Cổ vũ (3 biểu tượng) & Nhắc nhẹ (1 lần/ngày, tắt được)
--
-- Bảo mật:
--   - Client KHÔNG có quyền INSERT/UPDATE/DELETE trực tiếp lên bảng phần thưởng,
--     bộ sưu tập, chuỗi, huy hiệu, ảnh, tương tác.
--   - Vật phẩm mùa & huy hiệu tuần CHỈ do trigger phía máy chủ ghi.
-- =====================================================================

-- ---------- 1. Mở rộng share_settings & app_events -------------------

alter table public.share_settings
  add column if not exists share_streak boolean not null default true,
  add column if not exists allow_nudges boolean not null default true;

create or replace function public.trg_share_settings_ping()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.party_pings (party_id)
  select m.party_id
  from public.party_members m
  where m.user_id = new.user_id;
  return new;
end $$;

drop trigger if exists share_settings_ping_trigger on public.share_settings;
create trigger share_settings_ping_trigger
  after insert or update on public.share_settings
  for each row
  execute function public.trg_share_settings_ping();

do $$
declare v_con text;
begin
  select c.conname into v_con
  from pg_constraint c
  where c.conrelid = 'public.app_events'::regclass
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%party_connected%';
  if v_con is not null then
    execute format('alter table public.app_events drop constraint %I', v_con);
  end if;
end $$;

alter table public.app_events
  add constraint app_events_name_check check (name in (
    'app_open', 'party_created', 'party_joined', 'party_connected',
    'board_viewed', 'invite_created', 'cheer_sent', 'nudge_sent',
    'moment_uploaded', 'streak_recovered', 'streak_vouched', 'weekly_badge_earned'
  ));

-- ---------- 2. Thử thách theo dịp & Huy hiệu tuần --------------------

create table if not exists public.occasion_challenges (
  id               text primary key,
  title_key        text not null,
  description_key  text not null,
  badge_key        text not null,
  suggested_months int[] not null check (array_length(suggested_months, 1) >= 1),
  default_category text check (
    default_category is null or default_category in (
      'health', 'fitness', 'learning', 'work',
      'mindfulness', 'social', 'creative', 'exploration', 'home'
    )
  ),
  target_quests    int not null check (target_quests between 1 and 500),
  min_active_days  int not null default 3 check (min_active_days between 1 and 7),
  icon             text not null,
  accent_color     text not null,
  active           boolean not null default true
);

insert into public.occasion_challenges (
  id, title_key, description_key, badge_key, suggested_months,
  default_category, target_quests, min_active_days, icon, accent_color
) values
  ('exam_season',    'party.occasions.exam_season.title',    'party.occasions.exam_season.desc',    'exam_season',    array[12, 1, 5, 6], 'learning', 20, 4, 'school',   '#E8D5A3'),
  ('back_to_school', 'party.occasions.back_to_school.title', 'party.occasions.back_to_school.desc', 'back_to_school', array[8, 9],        'learning', 15, 3, 'book',     '#7F9A76'),
  ('new_year',       'party.occasions.new_year.title',       'party.occasions.new_year.desc',       'new_year',       array[1, 2],        null,       21, 5, 'sparkles', '#C4A46A')
on conflict (id) do nothing;

alter table public.parties
  add column if not exists occasion_id text references public.occasion_challenges(id) on delete set null;

create table if not exists public.party_weekly_badges (
  party_id    uuid not null references public.parties(id) on delete cascade,
  week_start  date not null,
  badge_key   text not null,
  occasion_id text references public.occasion_challenges(id) on delete set null,
  goal_target int not null check (goal_target between 1 and 500),
  earned_at   timestamptz not null default now(),
  primary key (party_id, week_start)
);
create index if not exists party_weekly_badges_party_idx
  on public.party_weekly_badges (party_id, week_start desc);

-- ---------- 3. Bộ sưu tập mùa & Chuỗi ngày ---------------------------

create table if not exists public.seasonal_items (
  id           text primary key,
  season_key   text not null,
  sort_order   int not null,
  title_key    text not null,
  drop_source  text not null check (drop_source in ('daily', 'unity', 'weekly')),
  item_kind    text not null check (item_kind in ('frame', 'badge', 'theme')),
  icon         text not null,
  accent_color text not null
);
create index if not exists seasonal_items_season_idx
  on public.seasonal_items (season_key, drop_source, sort_order);

-- 12 vật phẩm Giáng sinh (mùa 2026-12): 8 ngày, 2 Đồng lòng, 2 thử thách tuần
insert into public.seasonal_items (
  id, season_key, sort_order, title_key, drop_source, item_kind, icon, accent_color
) values
  ('xmas_snowflake',    '2026-12',  1, 'party.collection.items.xmas_snowflake',    'daily',  'badge', 'snow',          '#9BD3E8'),
  ('xmas_cocoa',        '2026-12',  2, 'party.collection.items.xmas_cocoa',        'daily',  'badge', 'cafe',          '#D99B66'),
  ('xmas_bell',         '2026-12',  3, 'party.collection.items.xmas_bell',         'daily',  'frame', 'notifications', '#E8D5A3'),
  ('xmas_candle',       '2026-12',  4, 'party.collection.items.xmas_candle',       'daily',  'badge', 'flame',         '#E69C5C'),
  ('xmas_star',         '2026-12',  5, 'party.collection.items.xmas_star',         'daily',  'frame', 'star',          '#F3D27A'),
  ('xmas_ribbon',       '2026-12',  6, 'party.collection.items.xmas_ribbon',       'daily',  'badge', 'ribbon',        '#C95D5D'),
  ('xmas_gift',         '2026-12',  7, 'party.collection.items.xmas_gift',         'daily',  'badge', 'gift',          '#7F9A76'),
  ('xmas_carol',        '2026-12',  8, 'party.collection.items.xmas_carol',        'daily',  'theme', 'musical-notes', '#C4A46A'),
  ('xmas_unity_hearth', '2026-12',  9, 'party.collection.items.xmas_unity_hearth', 'unity',  'theme', 'bonfire',       '#E8A35A'),
  ('xmas_unity_aurora', '2026-12', 10, 'party.collection.items.xmas_unity_aurora', 'unity',  'frame', 'sparkles',      '#84C7B8'),
  ('xmas_weekly_crown', '2026-12', 11, 'party.collection.items.xmas_weekly_crown', 'weekly', 'frame', 'trophy',        '#E8D5A3'),
  ('xmas_weekly_comet', '2026-12', 12, 'party.collection.items.xmas_weekly_comet', 'weekly', 'theme', 'planet',        '#B39DDB')
on conflict (id) do nothing;

create table if not exists public.user_seasonal_items (
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    text not null references public.seasonal_items(id) on delete cascade,
  party_id   uuid references public.parties(id) on delete set null,
  earned_day date not null,
  earned_at  timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index if not exists user_seasonal_items_user_day_idx
  on public.user_seasonal_items (user_id, earned_day);

create table if not exists public.party_streaks (
  party_id           uuid not null references public.parties(id) on delete cascade,
  user_id            uuid not null references auth.users(id) on delete cascade,
  current_streak     int not null default 0 check (current_streak >= 0),
  best_streak        int not null default 0 check (best_streak >= 0),
  last_active_day    date,
  season_key         text not null,
  recoveries_left    int not null default 1 check (recoveries_left between 0 and 3),
  milestones_awarded int not null default 0 check (milestones_awarded >= 0),
  vouched_season     text,
  updated_at         timestamptz not null default now(),
  primary key (party_id, user_id)
);

-- ---------- 4. Ảnh khoảnh khắc & Cổ vũ / Nhắc nhẹ --------------------

create table if not exists public.party_moments (
  id           uuid primary key default gen_random_uuid(),
  party_id     uuid not null references public.parties(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  day          date not null,
  storage_path text not null check (char_length(btrim(storage_path)) between 5 and 300),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  unique (party_id, user_id, day)
);
create index if not exists party_moments_party_day_idx
  on public.party_moments (party_id, day);

create table if not exists public.party_reactions (
  id           bigint generated always as identity primary key,
  party_id     uuid not null references public.parties(id) on delete cascade,
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_user_id   uuid not null references auth.users(id) on delete cascade,
  kind         text not null check (kind in ('cheer', 'nudge', 'vouch')),
  emoji_code   text check (
    (kind = 'cheer' and emoji_code in ('clap', 'fire', 'star'))
    or (kind in ('nudge', 'vouch') and emoji_code is null)
  ),
  day          date not null,
  created_at   timestamptz not null default now(),
  check (from_user_id <> to_user_id)
);
create index if not exists party_reactions_party_day_idx
  on public.party_reactions (party_id, day, to_user_id);
create unique index if not exists party_reactions_nudge_daily_uidx
  on public.party_reactions (party_id, from_user_id, to_user_id, day)
  where kind = 'nudge';

-- ---------- 5. Hàm tiện ích mùa & kiểm đường dẫn ảnh -----------------

create or replace function public.lq_active_season_key(p_day date default public.lq_today())
returns text language sql stable set search_path = public as $$
  select coalesce(
    (select s.season_key from public.seasonal_items s
     where s.season_key = to_char(p_day, 'YYYY-MM')
     limit 1),
    (select s.season_key from public.seasonal_items s
     order by s.season_key desc
     limit 1),
    to_char(p_day, 'YYYY-MM')
  )
$$;

create or replace function public.is_valid_party_moment_object(
  p_name          text,
  p_require_owner boolean default false
) returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_parts text[];
  v_uid   uuid := auth.uid();
begin
  if v_uid is null or p_name is null or position('..' in p_name) > 0 then
    return false;
  end if;
  v_parts := string_to_array(p_name, '/');
  if array_length(v_parts, 1) < 3 then
    return false;
  end if;
  if v_parts[1] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  if not public.is_party_member(v_parts[1]::uuid) then
    return false;
  end if;
  if p_require_owner and v_parts[2] <> v_uid::text then
    return false;
  end if;
  return true;
end $$;

-- ---------- 6. RLS cho toàn bộ bảng mới & Storage --------------------

alter table public.occasion_challenges enable row level security;
alter table public.party_weekly_badges enable row level security;
alter table public.seasonal_items      enable row level security;
alter table public.user_seasonal_items enable row level security;
alter table public.party_streaks       enable row level security;
alter table public.party_moments       enable row level security;
alter table public.party_reactions     enable row level security;

revoke all on public.occasion_challenges, public.party_weekly_badges,
              public.seasonal_items, public.user_seasonal_items,
              public.party_streaks, public.party_moments, public.party_reactions
  from anon, authenticated;

grant select on public.occasion_challenges, public.party_weekly_badges,
                public.seasonal_items, public.user_seasonal_items,
                public.party_streaks, public.party_moments, public.party_reactions
  to authenticated;

drop policy if exists occasion_challenges_select on public.occasion_challenges;
create policy occasion_challenges_select on public.occasion_challenges
  for select to authenticated using (active = true);

drop policy if exists party_weekly_badges_select on public.party_weekly_badges;
create policy party_weekly_badges_select on public.party_weekly_badges
  for select to authenticated using (public.is_party_member(party_id));

drop policy if exists seasonal_items_select on public.seasonal_items;
create policy seasonal_items_select on public.seasonal_items
  for select to authenticated using (true);

-- Vật phẩm đã nhận: chỉ chủ sở hữu đọc; client KHÔNG có quyền insert/update/delete
drop policy if exists user_seasonal_items_select_own on public.user_seasonal_items;
create policy user_seasonal_items_select_own on public.user_seasonal_items
  for select to authenticated using (user_id = auth.uid());

-- Chuỗi cá nhân: bạn bè chỉ đọc qua get_party_board (có công tắc share_streak)
drop policy if exists party_streaks_select_own on public.party_streaks;
create policy party_streaks_select_own on public.party_streaks
  for select to authenticated using (user_id = auth.uid());

-- Ảnh khoảnh khắc: chỉ thành viên trong tổ đội đọc và còn hạn 7 ngày
drop policy if exists party_moments_select_member on public.party_moments;
create policy party_moments_select_member on public.party_moments
  for select to authenticated
  using (public.is_party_member(party_id) and expires_at > now());

-- Tương tác nhẹ: thành viên tổ đội xem cổ vũ hoặc tương tác liên quan đến mình
drop policy if exists party_reactions_select_member on public.party_reactions;
create policy party_reactions_select_member on public.party_reactions
  for select to authenticated
  using (
    public.is_party_member(party_id)
    and (from_user_id = auth.uid() or to_user_id = auth.uid() or kind = 'cheer')
  );

-- Storage bucket 'party-moments' & policy cách ly theo thư mục <party_id>/<user_id>/...
do $$
begin
  if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'party-moments',
      'party-moments',
      false,
      2097152,
      array['image/jpeg', 'image/png', 'image/webp']
    )
    on conflict (id) do update set
      public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

    execute 'drop policy if exists party_moments_member_select on storage.objects';
    execute $p$
      create policy party_moments_member_select on storage.objects
        for select to authenticated
        using (bucket_id = 'party-moments' and public.is_valid_party_moment_object(name, false))
    $p$;

    execute 'drop policy if exists party_moments_owner_insert on storage.objects';
    execute $p$
      create policy party_moments_owner_insert on storage.objects
        for insert to authenticated
        with check (bucket_id = 'party-moments' and public.is_valid_party_moment_object(name, true))
    $p$;

    execute 'drop policy if exists party_moments_owner_update on storage.objects';
    execute $p$
      create policy party_moments_owner_update on storage.objects
        for update to authenticated
        using (bucket_id = 'party-moments' and public.is_valid_party_moment_object(name, true))
        with check (bucket_id = 'party-moments' and public.is_valid_party_moment_object(name, true))
    $p$;

    execute 'drop policy if exists party_moments_owner_delete on storage.objects';
    execute $p$
      create policy party_moments_owner_delete on storage.objects
        for delete to authenticated
        using (bucket_id = 'party-moments' and public.is_valid_party_moment_object(name, true))
    $p$;
  end if;
end $$;

-- ---------- 7. Hàm nội bộ trao vật phẩm & cập nhật chuỗi -------------

create or replace function public._award_seasonal_item(
  p_user        uuid,
  p_party       uuid,
  p_day         date,
  p_drop_source text
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_season  text := public.lq_active_season_key(p_day);
  v_item_id text;
begin
  -- Daily và unity tối đa 1 vật phẩm mỗi loại trong ngày cho mỗi người
  if p_drop_source in ('daily', 'unity') then
    if exists (
      select 1
      from public.user_seasonal_items u
      join public.seasonal_items s on s.id = u.item_id
      where u.user_id = p_user
        and u.earned_day = p_day
        and s.drop_source = p_drop_source
    ) then
      return null;
    end if;
  end if;

  select s.id into v_item_id
  from public.seasonal_items s
  where s.season_key = v_season
    and s.drop_source = p_drop_source
    and not exists (
      select 1 from public.user_seasonal_items u
      where u.user_id = p_user and u.item_id = s.id
    )
  order by s.sort_order asc
  limit 1;

  if v_item_id is null then
    return null;
  end if;

  insert into public.user_seasonal_items (user_id, item_id, party_id, earned_day)
  values (p_user, v_item_id, p_party, p_day)
  on conflict do nothing;

  return v_item_id;
end $$;

create or replace function public._update_party_streak(
  p_party uuid,
  p_user  uuid,
  p_day   date
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_season     text := public.lq_active_season_key(p_day);
  v_row        public.party_streaks%rowtype;
  v_streak     int;
  v_best       int;
  v_recoveries int;
  v_milestones int;
begin
  select * into v_row
  from public.party_streaks
  where party_id = p_party and user_id = p_user
  for update;

  if not found then
    insert into public.party_streaks (
      party_id, user_id, current_streak, best_streak, last_active_day,
      season_key, recoveries_left, milestones_awarded, updated_at
    ) values (
      p_party, p_user, 1, 1, p_day,
      v_season, 1, 0, now()
    );
    return;
  end if;

  if v_row.season_key <> v_season then
    v_recoveries := 1;
    v_milestones := 0;
  else
    v_recoveries := v_row.recoveries_left;
    v_milestones := v_row.milestones_awarded;
  end if;

  if v_row.last_active_day = p_day then
    -- Đã tính hôm nay rồi: chỉ đồng bộ mùa nếu cần
    if v_row.season_key <> v_season then
      update public.party_streaks
      set season_key = v_season,
          recoveries_left = v_recoveries,
          milestones_awarded = v_milestones,
          updated_at = now()
      where party_id = p_party and user_id = p_user;
    end if;
    return;
  end if;

  if v_row.last_active_day = p_day - 1 then
    v_streak := v_row.current_streak + 1;
  else
    v_streak := 1;
  end if;

  v_best := greatest(v_row.best_streak, v_streak);

  -- Cứ mỗi mốc chuỗi 7 ngày cộng thêm 1 lượt khôi phục (tối đa 3 lượt/mùa)
  if v_streak > 0 and mod(v_streak, 7) = 0 and v_milestones < 2 then
    v_recoveries := least(v_recoveries + 1, 3);
    v_milestones := v_milestones + 1;
  end if;

  update public.party_streaks
  set current_streak = v_streak,
      best_streak = v_best,
      last_active_day = p_day,
      season_key = v_season,
      recoveries_left = v_recoveries,
      milestones_awarded = v_milestones,
      updated_at = now()
  where party_id = p_party and user_id = p_user;
end $$;

-- ---------- 8. Nâng cấp Trigger trên quest_completions ---------------

create or replace function public.trg_quest_completion_to_party()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_day          date;
  v_week_start   date;
  v_period_key   text;
  v_party        record;
  v_member       record;
  v_day_count    int;
  v_rows         int;
  v_member_count int;
  v_active_today int;
  v_team_week    int;
  v_badge_key    text;
  v_badge_rows   int;
begin
  -- Chặn ghi lùi/ghi trước: lệch đồng hồ máy chủ > 10 phút thì bỏ qua, không chặn lưu quest gốc
  if new.completed_at is null
     or abs(extract(epoch from (now() - new.completed_at))) > 600 then
    return new;
  end if;

  v_day := (new.completed_at at time zone 'Asia/Ho_Chi_Minh')::date;
  v_week_start := date_trunc('week', new.completed_at at time zone 'Asia/Ho_Chi_Minh')::date;
  v_period_key := coalesce(nullif(btrim(new.period_key), ''), 'once');

  for v_party in
    select p.id, p.weekly_goal, p.occasion_id
    from public.party_members m
    join public.parties p on p.id = m.party_id
    where m.user_id = new.player_id
      and (p.goal_category is null or p.goal_category = new.category)
  loop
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
      -- 1) Cập nhật chuỗi ngày & lượt khôi phục
      perform public._update_party_streak(v_party.id, new.player_id, v_day);

      -- 2) Trao vật phẩm mùa hàng ngày (tối đa 1 vật phẩm/ngày)
      perform public._award_seasonal_item(new.player_id, v_party.id, v_day, 'daily');

      -- 3) Kiểm tra Đồng lòng: cả tổ đội (>= 2 người) cùng có mặt hôm nay
      select count(*) into v_member_count
      from public.party_members where party_id = v_party.id;

      if v_member_count >= 2 then
        select count(distinct l.user_id) into v_active_today
        from public.quest_progress_log l
        join public.party_members pm
          on pm.party_id = l.party_id and pm.user_id = l.user_id
        where l.party_id = v_party.id
          and l.day = v_day;

        if v_active_today = v_member_count then
          for v_member in
            select pm.user_id from public.party_members pm where pm.party_id = v_party.id
          loop
            perform public._award_seasonal_item(v_member.user_id, v_party.id, v_day, 'unity');
          end loop;
        end if;
      end if;

      -- 4) Kiểm tra Thử thách tuần / Dịp -> trao huy hiệu server-side + vật phẩm tuần
      if v_party.weekly_goal is not null then
        with daily as (
          select l.user_id, l.day, least(count(*), 10) as done
          from public.quest_progress_log l
          join public.party_members pm
            on pm.party_id = l.party_id and pm.user_id = l.user_id
          where l.party_id = v_party.id
            and l.day >= v_week_start
          group by l.user_id, l.day
        ), per_member as (
          select pm.user_id, coalesce(sum(d.done), 0)::int as week_done
          from public.party_members pm
          left join daily d on d.user_id = pm.user_id
          where pm.party_id = v_party.id
          group by pm.user_id
        )
        select coalesce(sum(least(week_done, ceil(v_party.weekly_goal / 3.0)::int)), 0)::int
          into v_team_week
        from per_member;

        if v_team_week >= v_party.weekly_goal then
          select coalesce(o.badge_key, 'weekly_champion') into v_badge_key
          from (select 1) dummy
          left join public.occasion_challenges o on o.id = v_party.occasion_id;

          insert into public.party_weekly_badges (
            party_id, week_start, badge_key, occasion_id, goal_target
          ) values (
            v_party.id, v_week_start, v_badge_key, v_party.occasion_id, v_party.weekly_goal
          ) on conflict do nothing;

          get diagnostics v_badge_rows = row_count;
          if v_badge_rows > 0 then
            insert into public.app_events (user_id, name)
            values (new.player_id, 'weekly_badge_earned');

            for v_member in
              select pm.user_id from public.party_members pm where pm.party_id = v_party.id
            loop
              perform public._award_seasonal_item(v_member.user_id, v_party.id, v_day, 'weekly');
            end loop;
          end if;
        end if;
      end if;

      insert into public.party_pings (party_id) values (v_party.id);
    end if;
  end loop;

  return new;
end $$;

-- ---------- 9. RPC nâng cấp (create_party, set_weekly_goal, board, overview) ---

drop function if exists public.create_party(text, text, text);
create or replace function public.create_party(
  p_name          text,
  p_nickname      text,
  p_goal_category text default null,
  p_weekly_goal   int  default null,
  p_occasion_id   text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := public._require_uid();
  v_id       uuid;
  v_goal     text := nullif(btrim(p_goal_category), '');
  v_occasion text := nullif(btrim(p_occasion_id), '');
  v_target   int  := p_weekly_goal;
  v_occ_row  public.occasion_challenges%rowtype;
begin
  if (select count(*) from public.party_members where user_id = v_uid) >= 3 then
    raise exception 'too_many_parties';
  end if;

  if v_occasion is not null then
    select * into v_occ_row
    from public.occasion_challenges
    where id = v_occasion and active = true;
    if not found then
      raise exception 'occasion_invalid';
    end if;
    if v_target is null then
      v_target := v_occ_row.target_quests;
    end if;
  end if;

  insert into public.parties (name, owner_id, goal_category, weekly_goal, occasion_id)
    values (btrim(p_name), v_uid, v_goal, v_target, v_occasion)
    returning id into v_id;
  insert into public.party_members (party_id, user_id, nickname, role)
    values (v_id, v_uid, btrim(p_nickname), 'owner');
  insert into public.share_settings (user_id) values (v_uid) on conflict do nothing;
  insert into public.app_events (user_id, name) values (v_uid, 'party_created');
  return v_id;
end $$;

drop function if exists public.set_weekly_goal(uuid, int);
create or replace function public.set_weekly_goal(
  p_party       uuid,
  p_goal        int,
  p_occasion_id text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := public._require_uid();
  v_occasion text := nullif(btrim(p_occasion_id), '');
begin
  if v_occasion is not null and not exists (
    select 1 from public.occasion_challenges where id = v_occasion and active = true
  ) then
    raise exception 'occasion_invalid';
  end if;

  update public.parties
  set weekly_goal = p_goal,
      occasion_id = v_occasion
  where id = p_party and owner_id = v_uid;

  if not found then
    raise exception 'only_owner' using errcode = '42501';
  end if;
  insert into public.party_pings (party_id) values (p_party);
end $$;

-- Bảng tiến độ nâng cấp: thêm streak, khôi phục/bảo lãnh, ảnh khoảnh khắc, cổ vũ/nhắc nhẹ
drop function if exists public.get_party_overview(uuid);
drop function if exists public.get_party_board(uuid);

create or replace function public.get_party_board(p_party uuid)
returns table (
  user_id             uuid,
  nickname            text,
  is_me               boolean,
  class_id            text,
  level               int,
  today_done          int,
  week_active_days    int,
  week_done           int,
  week_rank           int,
  streak_days         int,
  can_recover_streak  boolean,
  can_be_vouched      boolean,
  today_moment_path   text,
  today_cheer_count   int,
  allow_nudges        boolean,
  nudged_by_me_today  boolean
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid    uuid := public._require_uid();
  v_today  date := public.lq_today();
  v_season text := public.lq_active_season_key(v_today);
begin
  if not exists (select 1 from public.party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  with daily as (
    select l.user_id, l.day,
           least(count(*), 10) as done
    from public.quest_progress_log l
    join public.party_members m on m.user_id = l.user_id and m.party_id = p_party
    where l.party_id = p_party
      and l.day >= public.lq_week_start()
    group by l.user_id, l.day
  ), agg as (
    select m.user_id,
           m.nickname,
           c.class_id,
           c.level,
           coalesce(sum(d.done) filter (where d.day = v_today), 0)::int as today_done,
           count(d.day)::int                                            as week_active_days,
           coalesce(sum(d.done), 0)::int                                as week_done
    from public.party_members m
    left join public.characters c on c.player_id = m.user_id
    left join daily d on d.user_id = m.user_id
    where m.party_id = p_party
    group by m.user_id, m.nickname, c.class_id, c.level
  ), streaks as (
    select st.user_id,
           case
             when st.last_active_day >= v_today - 1 then st.current_streak
             else 0
           end as active_streak,
           case
             when st.season_key = v_season then st.recoveries_left
             else 1
           end as eff_recoveries,
           (st.current_streak > 0 and st.last_active_day = v_today - 2) as missed_yesterday,
           (st.vouched_season is not distinct from v_season) as already_vouched
    from public.party_streaks st
    where st.party_id = p_party
  ), moments as (
    select pm.user_id, pm.storage_path
    from public.party_moments pm
    where pm.party_id = p_party
      and pm.day = v_today
      and pm.expires_at > now()
  ), cheers as (
    select r.to_user_id as user_id, count(*)::int as cnt
    from public.party_reactions r
    where r.party_id = p_party
      and r.day = v_today
      and r.kind = 'cheer'
    group by r.to_user_id
  ), my_nudges as (
    select r.to_user_id as user_id
    from public.party_reactions r
    where r.party_id = p_party
      and r.day = v_today
      and r.kind = 'nudge'
      and r.from_user_id = v_uid
  ), vis as (
    select a.*,
           a.user_id = v_uid                                            as me,
           coalesce(s.share_today, true)                                as s_today,
           coalesce(s.share_week, true)                                 as s_week,
           coalesce(s.share_character, true)                            as s_char,
           coalesce(s.share_streak, true)                               as s_streak,
           coalesce(s.allow_nudges, true)                               as s_nudges,
           coalesce(s.show_rank, true) and coalesce(s.share_week, true) as in_rank,
           coalesce(st.active_streak, 0)                                as active_streak,
           coalesce(st.missed_yesterday and st.eff_recoveries > 0, false) as can_rec,
           coalesce(st.missed_yesterday and st.eff_recoveries = 0 and not st.already_vouched, false) as can_vouch,
           mo.storage_path                                              as moment_path,
           coalesce(ch.cnt, 0)                                          as cheer_cnt,
           (mn.user_id is not null)                                     as nudged_me
    from agg a
    left join public.share_settings s on s.user_id = a.user_id
    left join streaks st on st.user_id = a.user_id
    left join moments mo on mo.user_id = a.user_id
    left join cheers ch on ch.user_id = a.user_id
    left join my_nudges mn on mn.user_id = a.user_id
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
         case when x.me or x.s_char   then x.class_id end,
         case when x.me or x.s_char   then x.level end,
         case when x.me or x.s_today  then x.today_done end,
         case when x.me or x.s_week   then x.week_active_days end,
         case when x.me or x.s_week   then x.week_done end,
         x.r,
         case when x.me or x.s_streak then x.active_streak end,
         case when x.me then x.can_rec else false end,
         case when (not x.me) and x.s_streak then x.can_vouch else false end,
         case when x.me or x.s_today  then x.moment_path end,
         x.cheer_cnt,
         x.s_nudges,
         x.nudged_me
  from ranked x
  order by x.r nulls last, x.nickname;
end $$;

create or replace function public.get_party_overview(p_party uuid)
returns table (
  name             text,
  goal_category    text,
  occasion_id      text,
  member_count     int,
  max_members      int,
  weekly_goal      int,
  team_week_done   int,
  my_invite_count  int,
  is_owner         boolean,
  weekly_badge_key text,
  unity_today      boolean
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid   uuid := public._require_uid();
  v_today date := public.lq_today();
  v_week  date := public.lq_week_start();
begin
  if not exists (select 1 from public.party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  return query
  with stats as (
    select
      (select count(*) from public.party_members m where m.party_id = p_party)::int as m_count,
      (select count(distinct l.user_id)
       from public.quest_progress_log l
       join public.party_members pm on pm.party_id = l.party_id and pm.user_id = l.user_id
       where l.party_id = p_party and l.day = v_today)::int as active_today
  )
  select p.name,
         p.goal_category,
         p.occasion_id,
         st.m_count,
         p.max_members,
         p.weekly_goal,
         (select coalesce(sum(
           case
             when b.week_done is null then 0
             when p.weekly_goal is null then b.week_done
             else least(b.week_done, ceil(p.weekly_goal / 3.0)::int)
           end
         ), 0) from public.get_party_board(p.id) b)::int,
         (select count(*) from public.party_members m where m.party_id = p.id and m.invited_by = v_uid)::int,
         p.owner_id = v_uid,
         (select wb.badge_key from public.party_weekly_badges wb
          where wb.party_id = p.id and wb.week_start = v_week),
         (st.m_count >= 2 and st.active_today = st.m_count)
  from public.parties p
  cross join stats st
  where p.id = p_party;
end $$;

-- ---------- 10. RPC Bộ sưu tập, Chuỗi, Khôi phục, Bảo lãnh -----------

create or replace function public.get_my_seasonal_collection(p_season_key text default null)
returns table (
  item_id      text,
  season_key   text,
  sort_order   int,
  title_key    text,
  drop_source  text,
  item_kind    text,
  icon         text,
  accent_color text,
  earned_day   date,
  earned_at    timestamptz
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid    uuid := public._require_uid();
  v_season text := coalesce(nullif(btrim(p_season_key), ''), public.lq_active_season_key());
begin
  return query
  select s.id,
         s.season_key,
         s.sort_order,
         s.title_key,
         s.drop_source,
         s.item_kind,
         s.icon,
         s.accent_color,
         u.earned_day,
         u.earned_at
  from public.seasonal_items s
  left join public.user_seasonal_items u
    on u.item_id = s.id and u.user_id = v_uid
  where s.season_key = v_season
  order by s.sort_order asc;
end $$;

create or replace function public.get_my_streak_status(p_party uuid)
returns table (
  party_id              uuid,
  current_streak        int,
  best_streak           int,
  last_active_day       date,
  season_key            text,
  recoveries_left       int,
  max_recoveries        int,
  next_recovery_in_days int,
  can_recover           boolean,
  vouched_this_season   boolean
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid    uuid := public._require_uid();
  v_today  date := public.lq_today();
  v_season text := public.lq_active_season_key(v_today);
  v_row    public.party_streaks%rowtype;
  v_cur    int := 0;
  v_best   int := 0;
  v_rec    int := 1;
  v_can    boolean := false;
  v_vouch  boolean := false;
begin
  if not exists (select 1 from public.party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  select * into v_row
  from public.party_streaks st
  where st.party_id = p_party and st.user_id = v_uid;

  if found then
    v_best := v_row.best_streak;
    v_rec := case when v_row.season_key = v_season then v_row.recoveries_left else 1 end;
    v_vouch := (v_row.vouched_season is not distinct from v_season);
    if v_row.last_active_day >= v_today - 1 then
      v_cur := v_row.current_streak;
    else
      v_cur := 0;
      v_can := (v_row.current_streak > 0 and v_row.last_active_day = v_today - 2 and v_rec > 0);
    end if;
  end if;

  return query
  select p_party,
         v_cur,
         v_best,
         v_row.last_active_day,
         v_season,
         v_rec,
         3,
         case when v_cur = 0 then 7 else 7 - mod(v_cur, 7) end,
         v_can,
         v_vouch;
end $$;

create or replace function public.recover_my_streak(p_party uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := public._require_uid();
  v_today  date := public.lq_today();
  v_season text := public.lq_active_season_key(v_today);
  v_row    public.party_streaks%rowtype;
  v_rec    int;
begin
  if not exists (select 1 from public.party_members where party_id = p_party and user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  select * into v_row
  from public.party_streaks
  where party_id = p_party and user_id = v_uid
  for update;

  if not found or v_row.current_streak <= 0 or v_row.last_active_day <> v_today - 2 then
    raise exception 'recovery_unavailable';
  end if;

  v_rec := case when v_row.season_key = v_season then v_row.recoveries_left else 1 end;
  if v_rec <= 0 then
    raise exception 'recovery_unavailable';
  end if;

  update public.party_streaks
  set last_active_day = v_today - 1,
      season_key = v_season,
      recoveries_left = v_rec - 1,
      milestones_awarded = case when season_key = v_season then milestones_awarded else 0 end,
      updated_at = now()
  where party_id = p_party and user_id = v_uid;

  insert into public.app_events (user_id, name) values (v_uid, 'streak_recovered');
  insert into public.party_pings (party_id) values (p_party);
  return v_row.current_streak;
end $$;

create or replace function public.vouch_teammate_streak(p_party uuid, p_target uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_uid      uuid := public._require_uid();
  v_today    date := public.lq_today();
  v_season   text := public.lq_active_season_key(v_today);
  v_row      public.party_streaks%rowtype;
  v_rec      int;
  v_my_today int;
begin
  if v_uid = p_target then
    raise exception 'cannot_self_interact';
  end if;
  if not exists (select 1 from public.party_members where party_id = p_party and user_id = v_uid)
     or not exists (select 1 from public.party_members where party_id = p_party and user_id = p_target) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  -- Người bảo lãnh cần làm thêm 1 quest hôm nay (ít nhất 2 quest hôm nay)
  select count(*) into v_my_today
  from public.quest_progress_log
  where party_id = p_party and user_id = v_uid and day = v_today;

  if v_my_today < 2 then
    raise exception 'vouch_unavailable';
  end if;

  select * into v_row
  from public.party_streaks
  where party_id = p_party and user_id = p_target
  for update;

  if not found or v_row.current_streak <= 0 or v_row.last_active_day <> v_today - 2 then
    raise exception 'vouch_unavailable';
  end if;

  v_rec := case when v_row.season_key = v_season then v_row.recoveries_left else 1 end;
  if v_rec > 0 or v_row.vouched_season is not distinct from v_season then
    raise exception 'vouch_unavailable';
  end if;

  update public.party_streaks
  set last_active_day = v_today - 1,
      season_key = v_season,
      recoveries_left = 0,
      vouched_season = v_season,
      updated_at = now()
  where party_id = p_party and user_id = p_target;

  insert into public.party_reactions (party_id, from_user_id, to_user_id, kind, emoji_code, day)
  values (p_party, v_uid, p_target, 'vouch', null, v_today);

  insert into public.app_events (user_id, name) values (v_uid, 'streak_vouched');
  insert into public.party_pings (party_id) values (p_party);
  return v_row.current_streak;
end $$;

-- ---------- 11. RPC Ảnh khoảnh khắc, Cổ vũ, Nhắc nhẹ, Huy hiệu -------

create or replace function public.record_party_moment(
  p_party        uuid,
  p_storage_path text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_today date := public.lq_today();
  v_path  text := btrim(p_storage_path);
  v_id    uuid;
begin
  if not exists (select 1 from public.party_members where party_id = p_party and user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  if position('..' in v_path) > 0
     or left(v_path, char_length(p_party::text || '/' || v_uid::text || '/'))
        <> (p_party::text || '/' || v_uid::text || '/') then
    raise exception 'invalid_moment_path';
  end if;

  insert into public.party_moments (party_id, user_id, day, storage_path, created_at, expires_at)
  values (p_party, v_uid, v_today, v_path, now(), now() + interval '7 days')
  on conflict (party_id, user_id, day) do update
    set storage_path = excluded.storage_path,
        created_at = now(),
        expires_at = now() + interval '7 days'
  returning id into v_id;

  insert into public.app_events (user_id, name) values (v_uid, 'moment_uploaded');
  insert into public.party_pings (party_id) values (p_party);
  return v_id;
end $$;

create or replace function public.delete_party_moment(
  p_party uuid,
  p_day   date default public.lq_today()
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public._require_uid();
begin
  if not exists (select 1 from public.party_members where party_id = p_party and user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  delete from public.party_moments
  where party_id = p_party and user_id = v_uid and day = p_day;

  insert into public.party_pings (party_id) values (p_party);
end $$;

create or replace function public.send_party_cheer(
  p_party   uuid,
  p_to_user uuid,
  p_emoji   text
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_today date := public.lq_today();
  v_count int;
begin
  if v_uid = p_to_user then
    raise exception 'cannot_self_interact';
  end if;
  if p_emoji not in ('clap', 'fire', 'star') then
    raise exception 'invalid_emoji';
  end if;
  if not exists (select 1 from public.party_members where party_id = p_party and user_id = v_uid)
     or not exists (select 1 from public.party_members where party_id = p_party and user_id = p_to_user) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  select count(*) into v_count
  from public.party_reactions
  where party_id = p_party
    and from_user_id = v_uid
    and to_user_id = p_to_user
    and kind = 'cheer'
    and day = v_today;

  if v_count >= 3 then
    raise exception 'cheer_limit_reached';
  end if;

  insert into public.party_reactions (party_id, from_user_id, to_user_id, kind, emoji_code, day)
  values (p_party, v_uid, p_to_user, 'cheer', p_emoji, v_today);

  insert into public.app_events (user_id, name) values (v_uid, 'cheer_sent');
  insert into public.party_pings (party_id) values (p_party);
end $$;

create or replace function public.send_party_nudge(
  p_party   uuid,
  p_to_user uuid
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := public._require_uid();
  v_today date := public.lq_today();
  v_allow boolean;
begin
  if v_uid = p_to_user then
    raise exception 'cannot_self_interact';
  end if;
  if not exists (select 1 from public.party_members where party_id = p_party and user_id = v_uid)
     or not exists (select 1 from public.party_members where party_id = p_party and user_id = p_to_user) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  select coalesce(s.allow_nudges, true) into v_allow
  from (select 1) dummy
  left join public.share_settings s on s.user_id = p_to_user;

  if not v_allow then
    raise exception 'nudges_disabled';
  end if;

  if exists (
    select 1 from public.quest_progress_log
    where party_id = p_party and user_id = p_to_user and day = v_today
  ) then
    raise exception 'already_checked_in';
  end if;

  begin
    insert into public.party_reactions (party_id, from_user_id, to_user_id, kind, emoji_code, day)
    values (p_party, v_uid, p_to_user, 'nudge', null, v_today);
  exception when unique_violation then
    raise exception 'nudge_limit_reached';
  end;

  insert into public.app_events (user_id, name) values (v_uid, 'nudge_sent');
  insert into public.party_pings (party_id) values (p_party);
end $$;

create or replace function public.get_party_signals(p_party uuid)
returns table (
  id            bigint,
  kind          text,
  emoji_code    text,
  from_nickname text,
  to_nickname   text,
  is_for_me     boolean,
  created_at    timestamptz
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid   uuid := public._require_uid();
  v_today date := public.lq_today();
begin
  if not exists (select 1 from public.party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  return query
  select r.id,
         r.kind,
         r.emoji_code,
         fm.nickname,
         tm.nickname,
         (r.to_user_id = v_uid),
         r.created_at
  from public.party_reactions r
  join public.party_members fm on fm.party_id = r.party_id and fm.user_id = r.from_user_id
  join public.party_members tm on tm.party_id = r.party_id and tm.user_id = r.to_user_id
  where r.party_id = p_party
    and r.day = v_today
    and (r.to_user_id = v_uid or r.from_user_id = v_uid or r.kind = 'cheer')
  order by r.created_at desc
  limit 12;
end $$;

create or replace function public.get_party_badges(p_party uuid default null)
returns table (
  party_id    uuid,
  party_name  text,
  week_start  date,
  badge_key   text,
  occasion_id text,
  goal_target int,
  earned_at   timestamptz
) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := public._require_uid();
begin
  if p_party is not null
     and not exists (select 1 from public.party_members m where m.party_id = p_party and m.user_id = v_uid) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  return query
  select b.party_id,
         p.name,
         b.week_start,
         b.badge_key,
         b.occasion_id,
         b.goal_target,
         b.earned_at
  from public.party_weekly_badges b
  join public.parties p on p.id = b.party_id
  join public.party_members m on m.party_id = b.party_id and m.user_id = v_uid
  where (p_party is null or b.party_id = p_party)
  order by b.week_start desc, b.earned_at desc
  limit 24;
end $$;

-- ---------- 12. Phân quyền hàm ---------------------------------------

revoke execute on function
  public.trg_share_settings_ping(),
  public.trg_quest_completion_to_party(),
  public._award_seasonal_item(uuid, uuid, date, text),
  public._update_party_streak(uuid, uuid, date),
  public.lq_active_season_key(date),
  public.is_valid_party_moment_object(text, boolean),
  public.create_party(text, text, text, int, text),
  public.set_weekly_goal(uuid, int, text),
  public.get_party_board(uuid),
  public.get_party_overview(uuid),
  public.get_my_seasonal_collection(text),
  public.get_my_streak_status(uuid),
  public.recover_my_streak(uuid),
  public.vouch_teammate_streak(uuid, uuid),
  public.record_party_moment(uuid, text),
  public.delete_party_moment(uuid, date),
  public.send_party_cheer(uuid, uuid, text),
  public.send_party_nudge(uuid, uuid),
  public.get_party_signals(uuid),
  public.get_party_badges(uuid)
  from public, anon;

revoke execute on function
  public.trg_share_settings_ping(),
  public.trg_quest_completion_to_party(),
  public._award_seasonal_item(uuid, uuid, date, text),
  public._update_party_streak(uuid, uuid, date)
  from authenticated;

grant execute on function
  public.lq_active_season_key(date),
  public.is_valid_party_moment_object(text, boolean),
  public.create_party(text, text, text, int, text),
  public.set_weekly_goal(uuid, int, text),
  public.get_party_board(uuid),
  public.get_party_overview(uuid),
  public.get_my_seasonal_collection(text),
  public.get_my_streak_status(uuid),
  public.recover_my_streak(uuid),
  public.vouch_teammate_streak(uuid, uuid),
  public.record_party_moment(uuid, text),
  public.delete_party_moment(uuid, date),
  public.send_party_cheer(uuid, uuid, text),
  public.send_party_nudge(uuid, uuid),
  public.get_party_signals(uuid),
  public.get_party_badges(uuid)
  to authenticated;
