# PA3 — phân công ngắn gọn

**Hạn: 22:00 ngày 10/12/2026.** Bấm vào mục rubric để đọc yêu cầu trong [README](README.md).
Đây là việc cần làm, chưa phải báo cáo hoàn thành.

## Luật chuẩn bị bản nền trước

- **Đã có:** React gọi Express bằng mock; `npm run dev`, build và checks chạy được.
- **Còn làm:** chia module, thống nhất dữ liệu đầu vào/đầu ra; nối Supabase DB/Auth.
- Sau đó đưa nhánh chung lên GitHub khi được duyệt, mỗi người làm nhánh riêng.

## Chia việc

| Người        | Công việc                                                                                                         | Rubric trong README                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Nghi Văn** | Mock/data reader; search/detail/menu; đăng nhập, nhóm, invite và cap. API chặn sửa cap người khác                 | [1. Search và groups — 20đ](README.md#rubric-1)                                           |
| **Ninh**     | 7 tools, tính tiền bằng code, agent thật và limits 2 repairs/12 calls/90s; CLI, run/eval và cost report           | [2. Agent — 25đ](README.md#rubric-2), [5. CLI/eval — 10đ](README.md#rubric-5)             |
| **Luật**     | 5 rule validator; pin/remove/confirm, chỉnh lịch và Save; chặn lộ draft, Save hai lần chỉ một lịch; CI/deploy/ZIP | [3. Hai confirmation — 15đ](README.md#rubric-3), [4. Validator — 20đ](README.md#rubric-4) |
| **Cả ba**    | Tests trước/cùng code, commit từng phần; ghi AI-LOG thật                                                          | [6. Tests/commits — 5đ](README.md#rubric-6), [7. AI-LOG — 5đ](README.md#rubric-7)         |

## Thiếu data lớp thì làm gì?

- **Làm ngay:** UI/API, auth/groups, tools/cost/validator và confirmations bằng mock;
  tests agent dùng fake model. Nghi Văn làm bộ mock chung, các phần đọc qua một data reader.
- **Khi có bộ lớp:** Nghi Văn map data; Ninh chốt format CLI và chạy eval gốc;
  Luật kiểm tra lại validator/Save. Mock không thay thế bằng chứng trên data được yêu cầu.
- Ninh viết cost, Luật dùng lại; Luật viết validator, Ninh bọc thành tool.
