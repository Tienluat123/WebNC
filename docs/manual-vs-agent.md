# So sánh AI với làm tay (#48)

**Trạng thái: chưa có kết quả.** Mười request và cách đo được chốt trước khi chạy. Chưa có
lượt nào được ghi, nên tài liệu này chưa đưa ra kết luận.

Câu hỏi: AI có giúp lưu một lịch không vi phạm trong **không quá nửa** thời gian làm tay không?

## Mười request

Nhóm tự viết, dựa trên dạng request của dev set. Ngày đi nằm trong 25–30/12/2026 vì web chỉ
có dự báo mưa cho 7 ngày.

| Nhóm | Số người | Tổng ngân sách | Hạn mức từng người   | Sở thích                                                        |
| ---- | -------- | -------------- | -------------------- | --------------------------------------------------------------- |
| A    | 1        | 500.000 đ      | 500.000 đ            | Bảo tàng, Lịch sử                                               |
| B    | 2        | 1.000.000 đ    | 400.000 đ; 500.000 đ | Người 1: Cà phê, Nghệ thuật. Người 2: Món ăn đường phố, Mua sắm |

| Request | Nhóm | Ngày           | Giờ         | Điểm bắt đầu                                  | Số điểm tối thiểu mỗi ngày | Thứ tự   |
| ------- | ---- | -------------- | ----------- | --------------------------------------------- | -------------------------: | -------- |
| s01     | A    | 26/12          | 09:00–17:00 | Bưu điện Trung tâm Sài Gòn (p014)             |                          3 | AI → tay |
| s02     | A    | 25/12          | 13:00–21:00 | Phố đi bộ Nguyễn Huệ (p017)                   |                          3 | Tay → AI |
| s03     | A    | 27/12          | 08:00–12:00 | Hồ Con Rùa (Công trường Quốc tế) (p020)       |                          2 | AI → tay |
| s04     | A    | 28/12          | 08:00–18:00 | Bảo tàng Thành phố Hồ Chí Minh (p004)         |                          3 | Tay → AI |
| s05     | A    | 29/12          | 17:00–22:30 | Phố đi bộ Nguyễn Huệ (p017)                   |                          3 | AI → tay |
| s06     | B    | 26/12          | 08:30–20:00 | Dinh Độc Lập (p013)                           |                          3 | Tay → AI |
| s07     | B    | 27/12          | 10:00–19:00 | Chợ Bến Thành (p079)                          |                          3 | AI → tay |
| s08     | B    | 26/12 và 27/12 | 08:30–19:00 | Dinh Độc Lập (p013)                           |                          3 | Tay → AI |
| s09     | B    | 30/12          | 07:30–11:30 | Chùa Bà Thiên Hậu (Tuệ Thành Hội Quán) (p030) |                          2 | AI → tay |
| s10     | B    | 28/12          | 13:00–22:00 | Phố ẩm thực Vĩnh Khánh (p099)                 |                          3 | Tay → AI |

Request lẻ làm AI trước, request chẵn làm tay trước, để việc đã biết request không luôn có lợi
cho cùng một cách làm. Bản máy đọc: [requests.json](study/requests.json).

## Cách chạy

**Chuẩn bị một lần:** tạo nhóm A và nhóm B mới trên web, không dùng nhóm của tài khoản chấm
điểm. Đặt đúng ngân sách, hạn mức và sở thích như bảng trên. Giữ nguyên trong cả buổi.

**Mỗi lượt**, một người làm liền một mạch trên [web thật](https://ai-travel-planner-pa3.onrender.com):

1. Chọn đúng nhóm, vào **Lập lịch**. Đồng hồ trong log chạy từ lúc bấm **Gợi ý bằng AI** hoặc
   **Tự xếp lịch**, nên hãy đọc request trước khi bấm.
2. Nhập đúng ngày, giờ và điểm bắt đầu. Không dùng bộ lọc thêm.
3. Lượt AI: duyệt điểm, để AI xếp lịch, chỉ sửa nếu cần để lưu được. Lượt tay: tự chọn điểm và
   xếp lịch, không chép từ lượt AI của cùng request.
4. Đủ số điểm tối thiểu rồi bấm **Lưu**. Chép **Mã lần lập lịch** vào `docs/study/runs.json`.

**Quy tắc:** không chọn lại lượt đẹp hơn. Lượt bị lỗi hoặc bỏ dở vẫn phải ghi ở mục Lượt hỏng,
kèm mã và lý do, rồi mới chạy lại. `seen` ghi người làm đã thấy request trước lượt đầu chưa.

## Cách tính

```text
node --env-file=.env scripts/study-report.mjs docs/study/runs.json
```

Script chỉ đọc `run_events`, đo từ `request_opened` tới `plan_saved` đầu tiên, ghi các dòng log
thô vào `docs/study/events.jsonl` và in bảng kết quả. Nó từ chối lượt chưa lưu, sai chế độ hoặc
bị dùng hai lần. Thời gian gồm cả lúc người dùng đọc và thao tác, không chỉ thời gian model chạy.

## Kết quả

Chưa có.

## Lượt hỏng

Chưa có.

## AI thua ở đâu

Chưa có.
