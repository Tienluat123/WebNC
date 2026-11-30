# PA3 — ai làm gì khi chưa có dữ liệu chung?

**Hạn: 22:00 ngày 10/12/2026.** [Tóm tắt rubric](README.md).
Các việc dưới đây là kế hoạch, chưa phải báo cáo hoàn thành.
**Làm ngay** nghĩa là không phải chờ bộ lớp; DB/auth/host và quyền gọi model vẫn cần nhóm chốt.

## Văn — dữ liệu, search và groups

Đọc [rubric #1 — 20đ, trang 1–2](<../reference/PA3 Rubric LLM Prototype.pdf#page=2>).

| Công việc cụ thể                                                                                       | Khi chưa có dữ liệu lớp                                                                          |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Tạo khoảng 12 địa điểm synthetic, có menu/giá/giờ mở cửa, matrix và weather mẫu; để riêng với file lớp | **Làm ngay.** Dùng để thử luồng 8–12 candidates và các ca sai. Không coi mock là bộ dữ liệu nộp. |
| Viết bộ đọc dữ liệu chung để search/tools/validator cùng sử dụng                                       | **Làm ngay bằng mock.** Các phần khác gọi bộ đọc này, không đọc cứng JSON mock.                  |
| Đăng nhập/session, profile interests, 4 tài khoản thử; group/invite link, total và self-cap            | **Không cần data lớp.** Làm theo DB/auth nhóm chọn; API phải chặn sửa cap người khác.            |
| Search type/district/thời điểm/price; detail/menu và UI; credits OSM/Wikimedia/Open-Meteo              | **Làm bằng mock.** Test weekday, nhiều ca mở cửa/nghỉ trưa, loại nơi thiếu giờ/giá/menu.         |
| Nhập bộ lớp, map vào bộ đọc chung, ghi version/nguồn và kiểm tra lại search                            | **Chờ bộ lớp.** Giữ nguyên file gốc, thay adapter thay vì sửa từng màn hình.                     |

## Ninh — tools, cost, agent và CLI/eval

Đọc [#2 — 25đ, trang 2](<../reference/PA3 Rubric LLM Prototype.pdf#page=2>) và
[#5 — 10đ, trang 3–4](<../reference/PA3 Rubric LLM Prototype.pdf#page=4>).
Tên bảy tools nằm trong [brief mục 3](<../reference/AI Travel Planner Project Brief.pdf#page=2>).

| Công việc cụ thể                                                                                 | Khi chưa có dữ liệu lớp                                                                                                                 |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Viết bảy tool wrappers, kiểm tra args và lấy user/group từ session backend                       | **Làm bằng services/mock chung của Văn.** Không cho model chọn identity hoặc đọc DB trực tiếp.                                          |
| Viết compute_cost bằng code, tính chi phí cá nhân/nhóm từ giá và quantity chuẩn                  | **Làm bằng mock.** Theo rule amount/lowest cap/group total; đối chiếu lại chi tiết spending với evaluator khi có.                       |
| Agent loop và tests 2 repairs/12 calls/90s, timeout trả draft/cảnh báo đỏ                        | **Làm ngay với fake model/clock, không mạng.** Không cần Gemini key hoặc data lớp.                                                      |
| Adapter Gemini; đề xuất 8–12 candidates, score/reasoning rồi xếp lịch theo pin/remove đã confirm | **Có thể thử model thật trên mock** khi đã có key/quota và được duyệt. Đây là smoke test, chưa thay thế run/eval nộp bài.               |
| Khung CLI nhận data folder/requests, gọi cùng agent và ghi JSONL/log thật                        | **Làm khung trước.** Input/output nội bộ là tạm nếu chưa có travel-eval/README.md.                                                      |
| Chốt format CLI/JSONL, chạy real run, chấm evaluator gốc, ghi report và full-plan cost           | **Chờ format + data/eval lớp**; dev chưa công bố thì dùng ≥5 requests tự tạo theo rubric. Không sửa output/data/evaluator để tăng điểm. |

## Luật — validator, confirmations, Save và tích hợp

Đọc [#3 — 15đ, trang 3](<../reference/PA3 Rubric LLM Prototype.pdf#page=3>) và
[#4 — 20đ, trang 3](<../reference/PA3 Rubric LLM Prototype.pdf#page=3>).

| Công việc cụ thể                                                                                      | Khi chưa có dữ liệu lớp                                                                                                        |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Schema plan + tests năm rule: place/item, opening hours, travel gap, spending, rain >60% trong 7 ngày | **Làm bằng mock/fixed fixtures.** Tests trước/cùng code; gọi cost của Ninh, không tính tiền một lần nữa.                       |
| Màn hình/API review candidates, pin/remove rồi confirm                                                | **Làm với fake agent trả candidates.** Backend chặn chạy tiếp trước confirm; pin được giữ và removed không có trong lịch.      |
| Review lịch/chi phí, chỉnh tay rồi Save; draft riêng tư                                               | **Làm với lịch mock và auth thật của Văn.** Account B không đọc draft A qua API; Save chạy lại schema/cost/validator.          |
| Save idempotent và tests gửi lịch sai trực tiếp vào API                                               | **Làm bằng mock.** Save hai lần chỉ một lịch; closed place, over-lowest-cap, gap thiếu, place/item bịa bị từ chối và nêu rule. |
| CI/test harness, build/deploy thử và gắn UI/backend ba người                                          | **Làm trước với mock**, ghi rõ dữ liệu synthetic. Test discovery/CI tag pa3 đã được chuẩn bị; deployment vẫn cần quyền/host.   |
| Nghiệm thu trên data thật, recording ≤5 phút, PA3.md/self-assessment/tag/ZIP                          | **Chốt sau khi tích hợp data và real run.** Giữ deployment đến khi có điểm PA4.                                                |

## Luật cần chuẩn bị trước khi giao hai bạn

1. **Bản nền chung:** Node 22.23.2/npm 10.9.8, `npm ci`, `npm run check`.
   Test discovery `*.test.js` và CI tag `pa3` đã chuẩn bị; nhánh `setup/pa3` còn local,
   cần push sau khi được duyệt để mọi người tách nhánh từ cùng bản.
2. **Chốt cách nối:** Văn cung cấp data/session; Ninh viết cost; Luật viết validator/Save.
   Thống nhất input/output trước, không cần viết xong hết các service mới giao việc.
3. **Chốt một DB/auth/host chung:** Văn setup storage/auth, Luật lo deployment;
   không chờ “DB của lớp” vì bộ lớp không lưu tài khoản/nhóm/lịch của app.
4. **Giao mock và fake ngay:** Văn làm bộ mock chung, Ninh làm fake model. Gemini key
   do người giữ project phối hợp Ninh cấu hình riêng ở backend khi tích hợp thật.

**Cả ba:** [#6 — tests/commit, 5đ](<../reference/PA3 Rubric LLM Prototype.pdf#page=4>)
và [#7 — AI-LOG, 5đ](<../reference/PA3 Rubric LLM Prototype.pdf#page=4>).
Tests trước/cùng code, commit từng phần và log việc thật. PA3 chưa có ngưỡng pass eval.

**Khi nhận bộ lớp:** Văn map data → Ninh đối chiếu CLI/cost và chạy eval → Luật chạy
lại validator/Save/acceptance. Nếu bộ lớp đã công bố thì phải dùng; fallback dữ liệu
riêng chỉ khi lớp phát hành muộn, cùng format và khai rõ trong PA3.md.
