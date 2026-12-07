# Supabase — migrations

- `config.toml`: cấu hình local tạo bằng CLI 2.115.0; project ID `ai-travel-planner`,
  Auth redirect về `http://127.0.0.1:5173`. App dùng bộ 150 địa điểm của lớp.
- Tạo SQL bằng `supabase migration new <ten_thay_doi>` ở gốc repo;
  file nằm trong `supabase/migrations/`. Commit SQL cùng thay đổi backend liên quan.
- Khi kiểm tra DB local: cần Docker, chạy `supabase start`, rồi
  `supabase migration up --local` để áp dụng SQL đã viết.
- Backend dùng `DATABASE_URL` để lưu nhóm/cap và draft/lịch. Browser dùng Supabase
  Auth; không có quyền ghi trực tiếp các bảng ứng dụng.
- Cấu hình Auth của project cloud làm trong task DB/Auth. Thay đổi cloud phải đi
  qua migrations đã kiểm tra. Dùng `supabase db push --db-url <DATABASE_URL>`
  với URL từ môi trường riêng, không đưa mật khẩu vào tài liệu hoặc lịch sử shell.

[Quy trình migrations](https://supabase.com/docs/guides/deployment/database-migrations).
