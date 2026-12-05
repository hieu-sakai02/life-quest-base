# Đề 03 · Tổ Đội (AI FUS, Team 08)

Tài liệu và mã nguồn cho Đề 03: tăng tương tác giữa người chơi cùng mục tiêu trong LifeQuest.

## Tài liệu

| File | Nội dung |
| --- | --- |
| `AI_FUS_De03_Y_tuong_To_doi.html` | Ý tưởng Tổ Đội (bản hiện hành): mã mời, bảng tiến độ, xếp hạng tuần, thử thách tuần và theo dịp, bộ sưu tập mùa, chuỗi ngày, ảnh khoảnh khắc, kinh doanh, truyền thông, chỉ số |
| `AI_FUS_De03_Ke_hoach_To_doi.html` | Kế hoạch thực hiện: mốc, phạm vi, phân công, lịch, kịch bản demo, rủi ro |
| `KE_HOACH_CODE.md` | Kế hoạch code từng bước: cài đặt máy, thứ tự file cần viết, điều kiện xong của mỗi bước |
| `PHAN_TICH_REPO_LifeQuest.md` | Phân tích repo: kiến trúc, schema, điểm gắn tính năng |
| `AI_FUS_De03_Bao_cao_de_bai.docx` | Báo cáo đề bài và tiêu chí chấm |
| `AI_FUS_De03_Giai_phap_ky_thuat.docx` | Giải pháp kỹ thuật: migration, RLS, test |
| `archive/` | Các phương án cũ (Mùa Đồng Hành, Album chung), giữ để tham khảo |

## Mã nguồn

- `supabase/migrations/20261203000000_de03_party.sql`: tổ đội, thành viên, mã mời, công tắc chia sẻ, nhật ký tiến độ qua trigger trên `quest_completions`, xếp hạng tuần theo số ngày hoạt động, thử thách tuần (trần 1/3 mục tiêu); RLS trên mọi bảng, RPC `SECURITY DEFINER`, thu hồi quyền mặc định.
- `supabase/migrations/20261204000000_de03_party_plus.sql`: mở rộng Điểm cộng + Bước 6 — thử thách theo dịp (`occasion_challenges`), huy hiệu tuần xác thực phía máy chủ (`party_weekly_badges`), 12 vật phẩm mùa Giáng sinh (`seasonal_items`, `user_seasonal_items` chỉ trigger ghi), chuỗi ngày + lượt khôi phục (1–3/mùa) + bạn bảo lãnh chuỗi (`party_streaks`), ảnh khoảnh khắc + Storage bucket `party-moments` có RLS cách ly theo tổ đội (`party_moments`), Cổ vũ & Nhắc nhẹ (`party_reactions`), Realtime ping khi đổi cài đặt chia sẻ.
- `supabase/functions/party-weekly-summary/index.ts`: Edge Function tùy chọn tổng kết tuần từ số liệu ẩn danh, kiểm duyệt độ dài/link/số liệu và có fallback bản mẫu.
- `supabase/tests/de03_party_rls_test.sql`: 15 nhóm test RLS + Trigger + Storage isolation (chặn người ngoài, chặn giả vật phẩm/huy hiệu, chặn đọc ảnh Storage ngoài tổ đội...).
- `supabase/tests/run-pglite.mjs`: chạy test trên PGlite, không cần Docker.
- `scripts/smoke-party-supabase.mjs`: chạy luồng MVP trên Supabase thật và tạo 4 tài khoản demo; cần `LQ_DEMO_PASSWORD` trong `.env`.
- `docs/de03/do_chi_so.sql`: câu SQL chỉ đọc để đo chỉ số thành công (% mở lại app trong 24h sau khi có bạn, đối chứng người chưa có bạn, tổng quan tổ đội); chạy trong SQL Editor, đã bỏ mọi tài khoản @example.com (demo và QA).

```bash
npm i -D @electric-sql/pglite
node supabase/tests/run-pglite.mjs
```

`supabase/tests/00_supabase_shim.sql` chỉ giả lập `auth` và `storage` cho Postgres thường. **Không chạy file này trên project Supabase thật.**

## Trạng thái hoàn thiện

- **MVP (Bước 1–4):** Hoàn tất toàn bộ backend, lớp dữ liệu (Zod + Zustand + commands + Realtime), giao diện (`PartyScreen`, `CreatePartyScreen`, `JoinPartyScreen`, `InviteSheet`, `PartyCard` trên Home, mục Tổ đội trên Sidebar), i18n en/vi, `PRODUCT_SPEC.md` và `GAME_RULES.md`.
- **Điểm cộng (Bước 5):** Hoàn tất Công tắc chia sẻ (`PrivacySheet` gồm hôm nay, tuần, nhân vật, chuỗi, hạng, nhắc nhẹ), đếm số người đã mời, Thử thách theo dịp (`Mùa thi`, `Khai giảng`, `Năm mới`) + huy hiệu tuần/dịp hiện trên Party & Progress, Bộ sưu tập mùa Giáng sinh 12 vật phẩm (`CollectionScreen`) + chuỗi ngày & khôi phục chuỗi, Ảnh khoảnh khắc (`expo-image-picker` + nén ảnh + Storage RLS, chụp ngay trong `RewardNotice` hoặc bảng Tổ đội).
- **Mở rộng (Bước 6):** Hoàn tất Cổ vũ (3 biểu tượng) & Nhắc nhẹ (1 lần/ngày, tắt được), Bạn bảo lãnh chuỗi, Xác nhận rời tổ đội & chuyển chủ, Tổng kết tuần ẩn danh có guardrail Zod + fallback bản mẫu, và `THIRD_PARTY.md`.
