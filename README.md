# Memo — Ứng dụng flashcard ôn tập

Ứng dụng học tập cá nhân bằng flashcard, quiz ngắn và báo cáo những câu cần ôn lại. Dữ liệu được lưu trên trình duyệt bằng IndexedDB.

## Chạy ứng dụng

```bash
npm install
npm run dev
```

Lệnh trên chạy giao diện Vite và backend API cùng lúc. Giao diện mặc định ở `http://localhost:5173`, backend ở `http://localhost:3001`.

## Cấu hình Gemini

1. Tạo API key trong [Google AI Studio](https://aistudio.google.com/apikey).
2. Sao chép `.env.example` thành `.env` và đặt `GEMINI_API_KEY` trong file đó.
3. Khởi động lại ứng dụng bằng `npm run dev`.

Không nhập API key vào giao diện hoặc commit file `.env`. Backend giữ key ở máy chủ, giới hạn yêu cầu AI ở 30 lần mỗi IP trong 15 phút và trả lỗi rõ ràng nếu chưa cấu hình. Các yêu cầu Gemini dùng chế độ `store: false`; ứng dụng không lưu lịch sử trò chuyện vào IndexedDB. Việc gọi Gemini vẫn tuân theo điều khoản và hạn mức của Google.

Tạo production build bằng `npm run build`, sau đó chạy `npm start` để backend phục vụ ứng dụng trong `dist/`. `npm run preview` chỉ xem trước giao diện Vite, không thay thế backend API.

## Chức năng

- Tạo, chỉnh sửa và xóa bộ thẻ; thêm, sửa và xóa từng thẻ.
- Lật thẻ để ôn tập, làm quiz nhiều lựa chọn và xem giải thích.
- Lưu kết quả quiz, xem lịch sử và luyện tập lại các thẻ trả lời sai.
- Có sẵn bộ thẻ tiếng Anh mẫu khi mở ứng dụng lần đầu.
- Hỏi trợ lý Gemini theo ngữ cảnh bộ thẻ, hoặc tạo từ vựng theo chủ đề/ngôn ngữ/trình độ; chỉnh sửa bản nháp trước khi lưu.
- AI đề xuất câu hỏi, đáp án và lời giải từ nội dung bài học bất kỳ; cho phép kiểm tra, chỉnh sửa và xóa thẻ trước khi lưu vào bộ thẻ.

Chạy kiểm thử backend bằng `npm test`.

## Lưu trữ

Dữ liệu học tập nằm trong IndexedDB của trình duyệt hiện tại. Xóa dữ liệu trang web hoặc đổi trình duyệt/thiết bị có thể làm mất dữ liệu.
