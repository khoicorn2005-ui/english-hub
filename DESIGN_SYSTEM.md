# Design System — Calm EdTech (Chống mỏi mắt & Tập trung)

## Triết lý giao diện
- Tối giản như Notion, thân thiện như Duolingo nhưng KHÔNG dùng hoạt ảnh lòe loẹt, không nhấp nháy gây xao nhãng.
- Luôn giữ khoảng trắng thoáng; mỗi màn hình chỉ phục vụ 1 mục tiêu học tập rõ ràng.

## Bảng màu (Bắt buộc hỗ trợ nút chuyển Warm Paper / Soft Dark)
- **Warm Paper (Mặc định ban ngày):**
  - Nền trang: `#FAF8F5` | Nền thẻ (Card): `#FFFFFF` | Viền mảnh: `#E7E5E4`
  - Chữ chính: `#1F2937` | Chữ phụ: `#57534E`
  - Màu nhấn (Primary - Xanh cổ vịt dịu): `#0F766E` (hover `#115E59`)
- **Soft Dark (Ban đêm):**
  - Nền trang: `#111827` | Nền thẻ: `#1F2937` | Viền: `#374151`
  - Chữ chính: `#E5E7EB` | Chữ phụ: `#9CA3AF`
  - Màu nhấn: `#2DD4BF`
- **Phản hồi bài tập (Nhẹ nhàng, không gây áp lực):**
  - Đúng: chữ `#15803D`, nền `#DCFCE7`
  - Sai: chữ `#C2410C`, nền `#FFEDD5` (không dùng đỏ gắt, không rung lắc mạnh)

## Typography (Nhúng Google Fonts trong index.html)
- Giao diện & giải thích tiếng Việt: `Be Vietnam Pro`
- Phiên âm IPA & công thức ngữ pháp: `Noto Sans` hoặc `JetBrains Mono`
- Cỡ chữ nội dung bài học tối thiểu `16px–18px`, `line-height: 1.65–1.75`.
- Cột nội dung đọc giới hạn ở `max-w-2xl` (khoảng 680px) để mắt không phải đảo ngang quá xa.

## Focus Mode (Bắt buộc)
- Khi vào màn hình học bài hoặc làm bài tập: tự động ẩn sidebar điều hướng, chỉ hiển thị thanh tiến độ mảnh ở trên cùng, nút thoát ở góc trái và nút đổi Warm Paper / Soft Dark ở góc phải.
