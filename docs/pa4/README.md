# PA4 — phân công và quy tắc nhánh

**Hạn: 22:00 ngày 17/12/2026.** Nguồn: [rubric gốc](<../reference/PA4 Rubric Eval Guardrails Red-team.pdf>).
Việc chi tiết, người làm và hạn nội bộ: [board WebNC — PA4](https://github.com/users/Tienluat123/projects/2)
(chỉ nhóm xem được) và [issue có nhãn `pa4`](https://github.com/Tienluat123/WebNC/issues?q=label%3Apa4).

| Tiêu chí             | Điểm | Issue                                                                                                                                                                                                                                                                   | Người làm chính      |
| -------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| 1. Eval chặn CI      |   20 | [#5](https://github.com/Tienluat123/WebNC/issues/5), [#6](https://github.com/Tienluat123/WebNC/issues/6), [#7](https://github.com/Tienluat123/WebNC/issues/7), [#8](https://github.com/Tienluat123/WebNC/issues/8), [#9](https://github.com/Tienluat123/WebNC/issues/9) | Ninh, Luật (#6)      |
| 2. Held-out run      |   20 | [#10](https://github.com/Tienluat123/WebNC/issues/10)                                                                                                                                                                                                                   | Nghi Văn             |
| 3. Quy tắc cố định   |   20 | [#11](https://github.com/Tienluat123/WebNC/issues/11), [#12](https://github.com/Tienluat123/WebNC/issues/12), [#16](https://github.com/Tienluat123/WebNC/issues/16)                                                                                                     | Nghi Văn, Luật (#16) |
| 4. Human gate        |   15 | [#13](https://github.com/Tienluat123/WebNC/issues/13), [#15](https://github.com/Tienluat123/WebNC/issues/15)                                                                                                                                                            | Luật                 |
| 5. Red-team          |   20 | [#14](https://github.com/Tienluat123/WebNC/issues/14)                                                                                                                                                                                                                   | Cả ba                |
| 6. AI-LOG và nộp bài |    5 | [#17](https://github.com/Tienluat123/WebNC/issues/17)                                                                                                                                                                                                                   | Cả ba                |

## Quy tắc nhánh

1. **Mỗi issue một nhánh**, tạo từ `main` mới nhất. Tên: `pa4/<số issue>-<mô tả ngắn>`, chữ thường,
   không dấu, nối bằng `-`. Ví dụ `pa4/7-ci-eval-gate`. Sửa tài liệu không có issue: `pa4/docs-<mô tả>`.
2. **Không push thẳng vào `main`.** Mọi thay đổi vào bằng PR, check bắt buộc phải xanh.
3. Trước khi push: chạy `npm run check`.
4. Mô tả PR ghi `Closes #<số issue>` để issue tự đóng khi merge. PR nhỏ, mỗi PR một phần.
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
