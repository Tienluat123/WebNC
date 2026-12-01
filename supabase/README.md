# Supabase — migrations

- `config.toml`: cấu hình local tạo bằng CLI 2.115.0; project ID `ai-travel-planner`,
  Auth redirect về `http://127.0.0.1:5173`. App hiện vẫn dùng data reader mock.
- Tạo SQL bằng `supabase migration new <ten_thay_doi>` ở gốc repo;
  file nằm trong `supabase/migrations/`. Commit SQL cùng thay đổi backend liên quan.
- Khi kiểm tra DB local: cần Docker, chạy `supabase start`, rồi
  `supabase migration up --local` để áp dụng SQL đã viết.
- Seed đang tắt vì chưa có schema/seed; bật lại khi thêm seed phù hợp.
- Cấu hình Auth của project cloud làm trong task DB/Auth. Thay đổi cloud phải đi
  qua migrations đã review; bước setup này chưa tạo bảng hay đổi DB cloud.

[Quy trình migrations](https://supabase.com/docs/guides/deployment/database-migrations).
