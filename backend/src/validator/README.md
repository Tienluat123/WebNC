# Validator backend — phần Luật

Kiểm tra schema trước, rồi áp dụng 5 rule của rubric. Dùng chung cho tool
`validate_plan` và lần kiểm tra cuối khi Save. Xem phân công ở
[docs/pa3/TASKS.md](../../../docs/pa3/TASKS.md).

## Cách đọc

Bắt đầu từ [index.js](index.js), theo năm comment đánh số:
schema → đọc nhóm/place → kiểm tra từng stop → kiểm tra budget → trả kết quả.

| File                   | Trách nhiệm                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `existence.js`         | Place/menu đã checked; món thuộc place; alias thuộc nhóm; mỗi thành viên chọn ≥1 món ở mọi điểm dừng (`NO_ITEM` của eval). |
| `opening-hours.js`     | Toàn bộ stop nằm trong ca mở cửa đúng weekday.                                                                             |
| `travel-gap.js`        | Lịch đúng thứ tự, trong khung ngày và đủ thời gian đi từ matrix.                                                           |
| `budget.js`            | Gọi cost backend, so từng người với cap thấp nhất và tổng với ngân sách.                                                   |
| `rain.js`              | Kiểm tra mọi giờ dự báo trùng stop ngoài trời; chặn mưa >60%.                                                              |
| `time.js`, `errors.js` | Ngày/giờ dùng chung và lỗi khi không thể kiểm tra dữ liệu.                                                                 |

Ví dụ: A kết thúc 10:00, matrix A → B là 20 phút. B bắt đầu 10:15 thì vi phạm
`travel-gap`; bắt đầu 10:20 thì đủ. Các rule khác vẫn kiểm tra B độc lập.

## Ghép module

```js
const validatePlan = createPlanValidator({
  dataReader,
  computeCost,
  now: Date.now,
});
const result = await validatePlan(plan, authenticatedSession);
// { valid: boolean, violations: [{ rule, detail }] }
```

Import `createPlanValidator` từ `./validator/index.js`. Session do backend xác
thực; plan không nhận giá, tổng tiền hay danh tính từ model/client. Hàm cost của
Ninh trả `{ currency, totalVnd, perMember }`, mỗi alias nhóm có đúng một amount;
tổng các amount phải khớp total. Validator đối chiếu caps, không viết lại thuật
toán tính tiền. Mỗi lần gọi đều đọc lại caps và tính lại cost.

[Plans service](../plans/README.md) gọi validator cho review và Save. Lỗi schema
ném `SchemaValidationError`; vi phạm rule trả `valid: false`; lỗi dữ liệu phụ
thuộc ném `ValidatorDependencyError`. Save không được chia sẻ nếu kiểm tra lỗi.

## Quy ước và điểm cần thống nhất

- Menu 1–8 món/vé đã checked. Reader/schema data lớp do Nghi Văn phụ trách.
- Giờ mở `17:00–26:00` là `{ startMinute: 1020, endMinute: 1560 }` thuộc ngày bắt
  đầu mở. Validator kiểm tra cả phần kéo từ hôm trước, kể cả Chủ nhật → thứ Hai.
  Được rời lúc đóng cửa; không được đi xuyên qua ca nghỉ.
- Plan hiện dùng ngày dân sự (start <1440, end ≤1440). Stop qua nửa đêm cần được
  biểu diễn trên hai ngày theo schema hiện có.
- **Ngoài yêu cầu được nêu trực tiếp:** bản hiện tại từ chối outdoor ngoài 7 ngày
  tới hoặc thiếu forecast hợp lệ. Đây là lựa chọn kỹ thuật mình đã thêm, chưa
  phải quyết định chung của nhóm. Lần dọn này giữ nguyên hành vi và tests đó.

## Tests của Luật

[backend/test/validator/](../../test/validator/) chia theo rule;
`index.test.js` kiểm tra luồng ghép. [Fixture](../../test/fixtures/validator.js)
chỉ cung cấp data/cost giả, không gọi model hay triển khai cost của Ninh.
Chạy `node --test 'backend/test/validator/*.test.js'` hoặc `npm run check`.
