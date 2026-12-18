# PA5 — phân công và lịch

**Hạn: 22:00 ngày 24/12/2026.** Web phải chạy đúng commit của tag `pa5` từ 25/12 tới 22:00
ngày 31/12. Nguồn: rubric PA#5 trên Classroom. Việc chi tiết:
[board WebNC — PA4 & PA5](https://github.com/users/Tienluat123/projects/2) và
[issue có nhãn `pa5`](https://github.com/Tienluat123/WebNC/issues?q=label%3Apa5).

| Tiêu chí                    | Điểm | Issue                             | Người làm chính                                            |
| --------------------------- | ---: | --------------------------------- | ---------------------------------------------------------- |
| 1. Web công khai chạy `pa5` |   10 | #37, #41, #50                     | Luật (#37, #41), Ninh (#50)                                |
| 2. Phần còn lại của brief   |   25 | #36, #42, #43, #44, #45, #46, #47 | Ninh (#42, #43), Nghi Văn (#44, #45, #46), Luật (#36, #47) |
| 3. Log, số đo, trace        |   20 | #38, #39, #40                     | Luật                                                       |
| 4. Agent so với làm tay     |   15 | #48                               | Ninh                                                       |
| 5. Post-mortem              |   20 | #49                               | Nghi Văn                                                   |
| 6. AI-LOG và nộp bài        |   10 | #51                               | Cả ba                                                      |

## Lịch

| Hạn          | Ninh                              | Nghi Văn                           | Luật                                      |
| ------------ | --------------------------------- | ---------------------------------- | ----------------------------------------- |
| 19/12        | #42 mô tả địa điểm, hồ sơ         | #44 chỉnh lịch cùng nhau (bắt đầu) | #36 hỏi product owners, #37 `/version`    |
| 20/12        | #43 địa điểm của tôi (bắt đầu)    | #49 post-mortem (bắt đầu)          | #38 log và mã run, #41 vai trò, ACCESS.md |
| 21/12        | #43 xong                          | #44 xong                           | #39 trace và dashboard                    |
| 22/12        | #48 chọn 10 request               | #45 báo lỗi, #46 bài đăng          | #40 SLO và cảnh báo, #47 bạn đồng hành    |
| 23/12        | #48 chạy hai chế độ, viết kết quả | #49 xong, AI-LOG                   | AI-LOG, PA5.md                            |
| 24/12, 16:00 |                                   |                                    | Merge, deploy, tag `pa5`                  |
| 24/12, 18:00 | #50 quay video                    |                                    | Bản tự chấm                               |
| 24/12, 20:00 |                                   |                                    | ZIP kèm ACCESS.md, nộp                    |

- #36 quyết định #46 và #47 còn phải làm hay không. Phần product owners cắt thì đóng issue.
- #38 phải lên web trước 21/12: #45 cần mã run, #48 đo thời gian từ log.
- Sau khi gắn tag `pa5`: không deploy gì khác tới hết 31/12.

## Quy tắc

Giữ quy tắc nhánh và commit của [PA4](../pa4/README.md), với tên nhánh
`pa5/<số issue>-<mô tả ngắn>`. Mỗi PR chạy `eval` bằng AI thật (khoảng 30 lượt gọi), nên
gom việc nhỏ của cùng một issue vào một PR.

- Không đưa mô tả địa điểm, đánh giá, bài đăng hay chữ người dùng viết tới model. Test
  `backend/test/pa4/injected-text.test.js` phải luôn xanh.
- Log không được có key, tên, email hay nội dung prompt.
- `ACCESS.md` không bao giờ vào git: chỉ có trong ZIP.
