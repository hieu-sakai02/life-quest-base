# Third-Party Open Source & AI Disclosure (`THIRD_PARTY.md`)

Tài liệu khai báo mã nguồn mở và công cụ AI sử dụng cho Đề 03 · Tổ Đội (LifeQuest) — Đội 08 AI FUS, AI Spin-off Innovation Hackathon 2026 (Phụ lục PL4).

## 1. Base Repository

- **LifeQuest** (`hieu-sakai02/life-quest-base`, MIT License): Ứng dụng gốc (Expo SDK 58, React Native, Expo Router, Zustand, Supabase Auth + Postgres, Zod, i18n en/vi, theme dark fantasy).

- **Hosting bản demo web:** Vercel, link demo `https://lifequest-jade.vercel.app`; backend là project Supabase riêng của đội.

## 2. Added / Used Open-Source Libraries (Đề 03)

| Package | License | Purpose in Đề 03 (Tổ Đội) |
| --- | --- | --- |
| `react-native-qrcode-svg` | MIT | Render mã QR cho mã mời tổ đội 8 ký tự trên web & mobile |
| `react-native-svg` | MIT | Renderer SVG cho QR code |
| `expo-camera` | MIT | Quét mã QR vào tổ đội trực tiếp trên điện thoại |
| `expo-image-picker` | MIT | Chụp / chọn ảnh khoảnh khắc tùy chọn sau khi hoàn thành quest |
| `@expo/vector-icons` (Ionicons) | MIT | Biểu tượng vật phẩm mùa Giáng sinh, thử thách dịp, cổ vũ/nhắc nhẹ |
| `@supabase/supabase-js` | MIT | Gọi RPC `SECURITY DEFINER`, Realtime `party_pings`, Storage `party-moments` |
| `zod` | MIT | Parse toàn bộ dữ liệu biên & kiểm duyệt đầu ra tóm tắt tuần AI |
| `zustand` | MIT | State quản lý tổ đội (`usePartyStore`) |
| `@electric-sql/pglite` (test-only) | Apache-2.0 | Chạy kiểm thử tự động migration, trigger và RLS không cần Docker |

## 3. AI Tools Disclosure

- **Coding & Engineering Assistance:** Sử dụng trợ lý AI (Google Antigravity / Gemini) hỗ trợ viết và rà soát migration SQL, test RLS trên PGlite, mã nguồn TypeScript/React Native và tài liệu kỹ thuật. Toàn bộ mã nguồn được đội kiểm tra qua `npm run typecheck`, `npx tsx scripts/check-game-rules.ts`, `node supabase/tests/run-pglite.mjs` và kiểm thử chạy thực tế.
- **Deploy & kiểm tra (Claude Code, Anthropic):** Dùng Claude Code để triển khai bản web lên Vercel (`.vercelignore`, biến môi trường `EXPO_PUBLIC_SUPABASE_*` chỉ gồm anon key), chạy bộ kiểm tra trước khi push và tạo mã QR cho link demo.
- **Optional Runtime AI Feature (Weekly Recap):** Edge Function `supabase/functions/party-weekly-summary` (tùy chọn, không bắt buộc cho demo) chỉ gửi số liệu gộp đã ẩn danh (`Member 1`, `Member 2`... — không gửi tên thật, biệt danh, email hay tên quest). Mọi kết quả đều qua bộ lọc Zod (độ dài 20–260 ký tự, chặn link/email, đối chiếu mọi chữ số với đầu vào); nếu sai hoặc không cấu hình API key sẽ tự chuyển về bản mẫu cục bộ.
