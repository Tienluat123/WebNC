# Draft → confirm → review → Save

Đọc [service.js](service.js) để xem luồng; mỗi hàm tương ứng một thao tác API.
Contract đầy đủ: [docs/contract/plans.md](../../../docs/contract/plans.md).

| File                     | Việc làm                                                                  |
| ------------------------ | ------------------------------------------------------------------------- |
| `routes.js`              | Xác thực bearer, đọc request, gọi service, chuyển lỗi thành problem JSON. |
| `schemas.js`, `types.ts` | Shape của body và bản ghi; dùng lại schema `Plan`.                        |
| `service.js`             | Quyền đọc draft, chuyển bước, revision và Save lặp.                       |
| `review.js`              | Kiểm tra pin/selection và gọi validator, lấy đúng cost đã được kiểm tra.  |
| `views.js`               | Bỏ creator/group ID; chỉ chia sẻ lịch/tiền sau Save.                      |

Luồng client, với base `/groups/:groupId/plans`:

1. `POST` với 8–12 candidate IDs → draft `candidates`, revision 1.
2. `PATCH /:id/candidates` để remove/pin → revision tăng.
3. Người dùng xác nhận: `POST /:id/confirm` → `confirmed`.
4. Agent/manual gửi `PUT /:id/schedule` → `review`, gồm lịch, tiền và vi phạm.
   Mọi sửa tay cũng đi qua bước này để người dùng thấy lại chi phí.
5. Người dùng bấm Save: `POST /:id/save` với revision vừa review. Backend đọc lại
   dữ liệu và chạy validator trước khi lưu/chia sẻ. Request cũ trả 409.

Ví dụ: người dùng đang review revision 4. Một lần sửa tay tạo revision 5; request
Save revision 4 không thể lưu đè lên revision 5. Hai Save cùng revision hợp lệ
trả cùng một lịch; DB chỉ tạo một dòng `plans`.

## Ghép với Nghi Văn và Ninh

```js
import { createBackend } from '../bootstrap.js';

const { app } = createBackend({
  dataReader, // Reader thật: phải dùng nhóm/caps từ DB hiện tại.
  planner: {
    verifyToken, // Nghi Văn: token → { userId } hoặc null.
    computeCost, // Ninh: (plan, session) → Cost; tiền tính bằng code.
    store, // Nghi Văn: adapter DB theo interface PlansStore trong types.ts.
  },
});
```

Không có user/cost/store mặc định để giả lập một luồng đăng nhập thành công.
Chưa inject dependencies thì API trả 401/503; `npm run dev` của nền chung vẫn chỉ
chạy phần mock hiện có. Adapter và auth/cost thật cần được ghép sau, không có
model call thật trong tests. [UI hai confirmation](../../../frontend/src/features/planner/README.md)
đã có component nhận session/nhóm và callback scheduler để nối với các module thật.

DB/schema/RLS thuộc phần Nghi Văn. Adapter cần thực hiện ba hàm trong `PlansStore`:
`create`, `get`, `compareAndSwap`. Việc đổi draft thành saved và tạo lịch cuối phải
nguyên tử, tránh hai request tạo hai lịch. Đây là yêu cầu khi ghép, chưa phải bằng
chứng lưu thật trong DB. Không có migration/RPC riêng trong thay đổi này.

Tests HTTP của Luật: `backend/test/contract/plans-*.test.js`. Kho memory chỉ nằm
trong fixture tests, không phải storage mặc định của app.
