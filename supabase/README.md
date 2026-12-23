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

## PA5 run logging

Apply `20261223000000_run_events.sql` after the existing migrations and before
deploying the run-logging backend. It creates private `planner_runs` and
`run_events` tables, indexes and RLS; browser roles have no direct access.
Express uses the existing backend database connection. No new environment
variable, provider or credential is required.

The migration and event adapter were verified against a disposable local
PostgreSQL 14.20 instance. This does not mean the cloud migration has been
applied. Keep database URLs out of command output, documents and Git.

## PA5 account roles

Apply `20261223010000_account_roles.sql` after the profile migration and before
enabling role-restricted backend routes. It defaults profiles to member, constrains
the role enum and revokes browser profile-table writes, including inserts. The
Express database connection remains responsible for profile interests.

Provision business/admin roles through a trusted database operator after creating
the dedicated grading accounts; never use user-editable auth metadata. Record
credentials only in the ignored root `ACCESS.md`. The local migration/role tests
do not provision accounts or prove live sign-ins. See the
[role contract and verification](../docs/contract/roles.md).
