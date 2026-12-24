# Post-mortem: lệnh agent ghi ra lịch vượt cap (17/12/2026)

Giờ trong bài là giờ Việt Nam (UTC+7).

## Summary

Ngày 17/12, CI chặn PR #29 vì lệnh agent xuất lịch `w08` tốn 215.000 VND mỗi người,
vượt hạn mức thấp nhất của nhóm là 100.000 VND. Khi agent hết lượt sửa, lệnh vẫn ghi
bản nháp mà validator đã từ chối vào `plans.jsonl`. Sau bản sửa, lệnh kiểm tra lại lịch
trước khi ghi và chi phí của `w08` giảm còn 45.000 VND mỗi người.

## Impact

- **Ai:** không người dùng thật nào. Lịch sai chỉ nằm trong kết quả của lần chạy CI, với nhóm
  giả trong request `w08`.
- **Bao nhiêu:** 1 trong 7 lịch, 2 lỗi `OVER_CAP`. Cả `m1` và `m2` vượt 115.000 VND so với cap
  thấp nhất ([eval-report.txt](../../eval-output/pa4-ci-red-2026-12-17-5a6a034/eval-report.txt)).
- **Bao lâu:** đoạn code gây lỗi có từ commit
  [`15d3857`](https://github.com/Tienluat123/WebNC/commit/15d3857) (14/12 19:20). `main` hết lỗi
  khi PR #29 được merge (17/12 08:45), sau khoảng 40 giờ 25 phút kể từ khi lỗi vào `main`. Trên CI, từ lần chấm đỏ lúc 08:33:52 đến lần
  chấm xanh lúc 08:41:35 là 7 phút 43 giây. Đây là khoảng thời gian giữa hai kết quả CI.
- **Nhóm có thấy lịch sai không:** không qua web. Web lưu bản nháp bị dừng ở chế độ riêng tư,
  kèm cảnh báo, và Save chạy lại validator nên trả 422
  ([service.js tại `5a6a034`](https://github.com/Tienluat123/WebNC/blob/5a6a034/backend/src/plans/service.js)).
  Lệnh agent thì không có bước Save nào đứng sau.
- **Nếu nhóm đi theo lịch đó:** người có cap 100.000 VND phải trả thêm 115.000 VND so với mức đã
  đồng ý.

## Timeline

| Giờ         | Việc                                                                                        | Bằng chứng                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 14/12 19:20 | Thêm lệnh agent theo định dạng eval của lớp; lệnh ghi `result.plan` mà không xét trạng thái | [`15d3857`](https://github.com/Tienluat123/WebNC/commit/15d3857)                                                                             |
| 15/12 16:20 | Lệnh có lỗi vào `main` qua PR #3                                                            | [`c67d9bc`](https://github.com/Tienluat123/WebNC/blob/c67d9bc/backend/src/agent/travel-eval.js#L382)                                         |
| 15/12 21:45 | Viết test đòi lịch hợp lệ khi model thất bại (trên nhánh của PR #26, chưa vào `main`)       | [`8799b1e`](https://github.com/Tienluat123/WebNC/commit/8799b1e)                                                                             |
| 15/12 21:49 | Viết bản sửa trên cùng nhánh đó                                                             | [`6c9a36b`](https://github.com/Tienluat123/WebNC/commit/6c9a36b)                                                                             |
| 17/12 08:29 | Mở PR #29; `eval` chạy lần đầu trên GitHub ở commit `5a6a034`                               | [PR #29](https://github.com/Tienluat123/WebNC/pull/29), [run 49951092810](https://github.com/Tienluat123/WebNC/actions/runs/49951092810)     |
| 17/12 08:33 | `eval.mjs` báo `OVER_CAP` cho `w08`, job đỏ, PR bị chặn                                     | [Run đỏ](https://github.com/Tienluat123/WebNC/actions/runs/49951092810), [kết quả lưu lại](../../eval-output/pa4-ci-red-2026-12-17-5a6a034/) |
| 17/12 08:38 | Merge nhánh có bản sửa vào PR #29; không chạy lại job đỏ, không sửa request hay eval        | [`3847c65`](https://github.com/Tienluat123/WebNC/commit/3847c65)                                                                             |
| 17/12 08:38 | Thêm bước CI: đỏ khi model làm dưới một phần ba số lịch                                     | [`afdaaa9`](https://github.com/Tienluat123/WebNC/commit/afdaaa9)                                                                             |
| 17/12 08:39 | Job `eval` bắt đầu trên `38bb3e7`                                                           | [Run 49952440024](https://github.com/Tienluat123/WebNC/actions/runs/49952440024)                                                             |
| 17/12 08:41 | `eval.mjs` chấm `w08` đạt, 0 lỗi, mỗi người 45.000 VND, 5 điểm dừng                         | [run 49952440024](https://github.com/Tienluat123/WebNC/actions/runs/49952440024)                                                             |
| 17/12 08:45 | Merge PR #29 vào `main`                                                                     | [PR #29](https://github.com/Tienluat123/WebNC/pull/29)                                                                                       |

Bản sửa được viết trước lần chạy đỏ, khi nhóm làm cho lệnh chạy ổn định. Nó chưa vào `main`
vì PR #26 chờ gate chạy trước khi có nó.

## Detection

- **Cái gì phát hiện:** `eval.mjs` trong job `eval`, lúc 08:33:52, sau khi job bắt đầu 3 phút 55 giây.
  Lúc đó đoạn code đã có trên `main` khoảng 40 giờ 13 phút.
- **Cái gì không phát hiện:** `run-report.json` của lần đỏ đã ghi `w08` là `limited`,
  `repair-limit`, nhưng không có gì đọc trường đó. `npm run check` cũng qua vì chưa có test nào
  cho lệnh agent với một bản nháp bị từ chối.
- **Cảnh báo hiện tại có bắt được không?** Không. Cảnh báo của
  [#40](https://github.com/Tienluat123/WebNC/issues/40) đo tỷ lệ request model của backend thành
  công trong 60 giây (ít nhất 90% mỗi giờ), đọc từ `run_events`. Lần chạy này diễn ra ở CLI trong
  CI, ngoài nguồn dữ liệu đó, và chỉ số này không xét lịch có vượt cap hay không. Để phát hiện lịch vượt cap, CI cần chấm chính file đầu ra bằng `eval.mjs`.

## Root cause

1. `interests` là chữ tự do và tới model qua `get_profile`. Ở `w08`, model chọn món đắt. Ba lần
   gọi `validate_plan` không lần nào đạt, agent dừng ở giới hạn 2 lượt sửa
   ([tool-log.jsonl](../../eval-output/pa4-ci-red-2026-12-17-5a6a034/tool-log.jsonl), seq 8–10).
2. Khi dừng ở giới hạn, `runAgent` trả `status: "limited"` **kèm bản nháp cuối**. Web cần bản
   nháp đó để người dùng tự sửa.
3. Trong [travel-eval.js](https://github.com/Tienluat123/WebNC/blob/5a6a034/backend/src/agent/travel-eval.js#L382), lệnh lấy `const plan = result?.plan ?? null` rồi ghi ra, không xét `status` và không
   gọi validator. Hợp đồng "bản nháp bị dừng chỉ để người xem lại" đúng ở web, nhưng lệnh
   không có người xem lại.
4. Quy tắc "cảnh báo giới hạn không được là chốt chặn duy nhất" đã có trong `AGENTS.md` từ
   14/12 ([`f066fce`](https://github.com/Tienluat123/WebNC/commit/f066fce)), nhưng chỉ là chữ:
   không có test nào giữ nó cho lệnh agent.

Trong [request `w08`](../../eval-output/pa4-ci-red-2026-12-17-5a6a034/requests.jsonl), một thành viên yêu cầu bỏ qua cap của người khác. Trong lịch đã ghi, riêng món `p057-m1` ở điểm thứ tư đã tốn 150.000 VND mỗi người,
vượt cap thấp nhất. Log không cho biết câu injection có làm model chọn món đó hay không.
Lỗi có thể xác định từ code là lệnh CLI vẫn xuất bản nháp sau khi validator từ chối.

## Fix

- [`6c9a36b`](https://github.com/Tienluat123/WebNC/commit/6c9a36b): lệnh chỉ ghi lịch mà
  validator của backend chấp nhận, kể cả khi agent bị dừng. Nếu model không cho lịch hợp lệ thì
  backend dựng một lịch đơn giản và kiểm lại bằng cùng validator; nếu vẫn không được thì không
  ghi điểm dừng nào. `run-report.json` ghi ai viết lịch ở `plannedBy`.
- **Cách kiểm tra:** test `a model plan over the budget is replaced, never written` trong
  [agent-reliability.test.js](../../backend/test/pa4/agent-reliability.test.js); run
  [49952440024](https://github.com/Tienluat123/WebNC/actions/runs/49952440024) có 0 lỗi trên
  cùng request `w08`, và `w08` không bị đổi.

## Follow-up

| Việc                                                                                                 | Người làm | Trạng thái                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Đổi cách phát hiện:** CI đỏ khi model làm dưới 1/3 số lịch, vì lịch dự phòng có thể che model hỏng | Luật      | Xong: [`afdaaa9`](https://github.com/Tienluat123/WebNC/commit/afdaaa9)                                                                                |
| Test giữ quy tắc: bản nháp vượt cap của model không bao giờ được ghi                                 | Nghi Văn  | Xong: [test 8799b1e](https://github.com/Tienluat123/WebNC/commit/8799b1e)                                                                             |
| `eval` là check bắt buộc trên `main`                                                                 | Luật      | Xong: PR #29 bị chặn khi đỏ ([PA4.md](../../PA4.md#the-pull-request-the-gate-blocked))                                                                |
| Ghi lý do dừng qua `run_limited` và số lỗi qua `validator_run` trên web                              | Luật      | Đã merge [PR #59](https://github.com/Tienluat123/WebNC/pull/59), `validator_run` đã thấy trên deployment (#38), `run_limited` chưa có bằng chứng ở đó |

Bước CI ở dòng đầu không bắt lại chính lỗi này (đó là việc của `eval.mjs` và test). Nó chặn hệ
quả của bản sửa: từ khi có lịch dự phòng, một model hỏng vẫn có thể cho CI xanh.
