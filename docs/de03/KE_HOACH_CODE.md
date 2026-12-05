# Kế hoạch code Tổ Đội (tự làm)

Bản 04/12/2026. Đọc kèm `AI_FUS_De03_Y_tuong_To_doi.html` (làm gì) và `AI_FUS_De03_Ke_hoach_To_doi.html` (mốc, demo). File này chỉ nói **code gì, theo thứ tự nào, xong khi nào**.

Mốc cứng: **nộp PDF trước 12:00 thứ Bảy 05/12** (cần ảnh chụp từ app chạy thật), demo hoàn chỉnh tối 05/12, thi Chủ nhật 06/12.

## 0. Máy và repo

| Mục | Trạng thái |
| --- | --- |
| Thư mục | `D:\03_Development_Projects\AI_FUS_LifeQuest\life-quest-base` (SSD KINGSTON, exFAT) |
| Nhánh | `feat/de03-to-doi`, theo dõi `origin/feat/de03-to-doi` |
| Remote | `origin` = fork `DuongNAD/life-quest-base` (push vào đây); `upstream` = repo gốc `hieu-sakai02/life-quest-base` |
| PR | `hieu-sakai02/life-quest-base#1`: push lên `origin` là PR tự cập nhật |
| Git | Đã thêm `safe.directory` cho thư mục này (exFAT không lưu chủ sở hữu) |
| Node / npm | v22.23.2 / 10.9.8 |
| Thư viện | Đã cài trên SSD bằng `npm ci` (546 gói, 04/12/2026); `npm run typecheck` và `check-game-rules` đều qua trước khi bắt đầu code |

### 0.1 Thư viện

Ổ D: là exFAT cluster 512 KB nên `node_modules` tốn nhiều dung lượng hơn bình thường; chủ dự án chọn chấp nhận để làm thẳng trên SSD. Khi thêm thư viện, luôn dùng `npx expo install <gói>` (đúng phiên bản Expo SDK 58) thay vì `npm install` trần. Cài lại từ đầu: `npm ci`.

Kiểm tra nhanh:

```powershell
npm run typecheck
npx tsx scripts/check-game-rules.ts
npm run web
```

### 0.2 Supabase

- Để trống `.env` là app chạy vào **project demo dùng chung**. Chưa được founder cho phép thì **không** chạy migration lên project đó.
- Dùng project riêng: tạo project trên supabase.com, chép `.env.example` thành `.env`, điền URL và anon key. Chạy lần lượt trong SQL Editor: 2 migration gốc trong `supabase/migrations/`, rồi migration Đề 03. **Không bao giờ** chạy `supabase/tests/00_supabase_shim.sql` lên Supabase thật, không đưa service_role key vào app.
- Test SQL không cần Supabase: `npm i --no-save @electric-sql/pglite` rồi `node supabase/tests/run-pglite.mjs`.

## 1. Thứ tự làm

Mỗi bước xong thì commit và push ngay (`git push`), commit nhỏ, mô tả rõ. Không qua mục "Xong khi" thì chưa sang bước sau.

### Bước 1. Backend: sửa migration theo repo (khoảng 2–3 giờ)

Migration chưa chạy ở đâu nên sửa thẳng `supabase/migrations/20261203000000_de03_party.sql`.

1. **Tiến độ lấy từ trigger, không qua app.** Bỏ RPC `record_quest_completion`, thay bằng trigger `AFTER INSERT` trên `public.quest_completions` (bảng của repo gốc, mỗi lần xong quest có 1 dòng kèm `category`, `period_key`). Trigger ghi `quest_progress_log` cho mọi tổ đội người đó đang ở, giữ các giới hạn chống gian lận: mỗi quest 1 lần/kỳ, tối đa 10 lần/ngày, `completed_at` không lệch `now()` quá 10 phút.
2. **Mục tiêu theo category:** thêm cột `goal_category` vào `parties` (một trong 9 category của `quests`, hoặc `null` = tất cả). Trigger chỉ ghi khi category khớp.
3. **Xếp hạng theo số ngày hoạt động:** `get_party_board` sắp theo số ngày có mặt trong tuần, hòa thì theo số quest.
4. Thử thách tuần: mỗi người góp tối đa 1/3 mục tiêu.
5. Sửa test `supabase/tests/de03_party_rls_test.sql` cho khớp. `run-pglite.mjs` phải nạp migration gốc `20261130104207_lifequest_initial_schema.sql` trước migration Đề 03 (trigger cần bảng `quest_completions`); nếu migration gốc dùng thứ PGlite chưa có, bổ sung vào shim.

**Xong khi:** `node supabase/tests/run-pglite.mjs` in `ALL TESTS PASSED`, có test mới cho trigger (xong quest đúng category thì bảng của bạn bè đổi; sai category thì không; quá 10 lần/ngày thì không tính).

### Bước 2. Lớp dữ liệu (khoảng 2 giờ)

Theo đúng luật trong `Agent.md`: screen không gọi Supabase; mọi thay đổi đi qua command; parse bằng Zod; không dùng `any`.

| File | Nội dung |
| --- | --- |
| `src/domain/types.ts` | Thêm `Party`, `PartyMember`, `PartyBoardRow`, `PartyOverview`, `ShareSettings`, `PartyInvite` |
| `src/domain/schemas.ts` | Schema Zod tương ứng, hàm `parse...` |
| `src/domain/rules.ts` | Hằng số: tối đa 5 thành viên, 3 tổ đội/người, mã hết hạn 7 ngày, 10 lượt dùng, 10 lần/ngày. Cập nhật bảng trong `docs/GAME_RULES.md` cho khớp |
| `src/data/repositories/partyRepository.ts` | Gọi `supabase.rpc(...)`: `create_party`, `create_invite`, `join_party`, `leave_party`, `set_weekly_goal`, `get_party_board`, `get_party_overview`; đọc/ghi `share_settings`. Mẫu: `progressRepository.ts` |
| `src/stores/partyStore.ts` | Zustand: danh sách tổ đội, tổ đội đang xem, bảng, tổng quan |
| `src/game/commands/party.ts` | `createParty`, `joinPartyByCode`, `createInvite`, `leaveParty`, `setWeeklyGoal`, `updateShareSettings`, `refreshParty`. Mẫu: `completeQuest.ts` |
| `src/features/party/usePartyRealtime.ts` | Nghe kênh Realtime `party_pings` của tổ đội đang mở; có tín hiệu thì gọi `refreshParty` |

**Xong khi:** `npm run typecheck` sạch; gọi thử các command từ một màn hình tạm (hoặc console) với 2 tài khoản thì số liệu đúng.

### Bước 3. Màn hình MVP (khoảng 3–4 giờ)

Cài thư viện (dùng `npx expo install` để đúng phiên bản SDK 58):

```powershell
npx expo install react-native-qrcode-svg react-native-svg expo-camera
```

| File | Nội dung |
| --- | --- |
| `app/party/index.tsx`, `create.tsx`, `join.tsx` | Route mỏng, chỉ gọi component trong `src/features/party` |
| `src/features/party/PartyScreen.tsx` | Bảng tiến độ: mỗi thành viên 1 dòng (biệt danh, class, cấp, hôm nay, tuần, chuỗi), thanh thử thách tuần, xếp hạng tuần |
| `src/features/party/CreatePartyScreen.tsx` | Tên, chọn category mục tiêu |
| `src/features/party/JoinPartyScreen.tsx` | Nhập mã 8 ký tự hoặc quét QR, đặt biệt danh |
| `src/features/party/InviteSheet.tsx` | Mã + QR + nút chia sẻ của hệ điều hành |
| `src/features/party/MemberRow.tsx`, `ChallengeBar.tsx`, `WeeklyRanking.tsx` | Component dùng lại `src/components/ui` (`Panel`, `ProgressBar`, `Metric`, `Badge`) |
| `src/features/home/PartyCard.tsx` + sửa `HomeScreen.tsx` | Thẻ "Tổ đội" trên Home |
| `src/components/navigation/Sidebar.tsx` | Thêm mục Tổ đội. **Không** thêm tab thứ 7 trên mobile |
| `src/locales/en/index.ts`, `src/locales/vi/index.ts` | Nhánh `party`; không viết cứng chữ trong màn hình |

**Xong khi:** chạy trọn bước 1–4 và 6 của kịch bản demo trên web + điện thoại: A tạo tổ đội, B quét QR vào, A xong quest thì máy B đổi số ngay, xếp hạng đổi, tài khoản C ngoài nhóm không đọc được gì. **Chụp ảnh màn hình cho hồ sơ ngay sau bước này.**

### Bước 4. Tài liệu theo luật repo (30 phút)

Cập nhật `docs/PRODUCT_SPEC.md` và `docs/GAME_RULES.md` trong cùng commit với luật mới; `npx tsx scripts/check-game-rules.ts` qua.

### Bước 5. Điểm cộng (làm theo thứ tự, hết giờ thì dừng)

1. **Công tắc chia sẻ** (bảng đã có): màn `src/features/party/ShareSettingsScreen.tsx`.
2. **Đếm số người đã mời** (đã có trong `get_party_overview`): hiện trên `InviteSheet`.
3. **Thử thách theo dịp:** bảng `occasion_challenges` (Mùa thi, Khai giảng, Năm mới) nạp sẵn trong migration; khi tạo/sửa thử thách thì gợi ý theo tháng; huy hiệu riêng.
4. **Bộ sưu tập mùa + chuỗi ngày:** bảng danh mục vật phẩm mùa (10–15 vật phẩm Giáng sinh, icon `@expo/vector-icons`), bảng vật phẩm đã nhận, bảng chuỗi và lượt khôi phục. **Chỉ trigger phía máy chủ được ghi**, client không có quyền insert; có test RLS. Màn `CollectionScreen.tsx` dạng lưới, ô chưa mở để mờ.
5. **Chụp ảnh khoảnh khắc:** `npx expo install expo-image-picker`; bucket Storage theo thư mục tổ đội, policy chỉ thành viên đọc, chủ ảnh ghi/xóa; nén ảnh trước khi tải; lỗi tải ảnh không chặn việc hoàn thành quest.

### Bước 6. Nếu còn thời gian

Cổ vũ / Nhắc nhẹ (bảng `party_pings` đã có), rời tổ đội và chuyển chủ (RPC `leave_party` đã có), tổng kết tuần bằng AI.

## 2. Checklist trước mỗi lần push

- `npm run typecheck` sạch, `npx tsx scripts/check-game-rules.ts` qua, `node supabase/tests/run-pglite.mjs` qua.
- Không commit `.env`, không có key nào ngoài anon key, không có service_role.
- Chữ hiển thị nằm trong `src/locales`, không có `any`.

## 3. Ước lượng tổng

| Phần | Số file | Thời gian |
| --- | --- | --- |
| Bước 1–4 (MVP) | khoảng 18–20 | 8–10 giờ |
| Bước 5 (điểm cộng) | thêm 15–20 | 1,5–2 ngày |
| Bước 6 | thêm 5–8 | nửa ngày |

Hết giờ trước 12:00 thứ Bảy thì nộp với MVP + những điểm cộng đã chạy được; phần chưa làm ghi là "lộ trình" trong slide, không giả ảnh.
