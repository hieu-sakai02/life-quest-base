# Phân tích repo life-quest-base (03/12/2026)

Repo: https://github.com/hieu-sakai02/life-quest-base (nhánh `main`, 8 commit, 188 file, commit mới nhất `fb27c13` "Document fresh Supabase setup and ship schema migrations").
Bản clone: `D:\03_Development_Projects\AI_FUS_LifeQuest\life-quest-base`, nhánh làm việc `feat/de03-album-chung` (chưa có commit).

## 1. Repo đã có gì

| Mảng | Đã có |
| --- | --- |
| Tài khoản | Đăng nhập / đăng ký email (Supabase Auth), mỗi tài khoản 1 nhân vật |
| Nhân vật | 4 class (Warrior, Mage, Assassin, Ranger), 5 chỉ số, cấp, EXP, gold |
| Quest | Main story, Daily, Weekly, Side, quest tự tạo; 9 category; 6 độ khó; lặp theo ngày/tuần |
| Story campaign | 5 chương đánh theo lượt (Attack / Skill / Run) |
| Skill tree | Cây kỹ năng theo class, tối đa 5 skill chủ động |
| Shop & đồ | 12 món trang bị, 3 ô (weapon, armor, accessory) |
| Thành tựu | Mốc thưởng 1 lần, chuỗi ngày/tuần |
| Tiến độ | Tổng quan ngày/tuần, lịch hoạt động |
| Giao diện | 6 tab: Home, Quests, Story, Character, Rewards, Progress; mobile dùng tab bar, từ 768px dùng sidebar |
| i18n | en / vi (~1.390 dòng mỗi file), chọn theo ngôn ngữ máy, lưu trong bảng `settings` |
| Nền tảng | Web (Vercel), Android (EAS APK), iOS |

Chưa có: bất kỳ thứ gì giữa nhiều người chơi (bạn bè, nhóm, chia sẻ), RPC, Realtime, view, Edge Function, test tự động (chỉ có `npm run typecheck` và `npx tsx scripts/check-game-rules.ts`).

## 2. Kiến trúc

Luồng ghi: **Screen → command (`src/game/commands`) → domain service thuần (`src/domain/services`) → repository (`src/data/repositories`, gọi Supabase) → Zustand**. Screen chỉ đọc store.

- `completeQuest.ts` là điểm hoàn thành quest: tạo occurrence (nếu lặp), tính thưởng, ghi `players`, `characters`, `quests`, `quest_occurrences`, rồi **insert 1 dòng `quest_completions`**, xử lý thành tựu, cập nhật store.
- "Transaction" chỉ là chạy tuần tự (`src/data/db/client.ts`), không nguyên tử.
- Bootstrap sau đăng nhập nạp player, nhân vật, kho đồ, thành tựu, campaign vào store.
- Quy tắc của repo (`Agent.md`): mọi hành vi mới phải ghi vào `docs/PRODUCT_SPEC.md` và `docs/GAME_RULES.md` trong cùng thay đổi; không dùng `any`; parse dữ liệu bằng Zod; chữ hiển thị nằm trong `src/locales`.

## 3. Supabase

- 2 migration: schema đầu (14 bảng + RLS + seed 12 món đồ) và trigger tự xác nhận email.
- RLS: mỗi bảng chỉ cho đọc/ghi dòng có `player_id = auth.uid()`; `items` cho mọi người đã đăng nhập đọc.
- Client ghi thẳng vào bảng qua RLS (không qua RPC).
- `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES ... TO authenticated` ở cuối migration đầu.
- `src/data/supabase/client.ts` có sẵn URL + anon key của project demo dùng chung (`gnzpslrjtdqrktpdcwec`); để trống `.env` là app chạy vào project đó.

Bảng liên quan trực tiếp tới Đề 03:

| Bảng | Cột đáng chú ý |
| --- | --- |
| `quests` | `category` (health, fitness, learning, work, mindfulness, social, creative, exploration, home), `quest_type`, `due_on` (DATE, chỉ quest tự tạo có), `recurrence` |
| `quest_occurrences` | `period_key` dạng `day:YYYY-MM-DD` / `week:YYYY-MM-DD` (theo lịch máy) |
| `quest_completions` | Mỗi lần hoàn thành 1 dòng: `player_id`, `quest_id`, `completed_at`, `category`, `quest_type`, `period_key` |

## 4. Ảnh hưởng tới thiết kế Đề 03 / Album chung

| Thiết kế cũ (trước khi có repo) | Thực tế repo | Đổi thành |
| --- | --- | --- |
| App gọi `record_quest_completion` sau khi lưu save | Mọi lần hoàn thành đều insert `quest_completions` | **Trigger AFTER INSERT trên `quest_completions`** ghi mảnh/nhật ký phía server. App gần như không phải sửa `completeQuest` |
| "Đúng hạn" so với `dueAt` | Không có khái niệm trễ hạn; daily/weekly tính theo kỳ, `due_on` chỉ là ngày tùy chọn | Mỗi lần hoàn thành hợp lệ = 1 mảnh; xếp hạng theo số mảnh / số quest xong |
| Chủ đề tổ đội tự đặt | Quest đã có 9 `category` | Chủ đề tổ đội = 1 category (hoặc "tất cả"); chỉ quest cùng category mới ra mảnh |
| Giả định có bảng quest riêng | Đúng, có `quests` + `quest_completions` | Dùng trigger, bỏ hàng đợi gửi lại phía app |

Lưu ý thêm:

- **Gian lận:** client tự insert `quest_completions` nên có thể giả lần hoàn thành qua API. Đây là điểm yếu sẵn có của app gốc. Trigger của ta giữ giới hạn: 10 mảnh/ngày, mỗi quest 1 lần/kỳ, `completed_at` không lệch `now()` quá 10 phút.
- **Quyền mặc định:** Supabase tự cấp quyền cho bảng mới trong `public`, nên migration của ta phải `revoke all` trên bảng mới (bản hiện tại đã làm).
- **Tài liệu cũ:** `PRODUCT_SPEC.md` vẫn ghi "không có tài khoản, không có server, 5 tab"; `Agent.md` còn nhắc SQLite. Khi thêm tính năng, cập nhật luôn hai file này (quy tắc của repo).
- **Project Supabase:** đề yêu cầu bảng/policy "trên cùng project". Cần hỏi founder: được chạy migration lên project demo dùng chung, hay đội dùng project riêng (đổi `.env`).
- **Điều hướng:** đã có 6 tab, thêm tab thứ 7 trên mobile sẽ chật. Đề xuất: thẻ "Tổ đội" trên Home + mục riêng ở sidebar, màn hình nằm ở `app/party/`.
- **i18n:** thêm nhánh `party` vào `src/locales/en/index.ts` và `src/locales/vi/index.ts`.

## 5. Môi trường trên máy này

- Ổ D: là exFAT nên git báo "dubious ownership". Chạy một lần:
  `git config --global --add safe.directory D:/03_Development_Projects/AI_FUS_LifeQuest/life-quest-base`
- Chưa chạy `npm install` / `npm run typecheck` (quy ước không cài npm trên ổ D:).
