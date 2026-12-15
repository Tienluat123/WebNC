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
  planner: {
    computeCost, // Ninh: (plan, session) => Cost; backend code only.
  },
});
```

Auth và store được nối mặc định từ biến Supabase và `DATABASE_URL` trong `.env`.
`plans/postgres-store.js` lưu draft; compare-and-swap và insert lịch cuối dùng
cùng một transaction. Migrations nằm trong `supabase/migrations/`; browser không
được ghi trực tiếp bảng để bỏ qua Save validation.

Ninh's cost function is wired by default. `POST /:id/generate` invokes the backend
agent only after candidate confirmation; it returns a private review or limited
preview. `GEMINI_API_KEY` is required for generation, while manual review/Save
works without it. Both flows use the same validator and PostgreSQL Save gate.
The UI receives its authenticated group/session from the Groups tab.

Tests HTTP của Luật: `backend/test/contract/plans-*.test.js`. Kho memory chỉ nằm
trong fixture tests, không phải storage mặc định của app. Bằng chứng PostgreSQL
thật (rollback, Save đồng thời, restart) nằm trong `docs/pa3/AI-LOG.md`.
