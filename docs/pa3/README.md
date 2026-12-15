# PA3 — hồ sơ lưu trữ

**Đã nộp ngày 15/12/2026.** Bản nộp gốc ở tag `pa3`. Hồ sơ: [PA3.md](../../PA3.md) (giữ ở root vì có
tài khoản test), [tự chấm](SELF_ASSESSMENT_REPORT.md), [AI-LOG](AI-LOG.md). Việc hiện tại: [PA4](../pa4/README.md).

**Hạn: 22:00 ngày 15/12/2026 · 100 điểm · 7% điểm môn.**
Nguồn: [rubric gốc](<../reference/PA3 Rubric LLM Prototype.pdf>),
[project brief, mục 3–7](<../reference/AI Travel Planner Project Brief.pdf>).
Đây là tóm tắt yêu cầu, chưa phải báo cáo hoàn thành. Hạn 15/12 theo đề bài cập nhật của thầy (mục 7, [brief](<../reference/AI Travel Planner Project Brief.pdf>)); dev set và scorer được phát ngày 10/12.

## Thầy chấm gì?

| Mục                                       | Điểm | Cần làm được                                                                                                                                                                                                |
| ----------------------------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <a id="rubric-1"></a>1. Search và groups  |   20 | Chạy trên deployment: lọc type/district/thời điểm/price, đúng weekday và các ca mở cửa; detail/menu; nhóm có invite link, total và self-cap. API chặn sửa cap người khác. Credits OSM/Wikimedia/Open-Meteo. |
| <a id="rubric-2"></a>2. Agent             |   25 | Model thật qua đúng 7 tools; args có schema, user/group từ session; tiền do code tính. Key ở backend, prompt/log không có tên/email. README và AI-LOG ghi model, chi phí một plan và phép tính.             |
| <a id="rubric-3"></a>3. Hai confirmation  |   15 | Review 8–12 candidates, pin/remove rồi confirm; review lịch/chi phí, sửa tay rồi Save. Người khác không đọc được draft qua API. Save hai lần chỉ một lịch.                                                  |
| <a id="rubric-4"></a>4. Validator backend |   20 | Kiểm tra schema trước; đủ 5 rule: place/item tồn tại, giờ mở cửa, travel gap, amount/lowest cap/group total, rain >60% trong 7 ngày. Save kiểm tra lại cả lịch sửa tay; request sai bị từ chối và nêu rule. |
| <a id="rubric-5"></a>5. CLI và eval       |   10 | Một command nhận data folder/requests, sinh plans.jsonl và tool-log.jsonl; weather đọc từ file. Commit run model thật và report evaluator gốc; re-score ra cùng kết quả.                                    |
| <a id="rubric-6"></a>6. Tests và commits  |    5 | Tests từng rule/limit trước hoặc cùng code; commit từng phần. Không nới test/validator hoặc dựng lại lịch sử để có bằng chứng.                                                                              |
| <a id="rubric-7"></a>7. AI-LOG            |    5 | Ghi tool, phần việc và Changed/Rejected có thật.                                                                                                                                                            |

## Những điểm không được bỏ sót

- Enforce và test riêng **2 repair rounds, 12 tool calls, 90 giây** bằng fake model không mạng.
  Chạm limit trả best draft + cảnh báo đỏ. Chia sẻ trước Save hoặc không có bất kỳ
  limit nào làm **mục 2, 3, 4 bị 0**. Code điều phối tools cố định vẫn được phép đạt tối đa.
- Candidate thiếu giờ/giá vé/menu phải bị loại. Nhóm: mỗi người không vượt **cap thấp nhất**,
  cả nhóm không vượt total. Validator và tính tiền nằm ở backend.
- Dùng shared data, ghi version; giữ nguyên byte data và eval.mjs của lớp.
  Chỉ khi bộ lớp phát hành muộn mới dùng dữ liệu riêng cùng format và khai rõ.
  Trong lúc chờ có thể phát triển bằng mock riêng qua data adapter; mock không phải bằng chứng shared data.
- Dùng dev set nếu đã công bố; nếu chưa, ≥5 requests trên shared data, có nhóm khác caps,
  ngày đóng cửa và outdoor. **PA3 chưa yêu cầu đạt một ngưỡng điểm eval.**
- Thầy cài dependencies rồi cắt mạng; checks phải chạy offline trong **15 phút**.

## Nộp những gì?

- Root **PA3.md, AI-LOG.md, SELF_ASSESSMENT_REPORT.md bằng tiếng Anh**.
- PA3.md có **URL deployment, 4 test accounts cùng nhóm, dataset version, agent command,
  folder real run/report và recording ≤5 phút** từ request đến Save trên deployment.
- Repo public; push tag **pa3**; giữ deployment chạy đến khi có điểm PA4.
- ZIP gồm repo và **.git**, tên **23127221-23127281-23127446\_<điểm tự chấm>.zip**;
  tổng khớp self-assessment. Một người nộp bằng Google sinh viên.

**Nhận việc:** xem [TASKS.md](TASKS.md) — Nghi Văn: data/search/groups; Ninh: tools/cost/agent/eval;
Luật: validator/confirmations/Save/CI. [Mốc nội bộ](TASKS.md#mốc-nội-bộ) và cách chia task là đề xuất của nhóm.

**DB/Auth:** host trên Supabase; người chuẩn bị nền quản lý project chung, Nghi Văn làm bảng/migrations và nối app. The app now integrates Supabase Auth, PostgreSQL persistence and the 150-place class catalogue; mock readers remain available for offline tests.
