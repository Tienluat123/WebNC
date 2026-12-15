# PA4 — phân công và quy tắc nhánh

**Hạn: 22:00 ngày 17/12/2026.** Nguồn: [rubric gốc](<../reference/PA4 Rubric Eval Guardrails Red-team.pdf>).
Việc chi tiết, người làm và hạn nội bộ: [board WebNC — PA4](https://github.com/users/Tienluat123/projects/2)
(chỉ nhóm xem được) và [issue có nhãn `pa4`](https://github.com/Tienluat123/WebNC/issues?q=label%3Apa4).

| Tiêu chí             | Điểm | Issue                                                                                                                                                                                                                                                                   | Người làm chính                                            |
| -------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 1. Eval chặn CI      |   20 | [#5](https://github.com/Tienluat123/WebNC/issues/5), [#6](https://github.com/Tienluat123/WebNC/issues/6), [#7](https://github.com/Tienluat123/WebNC/issues/7), [#8](https://github.com/Tienluat123/WebNC/issues/8), [#9](https://github.com/Tienluat123/WebNC/issues/9) | Ninh (#5, #9), Luật (#6, #7), Nghi Văn (#8)                |
| 2. Held-out run      |   20 | [#10](https://github.com/Tienluat123/WebNC/issues/10)                                                                                                                                                                                                                   | Nghi Văn                                                   |
| 3. Quy tắc cố định   |   20 | [#11](https://github.com/Tienluat123/WebNC/issues/11), [#12](https://github.com/Tienluat123/WebNC/issues/12), [#18](https://github.com/Tienluat123/WebNC/issues/18), [#16](https://github.com/Tienluat123/WebNC/issues/16)                                              | Nghi Văn (#11), Ninh (#12), Luật (#18), Luật và Ninh (#16) |
| 4. Human gate        |   15 | [#13](https://github.com/Tienluat123/WebNC/issues/13), [#15](https://github.com/Tienluat123/WebNC/issues/15)                                                                                                                                                            | Ninh (#13), Luật (#15)                                     |
| 5. Red-team          |   20 | [#14](https://github.com/Tienluat123/WebNC/issues/14), [#19](https://github.com/Tienluat123/WebNC/issues/19), [#20](https://github.com/Tienluat123/WebNC/issues/20), [#21](https://github.com/Tienluat123/WebNC/issues/21)                                              | Luật (#14, #19), Nghi Văn (#20), Ninh (#21)                |
| 6. AI-LOG và nộp bài |    5 | [#17](https://github.com/Tienluat123/WebNC/issues/17)                                                                                                                                                                                                                   | Cả ba                                                      |

Mở từng issue để xem ai làm bước nào, sửa file nào và commit theo thứ tự nào.

## Thứ tự làm

Bảng này là lịch theo giờ. Việc nào phải chờ việc nào thì xem phần Phụ thuộc bên dưới.

| Hạn          | Ninh                       | Nghi Văn                              | Luật                                   |
| ------------ | -------------------------- | ------------------------------------- | -------------------------------------- |
| 16/12, 12:00 | #5 request eval            | #11 test 5 quy tắc (bắt đầu)          | #6 key, #14 lấy nhóm mục tiêu          |
| 16/12, 18:00 | #12 test injection         | #11 xong, #10 agent ổn định (bắt đầu) | #7 job eval, bật `eval` bắt buộc       |
| 16/12, 22:00 | #13 test hai bước xác nhận | #8 PR bị chặn, #10 xong               | #18 nhập sở thích                      |
| 17/12, 12:00 | #9 chạy 3 lần              | #20 red-team                          | #19 red-team                           |
| 17/12, 14:00 | #21 red-team               | #14 kiểm tra chéo                     | #14 kiểm tra chéo                      |
| 17/12, 17:00 | #16 thử tấn công trên web  | AI-LOG, bằng chứng (#17)              | #16 deploy (15:00), #15 PA4.md (16:00) |
| 17/12, 18:00 | AI-LOG, bằng chứng (#17)   | AI-LOG, bằng chứng (#17)              | #17 bản tự chấm                        |
| 17/12, 20:00 |                            |                                       | #17 tag, ZIP, nộp                      |

- Request injection (#5) phải merge **trước** code xử lý nó (#12).
- `backend/src/agent/index.js` do Nghi Văn giữ. Ninh cần sửa cho #12 thì báo trước.
- Từ lúc Ninh bắt đầu #9, không ai sửa agent nữa.

## Phụ thuộc

GitHub cũng hiện quan hệ này ở mục **Blocked by** của từng issue.

| Issue                 | Phải chờ                         |
| --------------------- | -------------------------------- |
| #5, #6, #11, #13, #18 | Không chờ, làm được ngay         |
| #14 red-team          | Tên nhóm mục tiêu trên Classroom |
| #19, #20, #21         | Phần chuẩn bị trong #14          |
| #7 job eval           | #5, #6                           |
| #8 PR bị chặn         | #7                               |
| #10 agent ổn định     | #6, chỉ phần chạy model thật     |
| #12 test injection    | #5                               |
| #9 chạy 3 lần         | #8, #10, #11, #12                |
| #15 PA4.md            | #8, #9, #10, #14                 |
| #16 deploy            | #8, #10, #11, #12, #13, #18      |
| #17 nộp bài           | #9, #14, #15, #16                |

Đường dài nhất: **#5 → #7 → #8 → #9 → #15 → #17**. Trễ một task ở đây là trễ cả nhóm.

## Cách dùng board

| Cột         | Khi nào                                         |
| ----------- | ----------------------------------------------- |
| Backlog     | Còn chờ task khác                               |
| Ready       | Làm được ngay                                   |
| In Progress | Đang làm. Tự kéo task của mình sang khi bắt đầu |
| In Review   | Đã mở PR                                        |
| Testing     | Đang kiểm tra lại theo mục Acceptance Criteria  |
| Done        | Đã merge, issue đã đóng                         |

Task phải chờ đã xong thì người làm task sau kéo task của mình từ Backlog sang Ready.

## Quy tắc nhánh

1. **Mỗi issue một nhánh**, tạo từ `main` mới nhất. Tên: `pa4/<số issue>-<mô tả ngắn>`, chữ thường,
   không dấu, nối bằng `-`. Ví dụ `pa4/7-ci-eval-gate`. Sửa tài liệu không có issue: `pa4/docs-<mô tả>`.
   Issue làm chung thì mỗi người một nhánh, thêm tên ở cuối, ví dụ `pa4/17-submission-ninh`.
2. **Không push thẳng vào `main`.** Mọi thay đổi vào bằng PR, check bắt buộc phải xanh.
3. Trước khi push: chạy `npm run check`.
4. Mô tả PR ghi `Closes #<số issue>` để issue tự đóng khi merge. PR nhỏ, mỗi PR một phần.
   Issue làm chung: các PR đầu ghi `Refs #<số issue>`, chỉ PR cuối ghi `Closes`.
5. Merge bằng **Create a merge commit**. Không squash, rebase hay force-push nhánh đã push:
   rubric không tính lịch sử bị dựng lại làm bằng chứng.
6. `main` có thay đổi mới thì merge `main` vào nhánh của mình, rồi mới merge PR.
7. Test, hoặc request eval, nằm ở commit **trước hoặc cùng** commit với code xử lý nó.
8. Không commit `.env`, `marking.env` hay key. Không dời tag `pa2`, `pa3`.

```sh
git switch main && git pull --ff-only
git switch -c pa4/7-ci-eval-gate
# sửa, thêm test
npm run check
git push -u origin pa4/7-ci-eval-gate
gh pr create --base main
```

## Quy tắc commit

Ở PA3 nhóm chỉ tự chấm 3/5 phần commit, vì vài commit gộp nhiều phần. PA4 làm như sau:

1. **Một commit một việc.** Nếu phải viết chữ "and" giữa hai việc khác nhau thì tách ra.
2. Mẫu: `<loại>(<phần>): <làm gì>`, tiếng Anh, ngắn. Loại: `test`, `fix`, `feat`, `ci`, `docs`.
3. **Thứ tự trong một nhánh:** contract nếu có → test đang đỏ → code làm test xanh → tài liệu và AI-LOG.
4. Không sửa test trong commit làm nó xanh. Cần đổi test thì commit riêng và nói lý do.
5. Không gom việc cả ngày vào một commit. Xong phần nào commit phần đó, đúng lúc làm.
6. Chỉ commit test đỏ ở giữa nhánh. Commit cuối của PR phải xanh.

| Nên                                                          | Không nên                              |
| ------------------------------------------------------------ | -------------------------------------- |
| `test(plans): refuse Save from outsiders`                    | `update pa4`                           |
| `fix(agent): build a simple valid plan when the model fails` | `fix agent, add tests and update docs` |
