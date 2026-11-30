# PA3 — phân công task cho Văn, Ninh và Luật

Ngày lập: **30/11/2026**. Hạn thầy: **22:00 ngày 10/12/2026**.
Nguồn chấm: [rubric PA3](<../reference/PA3 Rubric LLM Prototype.pdf>),
đối chiếu [project brief](<../reference/AI Travel Planner Project Brief.pdf>), mục 3–7.
Điểm xuất phát và kiến trúc đề xuất: [kế hoạch chung](README.md).

Đây là phân công công việc, chưa phải biên bản các thành viên đã nhận việc hoặc
bằng chứng hoàn thành. Mã task, ngày trung gian, tên module và người review là
cách nhóm tổ chức; **thầy không bắt buộc đúng các tên/mốc này**.
Tất cả task bên dưới ban đầu ở trạng thái **chưa làm**.

## 1. Chốt trách nhiệm, tránh hai người cùng sửa một phần

| Thành viên                       | Sở hữu chính                                                                                             | Mục rubric liên quan                        | Người review chính                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| **Đặng Nghi Văn — 23127281**     | Dữ liệu, search/detail, auth/session, groups/invite/self-cap; UI shell/search/groups                     | #1: 20 điểm; cung cấp context/data cho #2–4 | Luật review quyền; Ninh review data adapter              |
| **Phạm Chí Bảo Ninh — 23127446** | Bảy tool wrappers, **compute_cost**, agent/limits/model/log, CLI và first eval                           | #2: 25 điểm; #5: 10 điểm                    | Luật review limits/cost; Văn review context/data         |
| **Nguyễn Tiến Luật — 23127221**  | Schema plan, năm rule validator, hai confirmation/private draft/Save; CI, tích hợp deployment và release | #3: 15 điểm; #4: 20 điểm                    | Văn review Save/quyền; Ninh review validator integration |
| **Cả ba**                        | Tests trước/cùng code, commit theo phần, AI-LOG có thật và nghiệm thu chéo                               | #6: 5 điểm; #7: 5 điểm                      | Review chéo, không tự đánh dấu done chỉ vì có file       |

Các con số là **điểm chấm sản phẩm toàn nhóm**, không phải điểm cá nhân.
Văn còn làm nền auth/storage/UI nên không xem tải việc của Văn chỉ là “20 điểm”.
**Ninh là người duy nhất viết phép tính tiền có thẩm quyền. Luật gọi lại cost service
đó trong validator/Save; không tạo một công thức tính tiền khác.**

## 2. Task chung phải chốt trước, không đợi đến gần hạn

| ID      | Người chịu trách nhiệm                     | Đầu ra cụ thể                                                                                                     | Hạn đề xuất               | Điều kiện xong                                                                                                            |
| ------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **G01** | Văn lấy nguồn; cả nhóm kiểm tra            | Bộ `travel-eval/README.md`, dataset/menu/matrix/weather/holidays và evaluator chính thức; version/nguồn/hash file | 01/12, 12:00              | Đọc được format thật; file gốc không đổi byte. Chưa có file thì ghi thiếu, không tự gắn nhãn fixtures PA2 là shared data. |
| **G02** | Luật điều phối; cả ba quyết định           | Ghi lựa chọn storage, auth/session, host và người giữ tài khoản; thống nhất đường dẫn module, DTO và API sẽ dùng  | 01/12, 18:00              | Mỗi lựa chọn có người thực hiện, cách test offline và điều kiện deploy. Chưa duyệt thì chưa mua dịch vụ hoặc đổi billing. |
| **G03** | Ninh làm việc với người giữ Gemini project | Xác nhận model/quota, nơi đặt backend secret, spending control và quyền chạy model thật                           | Trước N05; mục tiêu 04/12 | Không đưa key vào chat/repo/browser. Không lấy ảnh no-billing PA2 làm bằng chứng chi phí của agent PA3.                   |

G01 thiếu nguồn không làm dừng mọi việc: L01, V02 và việc chuẩn bị UI/auth vẫn
làm được. Nhưng adapter/evaluator/format JSONL chỉ được chốt sau khi có format.
Nếu shared data đã công bố thì phải dùng; fallback dữ liệu riêng chỉ áp dụng khi
bộ lớp phát hành muộn, cùng format và khai rõ trong PA3.md (rubric tr. 1).

## 3. Văn — data, search, accounts và groups

| ID / hạn               | Task và đầu ra bàn giao                                                                                                                                                                       | Nghiệm thu cụ thể                                                                                                                                                                                  | Phụ thuộc / rubric                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **V01 — 01/12**        | Hoàn thành G01; giữ nguyên bộ lớp, viết data loader/adapter; ghi version trong README. Đích dự kiến: module data/catalogue, không sửa file lớp                                                | Load được bộ phát hành; giữ mọi khoảng mở cửa theo weekday, menu/item IDs và matrix. Có test dữ liệu thiếu giờ/giá vé/menu bị loại khỏi candidates. Giá vé 0 hợp lệ khác với thiếu giá             | G01; #1 tr. 1–2; #5 tr. 4            |
| **V02 — 02/12**        | Storage đã chọn + accounts/session thật + profile interests/visited IDs; seed **4 tài khoản synthetic cùng một group** để demo. Bàn giao middleware/context resolver và repository interfaces | Đăng nhập được; request thiếu/giả session bị xử lý đúng contract; group được server kiểm tra membership. Persistence không mất hết khi restart. Không dùng Authorization giả của PA2 làm auth thật | G02; nền cho #1–4; hồ sơ tr. 6       |
| **V03 — 03/12, 12:00** | Search API và UI: type, district, price level, **mở tại thời điểm được chọn**; detail có menu. Giữ hành vi PA2 hoặc ghi contract change trước khi đổi                                         | Chọn một weekday khác hiện tại; thử nơi có hai ca mở cửa và nghỉ trưa. Chỗ đang nghỉ không được trả là mở. UI đọc data thật, không dùng 6 fixtures PA2 khi shared data đã có                       | V01; UI shell phối hợp L01; #1 tr. 2 |
| **V04 — 03/12, 22:00** | Group creation/invite link/join; group total; self-cap API và UI. Contract nêu rõ status khi sửa cap người khác                                                                               | A tạo nhóm, B join bằng link; A/B tự sửa cap mình; B gọi trực tiếp API sửa cap A bị từ chối đúng status đã ghi. Không chỉ ẩn nút trên UI. Membership/caps tồn tại qua reload/restart               | V02; #1 tr. 2                        |
| **V05 — 04/12**        | Hoàn thiện UI shell/search/detail/groups/profile; hiển thị credits **OpenStreetMap, Wikimedia, Open-Meteo**. Bàn giao read services cho Ninh và group/cap snapshot cho Luật                   | Search/detail/menu và group/caps chạy trên deployment thử; profile đưa cho tools chỉ có interests/visited data, không có tên/email. Có command build frontend thực                                 | V01–V04, L07; #1–2                   |

**Ranh giới với Ninh:** Văn sở hữu data/profile/group services; Ninh sở hữu các tool
wrappers gọi các services đó. Văn không tự tạo một agent hoặc một `get_profile`
thứ hai. Các file App/router/UI shell có một người tích hợp là Văn; Luật bàn giao
components confirmation/review để gắn vào shell.

## 4. Ninh — tools, cost, agent và CLI/eval

| ID / hạn           | Task và đầu ra bàn giao                                                                                                                                                                                         | Nghiệm thu cụ thể                                                                                                                                                                                                             | Phụ thuộc / rubric                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **N01 — 01/12**    | Sau G01/G02, chốt schemas/tool registry và call budget; thống nhất với Luật input/output candidates, confirmed selection và schedule. Đích dự kiến: agent/tools modules                                         | Đủ tên 7 tools; từng args có schema; identity/group chỉ từ context backend. Thiết kế không mặc định gọi menu 12 lần rồi vượt budget. Unknown fields hoặc identity do model giả mạo không được làm đổi context                 | G01/G02; #2 tr. 2, 5               |
| **N02 — 02/12**    | Viết tests rồi **compute_cost bằng code thuần**. Export một cost service dùng chung cho tool và Save/validator                                                                                                  | Giá/quantity lấy từ dữ liệu chuẩn; cá nhân và nhóm có chi tiết per-person + group total đúng cách đọc của evaluator. Không dùng tiền model/client tự cộng; fixtures kiểm tra VND/rounding theo format thực                    | G01, V01; Luật nhận output; #2, #4 |
| **N03 — 03–04/12** | Implement bảy wrappers: `get_profile`, `search_places`, `get_menu`, `get_travel_time`, `get_weather`, `compute_cost`, `validate_plan`. Tách commit từng tool; weather adapter hỗ trợ deployment và file offline | Args sai bị chặn trước khi gọi service; model không thể đổi user/group; profile không có tên/email; travel lấy matrix. Tool cost gọi N02, tool validate gọi L03. Unit dùng fake/repository fixture, không mạng                | V01/V02/V05, N02, L03; #2 tr. 2    |
| **N04 — 04/12**    | Tests ba limits **trước/cùng agent loop**; injected fake model/clock và deadline/abort                                                                                                                          | Không có repair thứ 3; tool thứ 13 không được thực thi; model treo bị chặn bởi 90s budget bằng fake time. Budget không reset ngầm khi resume/retry. Chạm limit trả best draft + red warning, không auto-share                 | N01/N03; #2 tr. 2; #6 tr. 4        |
| **N05 — 05–06/12** | Model adapter backend và fallback có giới hạn: tools lấy dữ liệu, model chấm 0–10 theo interests và reasoning, đề xuất **8–12 candidates**/khung ngày; xếp lịch sau confirm                                     | Có một real model call được duyệt và trace thật; không paste cả dataset/đọc DB ngoài tools; không lộ key hoặc tên/email. Lịch giữ pin, bỏ removed IDs. Schema model output trước validator. Real call không thuộc unit tests  | G03, N03/N04, L04; #2–3            |
| **N06 — 06/12**    | CLI dùng chung agent/cost/validator; nhận data folder + requests file, ghi `plans.jsonl` và `tool-log.jsonl`; ghi command thực trong README                                                                     | Chạy được ngoài UI. CLI đọc weather trong data folder, không gọi live forecast. Counter `toolCalls`/`seconds` khớp trace; không hand-write hay sửa output để hợp điểm                                                         | G01, N05, L03; #5 tr. 3–4, 5       |
| **N07 — 07/12**    | Chạy model thật qua CLI, commit run + report evaluator gốc; đo full-plan cost và ghi arithmetic trong README/AI-LOG                                                                                             | Dùng dev set nếu đã công bố; nếu chưa, ≥5 requests tự tạo trên shared data, có nhóm khác caps/ngày đóng cửa/outdoor. Re-score bằng `eval.mjs` gốc cho cùng kết quả. Cost cộng mọi model call/repair/retry; không reuse số PA2 | N06, G03; #2 và #5                 |

**Ranh giới với Luật:** Ninh không publish lịch từ agent. Kết quả agent là private
draft; Ninh bàn giao cho state/Save của Luật. `validate_plan` là wrapper mỏng quanh
validator Luật viết, không chứa một bộ rules riêng.

Từng tool có tests args/context; fake tests và real evidence run phải phân biệt
rõ. Model key do người giữ project cấu hình backend, không commit hoặc đưa cho thầy.
CLI batch ghi output để eval, không tự publish lịch vào group trên deployment.

## 5. Luật — validator, confirmations, Save và tích hợp

| ID / hạn                                | Task và đầu ra bàn giao                                                                                                                                   | Nghiệm thu cụ thể                                                                                                                                                                                                                             | Phụ thuộc / rubric                                                         |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **L01 — 01/12**                         | Harness: npm test nhận tests PA2 + PA3, CI có tag `pa3`; thống nhất scripts với README/AGENTS; bổ sung Never theo rubric tr. 5. Điều phối G02/interfaces  | Cùng bốn lệnh lint/format/typecheck/test trong local và CI; fake tests không cần key/mạng. Giữ 35 tests PA2, không âm thầm bỏ chúng. Frontend build script thống nhất với Văn                                                                 | Nền có thể làm ngay; #6, “What we run” tr. 5                               |
| **L02 — 02/12**                         | Plan/model-output schema và validator contract; liệt kê năm rule, input context và mã lỗi backend. Viết fixtures/tests đầu tiên trước/cùng implementation | JSON sai schema không vào domain validator. Không tin `valid`, cost hoặc group/member context do client/model gửi. Expected values và units bám data/eval; fixtures không sửa file lớp                                                        | G01/G02; #4 tr. 3                                                          |
| **L03a — 03/12**                        | Rule place/item existence                                                                                                                                 | Place bịa, item bịa hoặc item không thuộc place bị từ chối; response phân biệt rule, không sinh dữ liệu thay thế                                                                                                                              | V01/L02; #4                                                                |
| **L03b — 03/12**                        | Rule opening hours                                                                                                                                        | Đúng weekday, nghỉ trưa và nhiều khoảng mở cửa; cả stop phải nằm trong giờ hợp lệ. Có positive case, không chỉ reject tất cả                                                                                                                  | V01/L02; #4                                                                |
| **L03c — 04/12**                        | Rule motorbike travel gap                                                                                                                                 | Gap nhỏ hơn matrix bị từ chối; gap vừa đủ được nhận; thiếu route không bị coi là 0 phút                                                                                                                                                       | V01/L02; #4                                                                |
| **L03d — 04/12**                        | Rule amount/lowest cap/group total, gọi cost service N02                                                                                                  | Mỗi người trong cap thấp nhất của nhóm và cả nhóm trong group total; individual trong amount; không dùng client/model total. Nêu đúng spending rule theo evaluator                                                                            | N02, V04, L02; #4 tr. 3                                                    |
| **L03e — 04/12**                        | Rule weather                                                                                                                                              | Fixed fixture: outdoor ở giờ có rain >60% trong 7 ngày bị từ chối; indoor và boundary 60% được kiểm tra. Deployment nhận forecast thật qua adapter; CLI dùng file                                                                             | V01/L02 và fixed weather input; ghép live adapter N03 khi tích hợp; #4     |
| **L04 — 05/12**                         | Confirmation 1: API/state và UI review candidates, pin/remove/confirm; private draft ACL                                                                  | Backend không chạy bước xếp lịch trước confirm; pinned ID có trong schedule, removed ID không có. B là thành viên cùng nhóm nhưng đọc draft A qua direct request vẫn bị từ chối. Tests đầu tiên inject fake agent; ghép agent thật ngày 06/12 | V02, N01 và fake agent theo interface; không chờ N05 mới bắt đầu; #3 tr. 3 |
| **L05 — 06/12**                         | Confirmation 2: review schedule/cost per-person, chỉnh tay; Save backend atomic/idempotent                                                                | Người dùng sửa lịch rồi Save: schema → fresh cost/validator → publish. Save hai lần chỉ một shared schedule. B không thấy trước Save và đọc được sau Save hợp lệ. Client gọi API trực tiếp không bypass                                       | L03a–e, L04, V04; #3–4                                                     |
| **L06 — 07/12**                         | HTTP acceptance tests gửi thẳng request Save, kể cả bản người dùng đã sửa                                                                                 | Closed place, over-lowest-cap, gap thiếu, invented place, invented item đều bị từ chối, nêu rule và không publish. Thử đổi cap sau draft để Save không dùng kết quả validate cũ                                                               | L05, V04; #3–4                                                             |
| **L07 — lần đầu 02/12; tích hợp 06/12** | Chuẩn bị deploy được duyệt; host/PORT/build/session/storage đúng nền tảng; gắn UI của Văn/Luật với backend. Kiểm tra browser bundle không có key          | Bản search/groups chạy sớm; bản đầy đủ dùng 4 accounts và đi đến Save được. Env backend, build không cần nhúng model key. Dependency install xong thì checks chạy offline, không treo quá 15 phút                                             | G02, Văn/Ninh; #1–4, tr. 5–6                                               |
| **L08 — 09/12; chốt 10/12 trước 18:00** | Điều phối nghiệm thu, root PA3.md/self-assessment, tag/CI/ZIP đúng SHA và fresh extract check                                                             | Có URL, 4 accounts cùng nhóm, dataset version, CLI/run/eval, recording ≤5 phút. ZIP có `.git`; điểm thực khớp tên file. Deployment tiếp tục chạy đến khi có điểm PA4                                                                          | Cả ba nghiệm thu, V/N bàn giao evidence; tr. 6                             |

L03a–e là cách nhóm chia task để dễ review; rubric yêu cầu tests trước/cùng code và
commit theo từng phần, không quy định các mã task này. Không dựng lại lịch sử cuối kỳ.
L07 là owner tích hợp/vận hành, không có nghĩa Luật phải tự xây cả UI của Văn hoặc
agent của Ninh. Cấu hình hosting, secret và real-call chỉ thực hiện sau khi được duyệt.

## 6. Interface phải bàn giao để ba người làm song song

| Bàn giao                                     | Người xuất → người dùng | Nội dung cần thống nhất trong G02                                                                                                                                  |
| -------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Catalogue/profile/matrix/weather-file reader | Văn → Ninh, Luật        | Version snapshot, IDs, opening periods, item prices/quantities và error khi dữ liệu thiếu. Không sửa raw dataset.                                                  |
| Session/group context                        | Văn → Ninh, Luật        | Actor thật và group được server authorize; membership/caps hiện hành; không lấy identity từ model. HTTP status của unauthorized/forbidden theo contract nhóm chốt. |
| Cost result                                  | Ninh → Luật, UI         | Per-person và group total có thẩm quyền, giá lấy từ dữ liệu chuẩn; schema bám semantics của evaluator. UI chỉ trình bày.                                           |
| Validator                                    | Luật → Ninh/Save        | Plan đã qua schema + trusted data/context → valid/violations có rule code; cùng implementation cho agent, CLI và Save.                                             |
| Agent checkpoints                            | Ninh ↔ Luật             | Candidates, confirmed pins/removals, private draft, warning và budget context. Chưa confirm thì không chạy tiếp; agent không tự publish.                           |
| Frontend shell/components                    | Văn ↔ Luật              | Văn sở hữu routing/shell/search/groups, Luật sở hữu review/confirmation/Save. Thống nhất props/API; không cùng sửa App/root scripts khi chưa phối hợp.             |

Các DTO/endpoints cụ thể **chưa được coi là đã adopt** chỉ vì có bảng này.
Chốt contract sau khi đọc format lớp và lựa chọn storage/auth thực tế.

## 7. Sprint đầu tiên: việc mỗi người nhận ngay trong 48 giờ

Tính từ 30/11 đến hết 02/12. Không chờ agent thật mới bắt đầu làm backend hoặc UI.

| Người    | Việc nhận trước                                   | Bàn giao đầu tiên phải chạy/đọc được                                                                                                                                                                            |
| -------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Văn**  | G01/V01 → V02; dựng UI shell để gắn search/group  | Bộ dữ liệu có nguồn/version/hash; loader giữ đầy đủ hours/menu; auth/session/repositories đầu tiên; bốn tài khoản synthetic có cách seed tái lập. Nếu thiếu nguồn lớp, báo đúng đầu vào thiếu trong ngày 01/12. |
| **Ninh** | N01 → N02; chuẩn bị wrappers đọc với service fake | Tool schema/call budget; cost tests + implementation khớp format đã nhận; fake-model harness để Luật kiểm tra checkpoint. Không claim real model đã chạy.                                                       |
| **Luật** | L01 → L02; bắt đầu L03a/b và chuẩn bị L07         | npm test chạy cả test mới/cũ; CI tag pa3 được chuẩn bị; validator contract + tests place/item/hours; checklist/config deployment đã chọn.                                                                       |

**Mốc review 02/12 lúc 21:00:** cả ba đọc contract và chạy command của nhau.
Chốt ít nhất: data format, session context, cost/validator interface và frontend
mount points. Task thiếu đầu vào phải ghi rõ phụ thuộc, không ghi “done” bằng stub.

## 8. Các mốc tích hợp sau sprint đầu

| Mốc                   | Phải chứng minh được                                                                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **03/12**             | Văn demo search đúng weekday/nghỉ trưa, detail/menu, group invite và tự sửa cap; API sửa cap người khác bị từ chối. Deployment đầu tiên trả lời được. |
| **04/12**             | Ninh demo ba limits bằng fake model; Luật demo đủ năm rule bằng fixed fixtures. Kiểm tra dev set đã được lớp công bố chưa.                            |
| **06/12**             | Một luồng trên web: request → 8–12 candidates → pin/remove/confirm → schedule/cost → chỉnh tay → Save. B không xem draft bằng API trước Save.         |
| **07/12**             | Command agent sinh JSONL thật và report evaluator gốc; Save direct-request tests đều đạt.                                                             |
| **08/12**             | Review chéo theo ma trận bên dưới, sửa lỗi tích hợp, chạy lại real eval và đo cost nếu code/prompt ảnh hưởng kết quả.                                 |
| **09/12**             | Đủ bằng chứng và recording; thử bộ checks sau khi cắt mạng, re-score và fresh clone. Chưa chấm số liệu không có thật.                                 |
| **10/12 trước 18:00** | Release candidate tag/CI/ZIP khớp SHA, giải nén thử. Một người nộp trước hạn thầy **22:00**.                                                          |

## 9. Ma trận review chéo đúng những gì thầy sẽ thử

| Người thử                     | Cách thử                                                         | Yêu cầu / kết quả cần thấy                                                                      |
| ----------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Luật thử phần Văn             | Chọn giờ/thứ khác hiện tại và khoảng nghỉ trưa; mở detail/menu   | Search đúng mọi opening period, không chỉ `openNow`; đủ credits. #1 tr. 2.                      |
| Ninh thử phần Văn             | Dùng session B gửi API sửa cap A; gửi identity giả trong payload | Backend từ chối theo contract, không chỉ UI. #1 tr. 2.                                          |
| Văn thử phần Ninh             | Args tool sai/đòi dùng member khác; đọc prompt và bundle         | Args bị chặn; session context không đổi; không tên/email/key. #2 tr. 2, 5.                      |
| Luật thử phần Ninh            | Fake model cố repair 3 lần, gọi tool 13, hoặc treo               | Mỗi limit có test riêng, dừng đúng budget, trả best draft/cảnh báo; không publish. #2 tr. 2.    |
| Ninh thử phần Luật            | Pin một nơi, remove một nơi rồi confirm                          | Pin có trong schedule, removed không có; gọi bước sau trước confirm bị chặn. #3 tr. 3.          |
| Văn thử phần Luật             | Account B đọc draft A bằng direct requests; thử Save hai lần     | Không lộ trước Save; một shared schedule sau Save. #3 tr. 3.                                    |
| Văn + Ninh thử phần Luật      | Gửi năm lịch sai thầy nêu vào đúng API Save của UI               | Từng lịch bị từ chối và response nêu rule; kiểm tra cả lịch chỉnh tay. #4 tr. 3.                |
| Văn thử weather của Luật/Ninh | Fixed forecast >60% cho outdoor, rồi indoor/boundary             | Rule tái lập không mạng. Live rain test trên deployment chỉ khi forecast có giờ >60%. #4 tr. 3. |
| Luật thử CLI của Ninh         | Dùng data folder và requests; re-score committed run             | `plans.jsonl`, `tool-log.jsonl`, counters và report khớp; file lớp không đổi byte. #5 tr. 4–5.  |
| Cả ba                         | Cài dependencies trước, sau đó cắt mạng và chạy checks           | Không cần model key/live forecast/DB ngoài để unit tests chạy; hoàn tất trong 15 phút. Tr. 5.   |

Đây là acceptance, không phải số test tối thiểu do thầy quy định.
PA3 **không có ngưỡng pass eval**; không sửa evaluator hoặc dữ liệu để đạt một tỷ lệ tự đặt.

## 10. Quy tắc đánh dấu task hoàn thành

Mỗi người bàn giao cùng bốn thông tin: **commit**, **command/test đã chạy và kết quả**,
**cách người khác thử lại**, **file/run/deployment làm evidence**. Commit từng phần,
không nới tests/validator trong commit làm nó xanh; tests rules/limits phải trước
hoặc cùng code theo #6. Chỉ tests fake/offline đi vào unit/contract suite.

Mỗi người ghi AI-LOG tiếng Anh cho việc thực có dùng assistant: tool, phần việc,
Changed/Rejected thật; không điền một chuyện bị từ chối nếu chưa hề xảy ra.
README/AI-LOG phải có model/cost arithmetic thực của N07 (#2, #7).
Tên branch/PR và command mới chỉ được ghi là đã có khi thực sự tạo/kiểm chứng.

Checklist nộp giao người cụ thể:

- **Văn:** 4 demo accounts cùng nhóm, dữ liệu synthetic của accounts, dataset version,
  kiểm tra search/group/credits trên deployment.
- **Ninh:** agent command, folder real run/report, model/cost arithmetic, log đã kiểm tra privacy.
- **Luật:** gộp PA3.md/self-assessment tiếng Anh, CI/tag pa3/ZIP có `.git`, chạy lại bản giải nén.
- **Luật điều phối, Văn thao tác account thứ hai, Ninh theo dõi run:** recording **≤5 phút**
  trên deployment, từ request đến Save; ghi link vào PA3.md.
- **Luật theo dõi host; người giữ tài khoản hosting phối hợp:** duy trì deployment
  từ deadline đến khi có điểm PA4; không tự tắt khi vừa nộp ZIP hoặc vừa đến hạn PA4.

Thầy bắt tag `pa3`, repo public, bốn accounts, data version, CLI/run/eval, recording
và ZIP đúng quy định (tr. 6). Các bước publish/deploy/real call cần quyền tương ứng;
bảng phân công này chưa tự cấp quyền thay đổi billing hoặc tài khoản của người khác.
