# PA3 — Phân công

**Hạn: 22:00 ngày 15/12/2026 (theo đề bài cập nhật, mục 7).** Bấm vào mục rubric để đọc yêu cầu trong [README](README.md).
Đây là việc cần làm, chưa phải báo cáo hoàn thành.

## Nền tích hợp hiện tại

The integration branch uses the real class catalogue and Supabase DB/Auth. The ownership table and internal milestones below remain the team's task plan; current submission evidence is in [PA3.md](../../PA3.md).

- **Integrated:** React → Express, 150 class places, Supabase groups/Auth, PostgreSQL draft/Save, seven-tool Gemini agent, backend cost/validator and both confirmations. Synthetic readers/fake models support offline tests.
- **Host DB/Auth:** Supabase PostgreSQL + Supabase Auth. Người chuẩn bị nền tạo/quản lý project chung; Nghi Văn làm bảng/migrations trong [supabase/](../../supabase/README.md) và nối DB/Auth vào app. The app uses the class adapter, database group reader and live/file forecasts.
- **Cách dùng theo từng người:** [format và API nội bộ dùng chung](../../backend/src/contracts/README.md).
- **Kiểm tra bản nền:** `npm ci`, `npm run dev`, `npm run check`; hướng dẫn ở [README gốc](../../README.md#setup-and-verification).
- **Integration branch:** `luat/pa3-integration`; Render Free configuration is prepared, while public deployment is pending.
- Remaining external verification: four grading accounts, original evaluator report and public deployment/video.

## Chia việc — task → thư mục → rubric

Backend: `backend/src/`; UI: `frontend/src/features/`. Feature implementations are integrated; use the table to identify module ownership.

| Người        | Task                                                                                           | Chỗ làm                                                                                                                                                                      | Rubric trong README                                        |
| ------------ | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Nghi Văn** | Data reader/adapter, search/detail/menu                                                        | Backend [data/](../../backend/src/data); UI [places/](../../frontend/src/features/places)                                                                                    | [1 — 20đ](README.md#rubric-1)                              |
| **Nghi Văn** | Bảng/migrations, nối Supabase DB/Auth; đăng nhập, nhóm/invite/cap, API chặn sửa cap người khác | SQL [migrations/](../../supabase/migrations); backend [auth/](../../backend/src/auth), [groups/](../../backend/src/groups); UI [groups/](../../frontend/src/features/groups) | [1 — 20đ](README.md#rubric-1)                              |
| **Ninh**     | 7 tools, agent thật, limits 2 repairs/12 calls/90s                                             | Backend [tools/](../../backend/src/tools), [agent/](../../backend/src/agent)                                                                                                 | [2 — 25đ](README.md#rubric-2)                              |
| **Ninh**     | Tính tiền bằng code                                                                            | Backend [cost/](../../backend/src/cost)                                                                                                                                      | [2 — 25đ](README.md#rubric-2)                              |
| **Ninh**     | CLI, run/eval, cost report                                                                     | Backend [agent/](../../backend/src/agent)                                                                                                                                    | [5 — 10đ](README.md#rubric-5)                              |
| **Luật**     | 5 rule validator; Save kiểm tra lại cả lịch sửa tay                                            | Backend [validator/](../../backend/src/validator)                                                                                                                            | [4 — 20đ](README.md#rubric-4)                              |
| **Luật**     | Pin/remove/confirm, chỉnh lịch/chi phí, Save; chặn lộ draft, Save hai lần chỉ một lịch         | Backend [plans/](../../backend/src/plans); UI [planner/](../../frontend/src/features/planner)                                                                                | [3 — 15đ](README.md#rubric-3)                              |
| **Luật**     | CI, deploy frontend/API, ZIP                                                                   | [.github/workflows/](../../.github/workflows); theo hồ sơ nộp                                                                                                                | [Nộp bài](README.md#nộp-những-gì)                          |
| **Cả ba**    | Dùng schema/mock từ bản nền; tests trước/cùng code, commit từng phần; ghi AI-LOG thật          | [contracts/](../../backend/src/contracts), [backend/test/](../../backend/test), [AI-LOG](../../AI-LOG.md)                                                                    | [6 — 5đ](README.md#rubric-6), [7 — 5đ](README.md#rubric-7) |

`bootstrap.js` dùng chung cho dev/server; `App.tsx` ghép UI trong `features/`; `app.js` ghép module. Agent gọi tools; tools dùng data/cost/validator; Save gọi lại validator.

## Mốc nội bộ

Mốc đề xuất của nhóm, giờ Việt Nam; **hạn thầy sau gia hạn: 15/12/2026 lúc 22:00**.
Giữ phân công và mapping rubric ở bảng trên; tests/commit/AI-LOG làm cùng từng phần.

| Chốt trước        | Mốc                   | Nghi Văn                                                                        | Ninh                                                           | Luật                                                                              |
| ----------------- | --------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **04/12 · 22:00** | Module chạy bằng mock | Search/detail/menu + data reader                                                | 7 tools + cost bằng code                                       | 5 rule validator có tests + UI hai confirmation                                   |
| **06/12 · 22:00** | Ghép luồng đầy đủ     | Supabase/Auth, invite/caps, 4 tài khoản cùng nhóm; test chặn sửa cap người khác | Model thật qua tools; đủ 3 limits và tests fake model          | Pin/remove được giữ; Save kiểm tra lại; API chặn đọc draft, Save lặp chỉ một lịch |
| **08/12 · 22:00** | Deployment + CLI/eval | Map data lớp khi có, ghi version và credits                                     | CLI sinh plans/tool-log; real run + report eval gốc            | Deploy, CI xanh; thử luồng và request sai trực tiếp trên deployment               |
| **09/12 · 22:00** | Rà rubric, sửa lỗi    | Kiểm tra search/nhóm bằng 4 tài khoản                                           | Re-score run, chi phí/plan + phép tính, log không có tên/email | Recording ≤5 phút, hồ sơ nộp tiếng Anh; cả ba kiểm tra từng mục rubric            |
| **10/12 · 18:00** | Chốt bản nộp          | Xác nhận data/version và tài khoản                                              | Xác nhận command/run/report                                    | Checks cuối, tag `pa3`, ZIP có `.git`, tổng tự chấm khớp; nộp trước 22:00         |

- Luồng ghép: data/mock → tools + cost/validator → agent → hai confirmation + Save → deploy/eval.
- Class data is available; mock milestones below describe the earlier development stage, not current runtime data.

## Class data and test fixtures

- Runtime data: [byte-exact product-owner catalogue](../../backend/data/class/README.md), normalized through the backend adapter.
- Tests: synthetic reader/fixtures and fake models; no real model calls in checks.
- Ninh owns CLI/evaluator alignment and genuine run reports; Luật verifies validator/Save on the integrated data.
- Ninh's cost function and Luật's validator are reused through the seven tools, without duplicate implementations.
