# PA3 — format dùng chung (nội bộ v1)

Dùng [types.ts](types.ts), [schemas.js](schemas.js) và [validate.js](validate.js).
Đây là nền để phát triển, chưa phải format data/CLI/eval của lớp.

| Phần việc                          | Dùng lại                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Nghi Văn: data/search/groups       | `Dataset`, `DataReader`, `SessionContext`; `createMockDataReader()` ở [data/mock.js](../data/mock.js) |
| Ninh: tools/agent/cost/CLI         | `toolSchemas`, `parseToolArgs`, `parseToolResult`, `Plan`, `Cost`                                     |
| Luật: validator/confirmations/Save | `parsePlan`, `Plan`, `ValidationResult`; [validator](../validator/README.md) nhận cost của Ninh       |

## Quy ước

- ID chuỗi; tiền số nguyên VND, không ép chuỗi thành số hay tự thêm field mặc định.
- Ngày `YYYY-MM-DD`; giờ `Asia/Ho_Chi_Minh`. `startMinute`/`endMinute` tính từ
  00:00: 480 = 08:00. Lịch dừng trong ngày (kết thúc ≤1440); giờ đóng cửa
  có thể qua đêm đến 2880, vẫn thuộc ngày mở cửa (1560 = 26:00).
  Weekday: thứ Hai=1, Chủ nhật=7.
- `openingHours` đủ 7 ngày đúng thứ tự; `intervals: []` là đóng cửa, nhiều intervals
  là nhiều ca mở cửa. Mỗi menu có 1–8 items (product owner: ≥1 món là đủ để đưa vào lịch).
- Plan chỉ có ngày, điểm xuất phát, địa điểm, giờ và item/số lượng theo `memberRef`.
  Giá/caps lấy lại từ backend; model không cung cấp tổng tiền, user/group hay trạng thái Save.
- `memberRef` là alias từ profile của nhóm hiện tại, dùng phân bổ món; không dùng alias
  để chọn tài khoản/nhóm đọc dữ liệu. Backend phải kiểm tra alias thuộc session khi tính tiền.
- Auth phải xác thực trước rồi truyền `SessionContext` riêng cho tools. Mock context
  chỉ dùng dev/tests. `getGroup()` là dữ liệu backend; model chỉ nhận profile đã bỏ user ID,
  group ID, tên và email. Các tool args từ chối mọi field ngoài schema.

## Bảy tools

| Tool              | Args                                                             | Result                                                                |
| ----------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| `get_profile`     | `{ member: 'self' }`                                             | Members: alias, interests, visitedPlaceIds                            |
| `search_places`   | type/district/priceLevel tùy chọn; date và atMinute phải cùng có | datasetVersion + places, không có menu hay nhóm                       |
| `get_menu`        | placeId                                                          | placeId, ticketPriceVnd, items                                        |
| `get_travel_time` | fromPlaceId, toPlaceId                                           | minutes từ matrix                                                     |
| `get_weather`     | date                                                             | forecastIssuedAt, hourly rain %, publicHolidays                       |
| `compute_cost`    | plan                                                             | currency=VND, totalVnd, perMember                                     |
| `validate_plan`   | plan                                                             | valid, violations theo existence/opening-hours/travel-gap/budget/rain |

Chạy `parseToolArgs(name, args)` trước khi thực thi tool và `parseToolResult(name, result)`
trước khi gửi kết quả cho model. Lỗi schema có code `INVALID_SCHEMA` và danh sách
path/keyword; lỗi data reader có code cụ thể, không tự bịa dữ liệu thiếu.
`member: 'self'` là dấu hiệu cố định cho session hiện tại để khớp định dạng tool
log của eval. Nó không chọn thành viên: `get_profile` luôn đọc nhóm từ
`SessionContext` đã xác thực và từ chối mọi giá trị `member` khác.

[Mock](../data/mock/dataset.js): 12 nơi, 2 ca/ngày, một ca đóng Chủ nhật, matrix có
`mock-start`, forecast cố định 01–07/12/2026 (02/12 lúc 15:00 mưa 80%), 4 người khác caps
và một plan mẫu. Menu mock là đồ ăn/uống; `ticketPriceVnd` chỉ để hiển thị, không cộng vào
chi phí (chi phí chỉ là các món được chọn).

Class menu items retain optional `kind` (`ticket`, `food`, `drink`, `service`)
inside the reader and `get_menu` tool. As in the class `eval.mjs`, a stop costs
only the items chosen: the entry ticket is a menu item of kind `ticket` (0 VND
when free), `ticketPriceVnd` is never added on top, and every member chooses at
least one item at every stop.
The public place-detail menu keeps its existing id/name/price projection.

Schema chỉ kiểm tra cấu trúc; [5 rule validator](../validator/README.md) và
[API draft/confirm/Save](../plans/README.md) dùng reader, auth, store và hàm cost
được inject. The real implementations and UI are integrated. API mới phải ghi contract trong
`docs/contract/` trước khi nối UI. Giữ data/eval lớp nguyên byte, map qua adapter.

Data lớp có thêm metadata công khai tùy chọn: `location` (latitude/longitude và
precision `poi`/`street`), `address`, `typicalDurationMinutes`. Tool search có thể
trả các trường này; tool args và plan schema không đổi. UI dùng Places API để
lấy tọa độ và travel time, không import trực tiếp data JSON vào bundle.
