-- Đo chỉ số thành công Đề 03 (dùng cho PL3 và phần "cách đo" khi pitch).
-- Chạy trong Supabase → SQL Editor của project thật. Chỉ đọc, không sửa dữ liệu.
-- Bỏ mọi tài khoản @example.com (4 tài khoản demo và tài khoản QA) để chỉ còn người thử thật.
--
-- Nguồn dữ liệu: bảng public.app_events (migration 20261203000000_de03_party.sql).
--   party_connected: ghi 1 lần khi người dùng có người bạn đầu tiên trong tổ đội.
--   app_open: ghi mỗi lần mở màn Trang chủ (kể cả quay lại trong cùng phiên).
-- Giả định: vì app_open ghi cả khi quay lại Trang chủ trong cùng phiên, "mở lại"
-- chỉ tính những lần mở cách mốc ít nhất 1 giờ và trong vòng 24 giờ.

-- 1. Chỉ số chính: % người mở lại app trong 24h sau khi có >= 1 bạn (mục tiêu >= 50%).
with connected as (
  select e.user_id, min(e.created_at) as connected_at
  from public.app_events e
  join auth.users u on u.id = e.user_id
  where e.name = 'party_connected'
    and u.email not like '%@example.com'
  group by e.user_id
), reopened as (
  select c.user_id
  from connected c
  where exists (
    select 1 from public.app_events o
    where o.user_id = c.user_id
      and o.name = 'app_open'
      and o.created_at >= c.connected_at + interval '1 hour'
      and o.created_at <  c.connected_at + interval '24 hours'
  )
)
select
  (select count(*) from connected) as so_nguoi_co_ban,
  (select count(*) from reopened)  as mo_lai_trong_24h,
  round(100.0 * (select count(*) from reopened)
        / nullif((select count(*) from connected), 0), 1) as ty_le_phan_tram;

-- 2. Đối chứng: người chưa có bạn, mốc là lần mở app đầu tiên.
with solo_first_open as (
  select e.user_id, min(e.created_at) as first_open_at
  from public.app_events e
  join auth.users u on u.id = e.user_id
  where e.name = 'app_open'
    and u.email not like '%@example.com'
    and not exists (
      select 1 from public.app_events c
      where c.user_id = e.user_id and c.name = 'party_connected'
    )
  group by e.user_id
), solo_reopened as (
  select s.user_id
  from solo_first_open s
  where exists (
    select 1 from public.app_events o
    where o.user_id = s.user_id
      and o.name = 'app_open'
      and o.created_at >= s.first_open_at + interval '1 hour'
      and o.created_at <  s.first_open_at + interval '24 hours'
  )
)
select
  (select count(*) from solo_first_open) as so_nguoi_chua_co_ban,
  (select count(*) from solo_reopened)   as mo_lai_trong_24h,
  round(100.0 * (select count(*) from solo_reopened)
        / nullif((select count(*) from solo_first_open), 0), 1) as ty_le_phan_tram;

-- 3. Tổng quan tổ đội (bỏ tổ đội do tài khoản @example.com làm chủ).
with real_parties as (
  select p.id
  from public.parties p
  join auth.users u on u.id = p.owner_id
  where u.email not like '%@example.com'
), sizes as (
  select pm.party_id, count(*) as members
  from public.party_members pm
  join real_parties rp on rp.id = pm.party_id
  group by pm.party_id
)
select
  (select count(*) from real_parties)                    as so_to_doi,
  (select count(*) from sizes where members >= 2)        as to_doi_tu_2_nguoi,
  (select round(avg(members), 1) from sizes where members >= 2) as tb_thanh_vien,
  (select count(*) from public.quest_progress_log q
     join real_parties rp on rp.id = q.party_id
    where q.day >= date_trunc('week', current_date)::date) as quest_tinh_cho_to_doi_tuan_nay;
