# AI Travel Planner

Repository: <https://github.com/Tienluat123/WebNC>.

## PA5 — bắt đầu ở đây

- [Web, cách deploy và kết quả PA5](PA5.md), [bản tự chấm](SELF_ASSESSMENT_REPORT.md).
- [Post-mortem](docs/postmortem/2026-12-17-limited-draft-over-cap.md) và [AI-LOG](AI-LOG.md).
- [Phân công và lịch PA5](docs/pa5/README.md).

## PA4 và các phần trước

- [Phân công, hạn và quy tắc nhánh PA4](docs/pa4/README.md).
- [URL web, tài khoản test và kết quả PA3](PA3.md).
- [Hồ sơ PA3 đã nộp](docs/pa3/README.md).
- [Schema/types, 7 tools và cách dùng mock chung](backend/src/contracts/README.md).
- [Bản đồ, lịch theo ngày và cách ghép planner](frontend/src/features/planner/README.md).

Nhánh tích hợp dùng React → Express qua data reader với 150 địa điểm từ data lớp.

**Place data version:** the product owners' published set, version
`class-data-2026-11-24` (publisher verification date), copied byte-for-byte from
upstream commit `2d9d136` into [backend/data/class/](backend/data/class/README.md):
`places.json`, `menu_items.json`, `travel_time_matrix.json`, with SHA-256 hashes
in that README.
Đã có module validator, API draft/confirm/Save và UI hai confirmation.
Đã ghép đăng nhập Supabase, UI/API nhóm và lưu nhóm/draft/lịch vào PostgreSQL.
The integration includes Ninh's backend cost, seven tools, Gemini agent and CLI.
Configure `DATABASE_URL`, migrations and Supabase Auth for the private workflow.
Manual review/Save uses the real cost function without a model key. AI proposal
and scheduling require backend `GEMINI_API_KEY`. Start with the
[PA3 evidence/status](PA3.md) and [Render Free setup](docs/pa3/DEPLOYMENT.md).

Stack: **React + TypeScript/Vite, Express, Node.js 22.23.2, npm 10.9.8**.
DB/Auth đã chọn **Supabase PostgreSQL + Supabase Auth**; Auth đã được nối,
nhóm và lịch được lưu qua `DATABASE_URL` ở backend.
Model đã chọn **Google Gemini `gemini-3.5-flash-lite`**, chỉ gọi từ backend.
Ninh's historical PA3 run and separate provider-usage measurement are preserved
in `eval-output/ninh-real-2026-12-07-complete-4/` from commit `fde7f9e`. They precede
the ticket normalization fix; their stored trip cost is historical, not current
evaluator evidence. The original `eval.mjs` report on the dev set is in PA3.md.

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

| Việc                       | Lệnh                      |
| -------------------------- | ------------------------- |
| Cài dependencies           | `npm ci`                  |
| Chạy frontend + API        | `npm run dev`             |
| Lint                       | `npm run lint`            |
| Kiểm tra format            | `npm run format:check`    |
| Kiểm tra kiểu              | `npm run typecheck`       |
| Tests                      | `npm test`                |
| File chấm không bị sửa     | `npm run check:protected` |
| Build frontend vào `dist/` | `npm run build`           |
| Toàn bộ checks             | `npm run check`           |
| Chạy API server            | `npm start`               |
| SLO email watcher (opt-in) | `npm run slo:check`       |

The opt-in [SLO watcher](docs/contract/slo.md) uses `npm run slo:check` in
[its scheduled workflow](.github/workflows/slo.yml); it never calls the model.
Configure its database/SMTP secrets privately before enabling the repository
variable `SLO_EMAIL_ENABLED=true`. The web server does not send SMTP from Render.

`npm run check` và [CI](.github/workflows/ci.yml) cùng chạy kiểm tra file chấm, lint, format, types,
tests và build. Trên PR, CI còn báo đỏ khi test cũ hoặc `eval-inputs/` bị sửa hay xóa; thêm test
mới thì vẫn xanh. Nếu sửa test cũ là đúng, một thành viên **khác tác giả PR** gắn nhãn
`test-change-approved` rồi chạy lại job `checks`. Nhãn không cho phép sửa `travel-eval/` hay
`backend/data/class/`. `npm run format` dùng để sửa format.

`npm start` và `npm run dev` dùng chung bootstrap/data reader với 150 địa điểm lớp.
Copy `.env.example` thành `.env`, đặt `PORT`, `HOST` và
`CURSOR_SECRET` theo [hướng dẫn backend](backend/README.md). Mặc định `HOST=127.0.0.1`;
trên hosting đặt `HOST=0.0.0.0` và dùng `PORT` do nền tảng cấp. Set `SERVE_FRONTEND=true` after `npm run build` to serve the frontend and API
from the same process/origin, as prepared in `render.yaml`. Without that flag,
`npm start` serves the API only.
Áp dụng migrations theo [hướng dẫn DB](supabase/README.md) trước khi dùng nhóm/lịch.
`DATABASE_URL` chỉ dùng ở backend. `CLASS_DATA_DIR` có thể trỏ sang thư mục data khác. Backend đọc `SUPABASE_URL` và
`SUPABASE_ANON_KEY` (hoặc `SUPABASE_PUBLISHABLE_KEY`); frontend dùng
`VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.

## Agent and CLI

The proposal action scores 8–12 checked places for every member and assigns a
morning/afternoon/evening frame. The user removes/pins and confirms before
scheduling. Proposal and generation share twelve tool attempts and ninety
seconds of active model/tool time, with at most two repair rounds. Limited drafts
show a red warning and stay private. Review
and explicit Save still pass through the existing backend validator and DB store.
`GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`; no key belongs in Vite variables.
The app uses a cached seven-day Open-Meteo forecast by default. `WEATHER_FILE`
can supply a shared-schema snapshot instead. CLI runs require a weather file
and never substitute synthetic weather.

```sh
npm run agent -- --data backend/data/class --requests travel-eval/dev-set/requests.jsonl --out eval-output/new-run
node travel-eval/eval.mjs --data backend/data/class --requests travel-eval/dev-set/requests.jsonl --plans eval-output/new-run/plans.jsonl --tools eval-output/new-run/tool-log.jsonl
```

The agent command reads the class `travel-eval` request format (see
`travel-eval/README.md`) and writes `plans.jsonl`, `tool-log.jsonl` and
`run-report.json` with input hashes, status and measured tokens per request.
It sends only public request fields and tool results to the model; members are
the request's own ids. It calls the real provider when `GEMINI_API_KEY` is set;
checks use fake models and never make real model calls. Options:
`npm run agent -- --help`.

For the held-out run the command needs only `GEMINI_API_KEY`, and it must reach one
host: `generativelanguage.googleapis.com`. It uses `HTTPS_PROXY` when that is set.
Plans are written after every request, so a run that is stopped keeps what it finished.
Model requests are spaced to at most 15 per minute (`--rpm`), and that wait counts in
`seconds`. A model request with no answer after 15 seconds is dropped. It is asked again,
as after a 503, up to ten times within the 50 of the 90 seconds that the model has. If it fails or its plan does not pass the
backend validator, backend code builds a simple plan and validates it the same way.
`run-report.json` says who made each plan in `plannedBy` (`model`, `backend` or `null`):
a good eval score with `backend` plans says nothing about the model.

The committed dev-set run and its original `eval.mjs`
report are in [`eval-output/dev-set-2026-12-15/`](eval-output/dev-set-2026-12-15/)
and summarized in [PA3.md](PA3.md). The older `eval:pa3` adapter and its
`eval-output/pa3-own-2026-12-08*` runs are kept as history.

Measured example for one request-to-plan run: d09 in
[`dev-set-2026-12-15/run-report.json`](eval-output/dev-set-2026-12-15/run-report.json)
used 31,955 input and 1,579 output tokens, with zero thinking tokens and three
provider requests. At USD 0.30/million input and 2.50/million output,
`(31955 * 0.30 + 1579 * 2.50) / 1000000 = USD 0.013534` per generated plan.
This is the paid-tier equivalent of reported usage, not a verified invoice;
failed responses can omit usage metadata. The model is `gemini-3.5-flash-lite`.

Spending limit: the Gemini key is on the free tier with no billing account, so it
cannot be charged; the USD figures are paid-tier estimates for comparison. On
2026-12-15 the provider's quota error reported 500 requests per day for this model.
When the quota is used up the AI steps return 503 and the manual flow still works.
Set a real spending cap, and state it here, before switching to a paid key.

The model key is read from `GEMINI_API_KEY` in three places, each with its own key:

| Where                                     | Used by                     |
| ----------------------------------------- | --------------------------- |
| `.env` locally and the Render environment | the app and local runs      |
| the GitHub Actions repository secret      | the CI eval job             |
| `marking.env`, handed in beside the ZIP   | the lecturer's held-out run |

`marking.env` holds only `GEMINI_API_KEY`, is ignored by git and is never inside the
ZIP. Its key is revoked once the PA4 mark is out. [Limits are counted per
Google project](https://ai.google.dev/gemini-api/docs/rate-limits), so keys in one project share the same 500 requests per day. The
committed 12-request dev run made 46 provider requests.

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
  pa4/          # Phân công và quy tắc nhánh hiện tại
  pa3/          # Hồ sơ, tự chấm và nhật ký PA3
  pa2/          # Hồ sơ, tự chấm, nhật ký, bằng chứng và ZIP PA2
  pa1/          # Hồ sơ PA1
  contract/     # Contract API còn được sử dụng
  reference/    # Tài liệu gốc của thầy
AGENTS.md       # Quy tắc phát triển hiện hành
AI-LOG.md       # Nhật ký AI PA4
```

Quyền thao tác của assistant: [PERMISSIONS.md](docs/pa2/PERMISSIONS.md), vẫn áp dụng
cho repo. Công cụ audit dùng chung: `python -X utf8 scripts/audit-secrets.py`.

Hồ sơ PA2 đã chuyển vào [docs/pa2/](docs/pa2/README.md). **Tag `pa2` và ZIP nộp cũ giữ nguyên**;
trong bản nộp đó, các file vẫn nằm ở root đúng yêu cầu PA2.
