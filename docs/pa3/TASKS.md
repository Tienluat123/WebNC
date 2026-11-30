# PA3 — chia việc cho 3 người

**Hạn thầy: 22:00 ngày 10/12/2026.** Yêu cầu chi tiết: [README](README.md).
Đây là phân công dự kiến, chưa phải báo cáo hoàn thành.

## Mỗi người một phần

| Người    | Việc cần làm                                                                           | Xong khi                                                                                                     | Rubric       |
| -------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------ |
| **Văn**  | Dữ liệu lớp; search/detail/menu; đăng nhập, nhóm/invite và cap từng người; UI phần này | Web chạy với 4 accounts; search đúng giờ/ngày; API từ chối sửa cap người khác                                | #1 — 20đ     |
| **Ninh** | 7 tools, compute_cost, model thật, 3 limits; CLI và real eval run                      | Tests 2 repairs/12 calls/90s đạt; command sinh plans.jsonl/tool-log.jsonl, có eval report và cost arithmetic | #2, #5 — 35đ |
| **Luật** | Schema và 5 rule validator; hai confirmation, sửa tay/Save; CI, deploy và đóng gói     | Không lộ draft trước Save; pin/remove đúng; Save hai lần chỉ một lịch; API từ chối lịch sai và nêu rule      | #3, #4 — 35đ |

**Cả ba:** tests trước/cùng code, commit từng phần và AI-LOG thật (#6, #7 — 10đ).
Ninh viết cost, Luật gọi lại; Luật viết validator, Ninh bọc thành tool. Văn cung cấp
session/data chung. Thống nhất input/output ba phần trước khi ghép.

## Chuẩn bị chung trước khi làm

1. **Luật:** đưa nhánh nền `setup/pa3` lên GitHub sau khi được duyệt; mọi người tách
   nhánh riêng từ cùng bản. Dùng **Node 22.23.2 / npm 10.9.8**, `npm ci`, `npm run check`.
2. **Văn:** lấy đủ `travel-eval` của lớp, ghi version; giữ nguyên dataset/eval.mjs.
   Chưa có format thì chưa đoán schema hoặc dùng fixtures PA2 làm dữ liệu nộp.
3. **Cả nhóm:** chốt một DB/auth/host chung. Văn setup storage/auth; Luật setup deploy.
   Hiện repo chưa chốt các lựa chọn này; không cần một người dựng hết trước khi giao việc.
4. **Người giữ Gemini project + Ninh:** chuẩn bị quyền/quota và backend secret.
   Key để trong môi trường riêng, không Git/browser. Ninh làm fake-model tests trước;
   real call/deploy/billing thực hiện khi đã được duyệt.

## Ba mốc nội bộ

- **01–04/12:** data/search/groups, cost/validator và fake-model limits chạy được.
- **05–07/12:** ghép luồng request → candidates → confirm → schedule → Save; CLI/eval thật.
- **08–10/12:** thử bằng 4 accounts/direct requests, quay ≤5 phút, chốt tag/CI/ZIP.

Chỉ tự chấm khi có bằng chứng. PA3 không có ngưỡng pass eval; các mốc trên là nhóm đề xuất.
