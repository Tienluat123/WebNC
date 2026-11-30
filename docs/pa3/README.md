# PA3 — kế hoạch triển khai prototype LLM

Cập nhật: **30/11/2026**. Hạn nộp: **22:00 thứ Năm 10/12/2026**.
PA3 chiếm 7% điểm môn học, rubric 100 điểm.

Nguồn yêu cầu: [rubric PA3 gốc](<../reference/PA3 Rubric LLM Prototype.pdf>),
trang 1–7, và [project brief gốc](<../reference/AI Travel Planner Project Brief.pdf>),
mục 3–7. Bản [brief Markdown](../AI-Travel-Planner-final-project-brief.md) giúp tra cứu.
Các mục ghi **đề xuất** dưới đây là cách tổ chức của nhóm, không phải yêu cầu thêm của thầy.
Đây là kế hoạch, chưa phải báo cáo hoàn thành hoặc bảng tự chấm PA3.
Rubric được sao chép nguyên byte từ PDF người dùng cung cấp; SHA-256:
`7a8b1a8bfad043d7123d4d7ef507f074d46a48872cddc15a02de9cd01fdd69a3`.

## 1. Điểm xuất phát đã kiểm tra

- Đã `git fetch origin --prune` ngày 30/11: nhánh `pa2`, `origin/pa2` và
  `refs/tags/pa2` cùng ở `ee94d10d176cf023c5f72fe8729a7348daa375f8`.
  Chưa có nhánh PA3 trên origin. `main` vẫn ở PA1; không cần merge main chỉ để bắt đầu PA3.
- Kế hoạch nằm trên nhánh **local `setup/pa3`**, xuất phát từ bản PA2 cuối.
- Baseline: Node 22.23.2 / npm 10.9.8; `npm run check` đã qua lint, format,
  typecheck và **35/35 tests** ngày 30/11. Đây là tests PA2, chưa chứng minh tính năng PA3.
- Có Express `GET /places`, validation, public projection và cursor paging.
  Hiện chỉ có **6 địa điểm synthetic**, filter `openNow`; chưa có lọc thời điểm tùy chọn.
- Frontend mới có placeholder; chưa có UI, auth/session thật, nhóm/caps,
  persistence, LLM integration, bảy tools, validator lịch trình, CLI/eval hay deployment.
- `npm test` hiện chỉ gọi đích danh hai file tests PA2; CI hiện nhận tag `pa2`.
  Khi triển khai phải đưa tests PA3 vào lệnh này và thêm trigger tag `pa3`.
- Chưa có `travel-eval/README.md`, `dataset.json`, `eval.mjs` hoặc bộ dev trong repo.
  Việc chưa thấy trong repo **không chứng minh bộ dữ liệu chưa được lớp công bố**.
- Provider/model đã ghi trong PA2: Google Gemini, `gemini-3.5-flash-lite`.
  Chưa xác minh lại quyền dùng, quota và cấu hình tài khoản cho PA3.
- Không có database hoặc nơi deploy nào được nhóm chốt trong repo.
  ZIP/tag PA2 được giữ nguyên; ZIP PA2 local không đưa vào commit PA3.

## 2. Bảy tiêu chí và điều kiện hoàn thành

| #        |    Điểm | Thầy kiểm tra                                    | Công việc và bằng chứng cần có                                                                                                                                                                                                                                                                     |
| -------- | ------: | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        |      20 | Search và groups trên deployment, rubric tr. 1–2 | Dữ liệu lớp có phiên bản; lọc type/district/price và thời điểm theo thứ, đủ các khoảng mở cửa; detail/menu; loại candidate thiếu giờ, giá vé hoặc menu; invite link, group total, mỗi người tự đặt cap; API từ chối sửa cap người khác; credits OpenStreetMap/Wikimedia/Open-Meteo trong sản phẩm. |
| 2        |      25 | Agent qua bảy tools, tr. 2                       | Backend gọi model thật; schema kiểm tra args từng tool; user/group lấy từ session; chỉ dữ liệu phù hợp qua tools; tiền do `compute_cost` tính; enforce/test cả ba limits; log thật, không có tên/email; key không vào browser bundle; README và AI-LOG ghi model, chi phí một plan và phép tính.   |
| 3        |      15 | Hai lần xác nhận, tr. 2–3                        | Review 8–12 candidates, pin/remove rồi confirm; lịch và chi phí có thể sửa tay rồi Save; account thành viên thứ hai không đọc draft qua API; pin được giữ, remove không xuất hiện; Save hai lần chỉ chia sẻ một lịch.                                                                              |
| 4        |      20 | Validator backend, tr. 3                         | Schema trước validator; đủ năm rule; chạy lại khi Save cả lịch sửa tay; direct requests sai bị từ chối và nêu rule; từng rule có test trước hoặc cùng commit implementation.                                                                                                                       |
| 5        |      10 | CLI và first eval, tr. 3–4                       | Một command nhận data folder và requests file, sinh `plans.jsonl`/`tool-log.jsonl`; CLI đọc weather trong data folder; commit một run model thật cùng report từ evaluator gốc, kết quả re-score trùng báo cáo.                                                                                     |
| 6        |       5 | Tests-first và commit theo từng phần, tr. 4      | Test năm rules và ba limits trước hoặc cùng code; mỗi commit một phần; không nới assertion, validator hay dữ liệu để xanh; không chia lại lịch sử sau khi làm xong.                                                                                                                                |
| 7        |       5 | AI-LOG, tr. 4                                    | Tool/phần việc và Changed/Rejected có thật, liên kết commit/run khi có; không dựng sự cố hoặc quyết định review giả.                                                                                                                                                                               |
| **Tổng** | **100** |                                                  | Chỉ tự chấm sau khi có bằng chứng thực tế.                                                                                                                                                                                                                                                         |

Điểm cần phân biệt với PA2:

- `/places` vẫn có thể là public. **Cap, draft và Save là dữ liệu có quyền riêng**:
  PA3 cần auth/session thật và kiểm tra quyền ở backend, không dùng header A/B giả làm bằng chứng đăng nhập.
- Chia sẻ lịch trước Save, hoặc agent chạy mà không có bất kỳ limit nào trong ba
  limit cố định, làm **các mục 2, 3, 4 bị 0** theo syllabus rule. Từng limit vẫn phải có test riêng.
- Nếu deployment không trả lời ở hai lần kiểm tra khác ngày, thầy xem recording và
  tiêu chí 1 tối đa **12/20**. Phải duy trì deployment đến khi có điểm PA4.
- **PA3 chưa có ngưỡng pass eval.** Báo cáo số thật; không biến mục tiêu PA4 thành điều kiện đạt tự đặt cho PA3.

## 3. Đầu vào cần lấy trước khi viết adapter

### Bộ lớp và quy tắc giữ nguyên dữ liệu

1. Lấy `travel-eval/README.md` và bản phát hành của dataset, menu, matrix, weather,
   public holidays, requests/dev set và `eval.mjs` từ nguồn lớp.
2. Ghi tên/version trong `dataset.json`, URL nguồn và SHA-256 từng file.
   Giữ nguyên byte dữ liệu/evaluator được công bố; adapter nội bộ không sửa file gốc.
3. Đọc format trước khi chốt schema tools, plan JSON, requests và JSONL log.
   Không tự đoán field hoặc tự viết evaluator thay cho bản thầy.
4. Unit fixtures và requests tự bổ sung đặt riêng khỏi file lớp.
   `eval.mjs` và dataset không được sửa để tăng điểm hay làm tests xanh.
5. Bộ 150 địa điểm được hẹn công bố 27/11; cần kiểm tra nguồn lớp thực tế.
   Nếu đã công bố thì phải dùng bộ đó. **Chỉ khi bộ lớp phát hành muộn**, rubric cho phép
   dữ liệu tự chuẩn bị cùng format, khai rõ trong PA3.md và không bị trừ vì lý do đó.
6. Dev set được brief hẹn trước 04/12. Nếu chưa công bố lúc làm first run, dùng
   **ít nhất 5 requests tự tạo trên shared data**, có nhóm cap khác nhau, ngày đóng cửa
   và địa điểm ngoài trời. Khi dev set đã công bố trước lúc chốt, chạy theo bộ được công bố.

### Quyết định cần nhóm chốt trong ngày đầu

| Quyết định               | Đã biết                                                          | Cần chốt trước implementation                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime/frontend/backend | Node/npm đã pin; React + TS; Express                             | Giữ stack, bổ sung setup/build frontend có thể tái lập.                                                                                                       |
| Persistence và auth      | Chưa có DB/session implementation                                | Một lựa chọn lưu bền cho accounts, groups, caps, drafts, shared plans và Save idempotency; cách cấp session thực. Không tự ghi DB chưa chọn thành quyết định. |
| Hosting                  | Chưa có deployment                                               | Host backend/frontend và storage phù hợp; ai giữ tài khoản, chi phí được phép và khả năng giữ app hoạt động đến PA4.                                          |
| Model và giới hạn tiền   | Gemini được ghi trong PA2; Free tier/no billing là bằng chứng cũ | Người giữ project xác nhận quyền dùng/quota và spending control; có giới hạn chống lạm dụng cho demo public. Không bật billing hoặc đổi provider âm thầm.     |
| Data/eval                | Chưa có file lớp trong repo                                      | Nguồn phát hành, version và format thực tế. Đây là đầu vào, không phải phần nên để cuối.                                                                      |

Việc đọc rubric không tự cho phép deploy, tạo tài khoản, đổi billing hay gọi model
có thể tính phí. Duyệt các thao tác đó theo policy khi đã chuẩn bị phần việc cụ thể.
Backend hiện bind cứng `127.0.0.1`; khi chuẩn bị deployment phải cấu hình PORT/bind
host đúng nền tảng, build frontend thực và lưu session/data bền qua restart.

## 4. Hướng triển khai đề xuất

Giữ Express/React hiện có. Dùng một bộ service chung cho HTTP và CLI để tránh
web và eval tính tiền/validate theo hai cách khác nhau. Tách adapter cho nguồn
data, weather và model; unit tests thay adapter bằng fake không mạng.

**Ưu tiên fallback được brief/rubric cho phép:** code điều phối tools theo luồng
cố định, model thật chấm độ phù hợp và đề xuất khung ngày, thuật toán xếp giờ.
Cách này vẫn có thể đạt điểm tối đa mục 2; hai confirmation, tools và validator vẫn bắt buộc.
Không cần làm chatbot hoặc chọn framework agent phức tạp để đạt PA3.
Ưu tiên triển khai các luồng được rubric PA3 kiểm tra. Posts, quảng cáo, companion
matching và collaborative editing nằm trong phạm vi đồ án rộng hơn; kế hoạch này
chưa đưa chúng vào đường găng PA3, không coi đó là quyết định xóa khỏi sản phẩm.

Các vùng code dự kiến, chỉ là đề xuất tổ chức:

- `backend/src/`: data adapter, session/auth, groups/caps, tools, cost, validator,
  agent, private drafts/Save và CLI entry.
- `backend/test/`: unit fake/offline, HTTP authorization/contract và Save tests.
- `frontend/src/`: search/detail, group/caps, candidate review, editable schedule/Save.
- `docs/contract/`: các contract mới cho groups, caps, drafts, confirm và Save;
  mở rộng search thời điểm cần contract riêng hoặc thay đổi có chủ đích, không làm hỏng contract PA2.
- Thư mục data/eval/run: chốt tên và cấu trúc sau khi đọc `travel-eval/README.md`.

### Hai confirmation phải là trạng thái backend

| Bước                 | Backend phải bảo đảm                                                                                     | Acceptance test                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Propose candidates   | 8–12 nơi đủ dữ liệu; điểm 0–10 theo interests và reasoning dựa dữ liệu; draft riêng người tạo            | Thành viên B không đọc được draft của A qua direct request.                                                    |
| Confirm candidates   | Lưu lựa chọn pin/remove và revision đã xác nhận; không chạy tiếp chỉ do UI chuyển màn hình               | Gọi bước xếp lịch trước confirm bị từ chối; pin phải xuất hiện, remove phải vắng; pin bất khả thi phải báo rõ. |
| Review/edit schedule | Lịch và chi phí còn private; sửa tay dùng cùng dữ liệu và rule                                           | Sửa trực tiếp payload không bỏ qua schema hoặc validator.                                                      |
| Save                 | Xác thực quyền, kiểm tra lại dữ liệu/caps hiện hành, tính tiền và validate trong backend rồi mới publish | Double Save trả cùng một lịch, không tạo hai bản; lịch sai không được publish một phần.                        |

Mã lỗi/quyền/semantics idempotency của endpoint mới cần được ghi trong contract
trước code. Không tin `userId`, `groupId`, tổng tiền hoặc cờ `valid` do model/client gửi.
Group phục vụ request phải được server resolve và kiểm tra membership từ session.

### Bảy tools và ba giới hạn

| Tool              | Trách nhiệm bắt buộc                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `get_profile`     | Interests/visited places của context được phép; không gửi tên, email hoặc session token tới model. |
| `search_places`   | Search checked catalogue; lọc đúng thời điểm, không nhét cả dataset vào prompt.                    |
| `get_menu`        | Chỉ món/vé thực có giá của place hợp lệ.                                                           |
| `get_travel_time` | Đọc matrix xe máy được cung cấp, không tự đoán thời gian.                                          |
| `get_weather`     | Forecast/holidays; deployment dùng nguồn phù hợp, CLI dùng file data cố định.                      |
| `compute_cost`    | Code thuần tính tiền từ dữ liệu chuẩn, không lấy total do model tự cộng.                           |
| `validate_plan`   | Code thuần chạy năm rule; Save vẫn phải gọi lại.                                                   |

- Args mọi tool phải qua schema; identity/group đến từ context backend, không phải model args.
- Một budget xuyên suốt run: **tối đa 2 repair rounds, 12 tool calls, 90 giây**.
  Không reset budget ở confirm/resume hoặc retry. Định nghĩa đồng hồ và thống kê phải
  thống nhất với format eval; làm rõ cách tính thời gian chờ người dùng trước khi code,
  không âm thầm kéo dài giới hạn thực thi.
- Có deadline/abort cho model bị treo; kiểm tra sau khi `await` xong là chưa đủ.
  Tests dùng fake clock/model: chặn repair thứ 3, không gọi tool thứ 13, timeout không cần đợi 90 giây thật.
- Chạm limit: dừng và trả best draft với cảnh báo đỏ; không auto-Save, không broadcast cho nhóm.
- Thiết kế call budget trước: tránh gọi menu riêng cho toàn bộ 8–12 candidates rồi
  hết budget trước cost/validate. Chỉ batch nếu schema chính thức hỗ trợ; ưu tiên
  dừng an toàn trong 12 calls thay vì bỏ kiểm tra để hoàn thành lịch.
- Tool log ghi calls thật, gồm failed/retried calls theo format lớp; `toolCalls`
  và `seconds` trong output phải khớp log. Không làm log đẹp bằng dữ liệu dựng sau run.

### Năm rule validator và tests phải viết trước/cùng code

| Rule               | Ca tối thiểu cần chứng minh                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Place/item tồn tại | Place bịa, item bịa hoặc thuộc place khác đều bị từ chối. Candidate thiếu dữ liệu không được lọt vào agent.                                                                          |
| Opening hours      | Đúng weekday, nhiều khoảng mở cửa, nghỉ trưa; cả khoảng dừng phải hợp lệ, không chỉ giờ đến. Xử lý timezone/qua ngày theo dataset.                                                   |
| Travel gap         | Gap ngắn hơn matrix bị từ chối; gap vừa đủ được nhận. Không coi route thiếu là 0 phút.                                                                                               |
| Spending           | Cá nhân trong amount; nhóm: mỗi người trong **cap thấp nhất của nhóm** và cả nhóm trong total. Cap thiếu/null, phân bổ giá/quantity và units phải bám `eval.mjs`, không tự suy diễn. |
| Rain               | Outdoor ở giờ rain probability **trên 60%** trong horizon 7 ngày bị từ chối; boundary 60% và indoor được kiểm tra; fixed weather fixture chạy offline.                               |

Integration tests gửi thẳng các lịch sai vào Save: closed place, vượt lowest cap,
travel gap thiếu, place bịa, item bịa; response nêu rule và không tạo shared plan.
Thêm test cap/membership đổi sau draft nhưng trước Save để không dùng lại kết quả validate cũ.

## 5. Thứ tự commit và mốc chạy được

Mỗi hàng là phần việc tách biệt, không phải một commit khổng lồ cuối kỳ.
Tên thư mục/endpoint mới là dự kiến; chỉ chốt sau khi có data/schema và contract.

| Thứ tự | Phần việc                                         | Điều kiện xong trước khi sang bước phụ thuộc                                                                              |
| ------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| P0     | Nguồn rubric, data/eval, schema và quyết định nền | Đã lấy được format, giữ hash file gốc; chốt storage/auth/hosting và trách nhiệm.                                          |
| P1     | Harness PA3                                       | `npm test` nhận cả tests mới lẫn PA2; cùng bốn lệnh trong local/CI; tag `pa3`; chuẩn bị build frontend và checks offline. |
| P2     | Shared-data adapter + search/detail               | Data đúng version, đủ menu/giờ/giá; filter arbitrary time và UI chạy được; credits hiển thị.                              |
| P3     | Auth/session                                      | Tạo account synthetic, session backend thật, test session giả/không có session.                                           |
| P4     | Groups/invite/caps                                | Hai người join được; API chặn sửa cap người khác; state lưu bền.                                                          |
| P5     | `compute_cost`                                    | Tests trước/cùng implementation, kết quả khớp semantics của evaluator.                                                    |
| P6     | Validator, từng rule một                          | Mỗi rule có tests trước/cùng code; xong đủ năm rule trước khi cho Save publish.                                           |
| P7     | Tools, từng tool một                              | Arg validation, context isolation, tool output schema và log thực.                                                        |
| P8     | Agent budget/loop + fake model                    | Tests ba limits và abort đạt offline; private best draft/cảnh báo đỏ hoạt động.                                           |
| P9     | Model adapter thật                                | Key backend; chỉ safe data; schema output; đo full-run tokens/cost thật, không reuse benchmark một prompt của PA2.        |
| P10    | Confirmation candidates                           | Pin/remove được server enforce; không bypass bằng request trực tiếp.                                                      |
| P11    | Review/manual edit + atomic Save                  | Fresh validator và permissions; B không thấy draft; Save hai lần chỉ một shared schedule.                                 |
| P12    | CLI adapter                                       | Cùng services; đúng format lớp; weather từ file; JSONL và counters khớp trace.                                            |
| P13    | Real run + eval                                   | Commit output thật và report `eval.mjs`; re-score offline ra đúng kết quả đã ghi.                                         |
| P14    | Deployment acceptance + packaging                 | Bốn test accounts, đủ direct-request tests, recording ≤5 phút; tag/CI/ZIP trùng SHA.                                      |

P2 và P3/P4 có thể chia cho các thành viên làm song song sau khi chốt interface.
Deploy bản search/groups sớm; P14 là kiểm tra cuối, không phải lúc đầu tiên thử hosting.
Không rebase/chia lại lịch sử đã hoàn tất để tạo bằng chứng tests-first.

## 6. Lịch đề xuất từ 30/11 đến hạn nộp

| Ngày              | Mốc bắt buộc có kết quả                                                                        |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| 30/11–01/12       | Nhận travel-eval, chốt quyết định nền và contract; tạo harness PA3; chuẩn bị deploy tối thiểu. |
| 01–03/12          | Search/detail + account/group/caps chạy trên deployment; bắt đầu cost và từng rule validator.  |
| 03–04/12          | Đủ năm rules, tools/schema và fake-model limit tests; kiểm tra dev set được công bố.           |
| 04–06/12          | Agent model thật bằng fallback, candidate confirm và review/Save nối xuyên suốt.               |
| 06–07/12          | CLI chạy thật, commit run/eval đầu tiên; hoàn thiện manual edits và idempotency.               |
| 08/12             | Acceptance bằng bốn accounts và direct requests; sửa lỗi, re-score và đo cost full plan.       |
| 09/12             | Review rubric, log/evidence, recording và fresh-clone/offline checks; đóng băng feature.       |
| 10/12 trước 18:00 | Release candidate tag/CI/ZIP, giải nén thử; còn thời gian sửa sự cố trước **22:00**.           |

Các mốc 18:00, đóng băng feature và cách chia P0–P14 là đề xuất của nhóm, không phải
hạn phụ của thầy. Nếu thiếu thời gian, dùng fallback đã được phép; không bỏ
confirmations, validator hoặc limits để làm demo cho kịp.

## 7. Phân công đề xuất, chờ nhóm xác nhận

Chưa coi đây là phân công đã được các thành viên đồng ý. Ưu tiên mỗi người sở hữu
một luồng chạy được, có cả tests và phần UI/backend liên quan; review chéo tại interface.

| Người    | Phần chính đề xuất                                                               | Phối hợp                                                                     |
| -------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Nghi Văn | Shared data/search/detail; auth, group/invite/self-cap                           | Chốt data contract và session context cho tools/Save; acceptance mục 1.      |
| Ninh     | Bảy tools, agent adapter/loop/limits/log; CLI và real eval run                   | Dùng cost/validator chung; acceptance mục 2 và 5.                            |
| Luật     | Cost/validator; hai confirmation, manual edit/Save; CI và deployment integration | API authorization tests với Văn, run budget với Ninh; acceptance mục 3 và 4. |
| Cả ba    | Tests-first theo commit, AI-LOG thật, review/recording và tự chấm                | Không gom việc tests, evidence và deploy vào ngày cuối.                      |

Nếu tải công việc Luật quá lớn, Ninh nhận cost khi làm `compute_cost`; Văn nhận
state/transaction Save cùng persistence. Việc ai làm phải được chốt sớm, không để
hai implementation tính tiền hoặc hai validator cùng tồn tại.

## 8. CLI, eval và cách kiểm chứng đúng

Giao diện command **đề xuất, chưa được thêm vào package.json**:

```sh
npm run agent -- --data <data-folder> --requests <requests-file> --out <run-folder>
```

Sau khi nhận README lớp, chốt flags/format và ghi command thực chạy được trong
README gốc. Kết quả cần có `plans.jsonl`, `tool-log.jsonl` và report bằng evaluator
gốc. Tên command chấm điểm và flags của `eval.mjs` phải lấy từ bản phát hành thực tế.

- Real run đã commit phải do command sinh ra và thực sự gọi model; fake model chỉ
  dùng cho unit tests. Không hand-write hoặc chỉnh output để khớp điểm.
- CLI dùng weather trong data folder, không gọi live forecast để làm lệch re-score.
- Run log không chứa key, cookie, session token, tên/email thành viên; schema và
  counters phải bám format lớp, dùng pseudonymous context khi cần.
- Tính cost trên **mọi model call của một plan**, gồm repair/retry: cộng usage thực,
  ghi giá/nguồn/ngày nếu tính paid equivalent; Free-tier cost và estimated cost là
  hai số khác nhau. Benchmark PA2 không phải chi phí agent PA3.
- Thầy cài dependencies rồi **cắt mạng**, chạy checks trong container tối đa 15 phút.
  Unit/contract tests không cần model key, forecast thật hoặc DB bên ngoài.
  Schema fixtures/mock clock/mock model phải làm toàn bộ rules/limits tái lập offline.
- PA3 yêu cầu first eval thật, không bắt đạt ≥80% hay p90 <60s ngay để hoàn thành
  mục 5; giữ nguyên số liệu tốt/xấu và đưa hạn chế vào self-assessment.

## 9. Never cần bổ sung khi triển khai PA3

Rubric tr. 5 yêu cầu đưa các lỗi thường gặp vào Rules file. Bổ sung ngắn gọn vào
AGENTS.md khi bắt đầu implementation, giữ các quy tắc PA2 còn áp dụng:

- Không sửa evaluator/data lớp hoặc nới validator/test để đạt điểm.
- Không dùng total/per-person cost do model xuất làm số tiền có thẩm quyền.
- Không nhận user/group identity do model gửi để xác định quyền tool.
- Không đưa key vào `VITE_`, `NEXT_PUBLIC_` hoặc browser bundle.
- Không chia sẻ draft khi gặp limit hoặc trước Save, dù UI đã hiện cảnh báo.
- Không dựng lại counters/timing trong output khác với trace calls thật.

Các điểm này là yêu cầu cần implement, không phải lịch sử sự cố đã xảy ra của nhóm.

## 10. Bộ hồ sơ cần có khi nộp

- Root `PA3.md` **tiếng Anh**: URL deployment; **4 test accounts cùng một group**,
  không có real data; version dataset; agent command; thư mục real run/report;
  recording tối đa **5 phút** từ request đến Save trên deployment.
- README: setup/build/start, checks giống CI, command agent/eval có thể chạy lại,
  version data, model/cost arithmetic và spending controls được cấu hình thật.
- Root `AI-LOG.md` và `SELF_ASSESSMENT_REPORT.md` **tiếng Anh**; mỗi criterion có
  điểm và evidence thực, tổng khớp tên ZIP; ghi phần chưa làm được.
- Test accounts là account demo cố ý public; giới hạn model spend/rate/abuse cho
  deployment public, tách khỏi tài khoản cá nhân và credentials thật.
- Tag commit nộp **`pa3`**, push tag; repo public; tag, CI và ZIP cùng SHA.
- Một ZIP có `.git`, tên `23127221-23127281-23127446_<actual-total>.zip`.
  Giữ source/config/data/eval/evidence cần tái lập; bỏ secrets/dependencies/cache,
  ZIP PA2 và các artifact local không liên quan. Không lấy tổng PA2 làm điểm PA3.
- Giải nén vào thư mục mới, checkout `refs/tags/pa3`, cài dependencies, chạy checks
  offline và re-score real run. Một người nộp bằng Google sinh viên.
- Giữ deployment hoạt động từ hạn nộp đến khi có điểm PA4.

## 11. Phần cần người trong nhóm thực hiện hoặc xác nhận

1. Cung cấp link/thư mục travel-eval và thông báo data/scope chính thức của lớp nếu có.
2. Xác nhận phân công, storage/auth và nơi deploy; cung cấp quyền/tài khoản qua cách
   an toàn khi triển khai. Không gửi model key hoặc mật khẩu cá nhân vào chat/repo.
3. Người giữ Gemini project xác nhận quota/spending controls; cấu hình secret backend
   và duyệt real model run/deploy khi đã chuẩn bị. Không coi ảnh Free-tier PA2 là
   bằng chứng budget/quota mới cho mọi lượt agent PA3.
4. Chuẩn bị bốn demo accounts, kiểm tra bằng người thật, quay recording và nộp ZIP.

Bước tiếp theo nên làm: **nhận travel-eval và chốt P0**, rồi triển khai từng phần
P1–P4 để có web search/group chạy được sớm. Đây là phạm vi mở đầu cụ thể; không
cần bắt đầu bằng việc viết prompt cho toàn bộ đồ án.
