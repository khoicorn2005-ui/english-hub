# Project Spec — Personal English & TOEIC 4 Skills Hub

## Mục tiêu
Web cá nhân giúp người mất gốc học tiếng Anh bài bản từ Zero -> TOEIC 4 kỹ năng (450 Nghe - Đọc, 185 Nói - Viết) -> Giao tiếp & công việc thực tế.

## Kiến trúc kỹ thuật
- Stack có sẵn: React + Vite + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + Lucide React + React Router + Dexie (`dexie`) + Oxlint.
- Tách biệt dữ liệu: Toàn bộ bài học, từ vựng, câu hỏi lưu dạng file JSON tĩnh trong `src/data/` theo TypeScript interface chuẩn trong `src/types/`.
- Lưu tiến độ: Dùng IndexedDB qua `Dexie.js` (lưu bài đã học, trạng thái SRS SM-2, sổ tay lỗi sai, lịch sử ghi âm). Có trang Cài đặt cho phép Export / Import toàn bộ dữ liệu ra file `.json`.
- Âm thanh: Web Speech API đọc mọi từ/câu ví dụ (có nút chỉnh tốc độ 0.75x / 1.0x).

## Quy ước làm việc cho Agent
- Luôn tuân thủ đúng Phase được yêu cầu, KHÔNG tự ý code vượt Phase hay cài thêm thư viện ngoài `package.json` khi chưa được đồng ý.
- Luôn tách rõ dữ liệu học tập trong `src/data/`, kiểu dữ liệu trong `src/types/`, database trong `src/db/`.

## Lộ trình xây dựng theo Phase
- **Phase 1 (MVP — Ưu tiên làm trước):**
  1. Khung ứng dụng (Dashboard tiến độ, thanh điều hướng, chế độ Warm Paper / Soft Dark, Focus Mode) + Module 0: Bảng 44 âm IPA tương tác + Trang Cài đặt Export/Import JSON.
  2. Module 1: Khung học Ngữ pháp nền tảng (tô màu S-V-O, trục thời gian trực quan, bài tập điền từ & ghép câu, sổ tay lỗi sai). Khởi tạo trước 2 bài mẫu (Cấu trúc câu đơn + Thì Hiện tại đơn).
  3. Module 2: Học Từ vựng kèm SRS (thuật toán SM-2: Quên / Khó / Tốt / Dễ) có âm thanh TTS. Khởi tạo trước 1 chủ đề mẫu (20 từ cốt lõi).
- **Phase 2:** Hoàn thiện 12 thì + ngữ pháp cốt lõi, Đọc hiểu bấm tra từ lưu thẳng vào SRS, Nghe chép chính tả (Dictation) kèm audio `edge-tts`.
- **Phase 3:** Phòng luyện TOEIC 4 kỹ năng (Mock Test bấm giờ, MediaRecorder ghi âm Speaking tự nghe lại, tích hợp API key cá nhân chấm Writing).
