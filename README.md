# AI Travel Planner

Repository: <https://github.com/Tienluat123/WebNC>.

## PA3 — bắt đầu ở đây

- [Rubric và hồ sơ cần nộp](docs/pa3/README.md).
- [Task từng người, thư mục code và mốc nội bộ](docs/pa3/TASKS.md).
- [Schema/types, 7 tools và cách dùng mock chung](backend/src/contracts/README.md).

Bản nền có React → Express qua data reader, 12 địa điểm synthetic và schema chung.
DB/Auth thật, agent, cost, 5 rule validator và API confirm/Save vẫn là phần cần làm.

Stack: **React + TypeScript/Vite, Express, Node.js 22.23.2, npm 10.9.8**.
DB/Auth đã chọn **Supabase PostgreSQL + Supabase Auth**; app hiện dùng mock.
Model đã chọn **Google Gemini `gemini-3.5-flash-lite`**, chỉ gọi từ backend.
Chi phí một plan của agent PA3 chưa được đo; [benchmark PA2](docs/pa2/evidence/model-cost-benchmark.md)
là phép đo cũ cho một call, không phải chi phí agent PA3.

### PA3 real cost measurement

The canonical real CLI run produced a valid 210,000 VND plan. Model usage was
16,950 input tokens and 745 output tokens, equivalent to USD 0.00694750 at the
recorded paid-tier rates. See [the cost report](eval-output/ninh-real-2026-12-07-complete-4/cost-report.json).

## Setup and verification

Chạy tại gốc repo, dùng runtime trong `.nvmrc` và `package.json`:

```sh
nvm install
nvm use
npm ci
npm run dev
```

Mở **http://127.0.0.1:5173**. Một lệnh chạy frontend và API mock; chưa cần Supabase
hay model key. Frontend tự reload; sửa backend thì dừng và chạy lại lệnh.
Dev tạo cursor key tạm nếu chưa có `CURSOR_SECRET`, không ghi key ra file/log.
Mac dùng Homebrew node@22: `PATH=/opt/homebrew/opt/node@22/bin:$PATH npm run dev`.

| Việc                       | Lệnh                   |
| -------------------------- | ---------------------- |
| Cài dependencies           | `npm ci`               |
| Chạy frontend + API mock   | `npm run dev`          |
| Lint                       | `npm run lint`         |
| Kiểm tra format            | `npm run format:check` |
| Kiểm tra kiểu              | `npm run typecheck`    |
| Tests                      | `npm test`             |
| Build frontend vào `dist/` | `npm run build`        |
| Toàn bộ checks             | `npm run check`        |
| Chạy API server            | `npm start`            |

`npm run check` và [CI](.github/workflows/ci.yml) cùng chạy lint, format, types,
tests và build. `npm run format` dùng để sửa format.

`npm start` và `npm run dev` dùng chung bootstrap/data reader với 12 địa điểm mock.
`npm start` chỉ chạy API. Copy `.env.example` thành `.env`, đặt `PORT`, `HOST` và
`CURSOR_SECRET` theo [hướng dẫn backend](backend/README.md). Mặc định `HOST=127.0.0.1`;
trên hosting đặt `HOST=0.0.0.0` và dùng `PORT` do nền tảng cấp. Frontend build cần
được host riêng, proxy `/places` về API.
Runtime hiện đọc ba biến này; biến Supabase/Gemini sẽ được dùng khi triển khai kết nối.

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
