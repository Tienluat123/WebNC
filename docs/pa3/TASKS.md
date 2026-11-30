# PA3 — chia việc và chuẩn bị

**Hạn: 22:00 ngày 10/12/2026.** [Tóm tắt rubric](README.md).
Đây là phân công, chưa phải báo cáo hoàn thành. Điểm là của toàn nhóm.

## Mỗi người một phần — đọc đúng mục của thầy

| Người    | Việc làm trước bằng mock, sau đó ráp data thật                                                                                                                                 | Đọc rubric                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Văn**  | Bộ đọc dữ liệu chung + mock; search/detail/menu; đăng nhập, nhóm/invite/self-cap; UI phần này. Search phải đúng weekday/nghỉ trưa, API chặn sửa cap người khác; đủ credits     | [#1 — 20đ, tr. 1–2](<../reference/PA3 Rubric LLM Prototype.pdf#page=2>)                                                                        |
| **Ninh** | 7 tools, compute_cost, agent/model và limits; CLI/eval. Làm fake-model tests trước: 2 repairs/12 calls/90s. Sau đó run model thật, sinh JSONL/report và ghi cost arithmetic    | [#2 — 25đ, tr. 2](<../reference/PA3 Rubric LLM Prototype.pdf#page=2>); [#5 — 10đ, tr. 3–4](<../reference/PA3 Rubric LLM Prototype.pdf#page=4>) |
| **Luật** | Schema + 5 rule validator; hai confirmation, pin/remove, sửa tay/Save; CI/deploy/ZIP. Draft không lộ cho B qua API; Save hai lần chỉ một lịch; lịch sai bị từ chối và nêu rule | [#3 — 15đ, tr. 3](<../reference/PA3 Rubric LLM Prototype.pdf#page=3>); [#4 — 20đ, tr. 3](<../reference/PA3 Rubric LLM Prototype.pdf#page=3>)   |

**Cả ba:** [#6 — tests/commit, 5đ](<../reference/PA3 Rubric LLM Prototype.pdf#page=4>)
và [#7 — AI-LOG, 5đ](<../reference/PA3 Rubric LLM Prototype.pdf#page=4>).
Tests trước/cùng code, commit từng phần, không nới rule/test để xanh; log việc có thật.
Bảy tools và luồng chi tiết nằm ở [brief mục 3](<../reference/AI Travel Planner Project Brief.pdf#page=2>).

## Chưa có data lớp: vẫn làm được

- Bộ lớp là dataset/menu/matrix/weather/eval; **không phải DB tài khoản/nhóm/lịch của app**.
- Văn chuẩn bị mock riêng, khoảng 12 places hợp lệ để thử luồng 8–12 candidates,
  kèm menu/giờ/giá/matrix/weather và các ca sai để test. Ghi rõ synthetic, không coi là shared data.
- Search/tools/cost/validator đọc qua **một bộ hàm dữ liệu chung**, không đọc cứng file mock.
  Khi nhận bộ lớp, Văn viết adapter/map vào dữ liệu nội bộ, giữ nguyên file lớp.
- Chưa có travel-eval/README.md thì format nội bộ chỉ là tạm. Khi nhận file thật,
  đối chiếu lại request/plan/JSONL và spending semantics trước khi chốt CLI/eval.
- Dùng mock để phát triển không thay yêu cầu nộp: nếu shared data đã công bố phải
  dùng nó. Fallback dữ liệu riêng chỉ khi lớp phát hành muộn, cùng format và khai rõ.

## Luật chuẩn bị gì trước khi bàn giao?

1. **Nhánh nền và môi trường:** cùng base `setup/pa3`, Node 22.23.2/npm 10.9.8;
   `npm ci`, `npm run check`. Đã chuẩn bị discovery cho tests `*.test.js` và trigger tag `pa3`;
   nhánh hiện chưa push, cần publish sau khi được duyệt để nhóm cùng lấy về.
2. **Chốt cách ráp ba phần:** Văn cung cấp data/session; Ninh viết cost; Luật viết
   validator và Save. Thống nhất input/output trước khi làm song song; không viết trùng.
3. **Chốt một DB/auth/host chung:** hiện chưa chọn. Giao Văn setup storage/auth,
   Luật lo host khi deploy; không cần tự dựng hết trước khi giao việc.
4. **Gemini:** người giữ project phối hợp Ninh cấu hình backend secret/quota khi
   tích hợp thật. Chưa có key vẫn làm fake tests; không đưa key vào Git/browser.

Bắt đầu ngay: Văn làm mock/data reader và auth/groups; Ninh làm tools/cost/fake agent;
Luật làm validator/confirmations. Sau khi có data mới ghép adapter và chạy eval thật.
