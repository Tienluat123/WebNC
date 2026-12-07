# AI Travel Planner

Repository: <https://github.com/Tienluat123/WebNC>.

## PA3 — bắt đầu ở đây

- [Rubric và hồ sơ cần nộp](docs/pa3/README.md).
- [Task từng người, thư mục code và mốc nội bộ](docs/pa3/TASKS.md).
- [Schema/types, 7 tools và cách dùng mock chung](backend/src/contracts/README.md).
- [Bản đồ, lịch theo ngày và cách ghép planner](frontend/src/features/planner/README.md).

Nhánh tích hợp dùng React → Express qua data reader với 150 địa điểm từ data lớp.
Đã có module validator, API draft/confirm/Save và UI hai confirmation.
Đã ghép đăng nhập Supabase, UI/API nhóm và lưu nhóm/draft/lịch vào PostgreSQL.
Cần `DATABASE_URL`, các migrations và cấu hình Supabase Auth. Agent/cost của Ninh
chưa được nối: có thể xác nhận địa điểm và chỉnh lịch, bước review/Save trả 503
cho đến khi có hàm tính tiền backend.

Stack: **React + TypeScript/Vite, Express, Node.js 22.23.2, npm 10.9.8**.
DB/Auth đã chọn **Supabase PostgreSQL + Supabase Auth**; Auth đã được nối,
nhóm và lịch được lưu qua `DATABASE_URL` ở backend.
Model đã chọn **Google Gemini `gemini-3.5-flash-lite`**, chỉ gọi từ backend.
Chi phí một plan của agent PA3 chưa được đo; [benchmark PA2](docs/pa2/evidence/model-cost-benchmark.md)
là phép đo cũ cho một call, không phải chi phí agent PA3.

## Setup and verification

Chạy tại gốc repo, dùng runtime trong `.nvmrc` và `package.json`:

```sh
nvm install
nvm use
npm ci
npm run dev
```

Mở **http://127.0.0.1:5173**. Một lệnh chạy frontend và API với data lớp. Xem địa điểm không cần Supabase
hay model key. Đăng nhập dùng các biến Supabase trong `.env.example`. Frontend tự reload; sửa backend thì dừng và chạy lại lệnh.
Dev tạo cursor key tạm nếu chưa có `CURSOR_SECRET`, không ghi key ra file/log.
Mac dùng Homebrew node@22: `PATH=/opt/homebrew/opt/node@22/bin:$PATH npm run dev`.

| Việc                       | Lệnh                   |
| -------------------------- | ---------------------- |
| Cài dependencies           | `npm ci`               |
| Chạy frontend + API        | `npm run dev`          |
| Lint                       | `npm run lint`         |
| Kiểm tra format            | `npm run format:check` |
| Kiểm tra kiểu              | `npm run typecheck`    |
| Tests                      | `npm test`             |
| Build frontend vào `dist/` | `npm run build`        |
| Toàn bộ checks             | `npm run check`        |
| Chạy API server            | `npm start`            |

`npm run check` và [CI](.github/workflows/ci.yml) cùng chạy lint, format, types,
tests và build. `npm run format` dùng để sửa format.

`npm start` và `npm run dev` dùng chung bootstrap/data reader với 150 địa điểm lớp.
`npm start` chỉ chạy API. Copy `.env.example` thành `.env`, đặt `PORT`, `HOST` và
`CURSOR_SECRET` theo [hướng dẫn backend](backend/README.md). Mặc định `HOST=127.0.0.1`;
trên hosting đặt `HOST=0.0.0.0` và dùng `PORT` do nền tảng cấp. Frontend build cần
được host riêng, proxy `/places` và `/groups` về API.
Áp dụng migrations theo [hướng dẫn DB](supabase/README.md) trước khi dùng nhóm/lịch.
`DATABASE_URL` chỉ dùng ở backend. `CLASS_DATA_DIR` có thể trỏ sang thư mục data khác. Backend đọc `SUPABASE_URL` và
`SUPABASE_ANON_KEY` (hoặc `SUPABASE_PUBLISHABLE_KEY`); frontend dùng
`VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.

## Cấu trúc

```text
backend/
  src/          # Data, contracts và module backend theo task
  test/         # Tests HTTP contract, schema và data reader
frontend/src/
  api/          # Gọi backend
  features/     # places, groups, planner
scripts/        # Dev runner và công cụ audit dùng chung
supabase/       # Cấu hình local và migrations SQL của Nghi Văn
docs/
  pa3/          # Rubric, task và mốc hiện tại
  pa2/          # Hồ sơ, tự chấm, nhật ký, bằng chứng và ZIP PA2
  pa1/          # Hồ sơ PA1
  contract/     # Contract API còn được sử dụng
  reference/    # Tài liệu gốc của thầy
AGENTS.md       # Quy tắc phát triển hiện hành
AI-LOG.md       # Nhật ký AI PA3
```

Quyền thao tác của assistant: [PERMISSIONS.md](docs/pa2/PERMISSIONS.md), vẫn áp dụng
cho repo. Công cụ audit dùng chung: `python -X utf8 scripts/audit-secrets.py`.

Hồ sơ PA2 đã chuyển vào [docs/pa2/](docs/pa2/README.md). **Tag `pa2` và ZIP nộp cũ giữ nguyên**;
trong bản nộp đó, các file vẫn nằm ở root đúng yêu cầu PA2.
