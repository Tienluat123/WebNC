# PA#2 — hồ sơ lưu trữ

Hồ sơ PA2: [PA2.md](PA2.md), [tự chấm](SELF_ASSESSMENT_REPORT.md), [AI-LOG](AI-LOG.md), [bằng chứng](evidence/README.md). Bản nộp gốc tại tag `pa2` và ZIP giữ nguyên; các ghi chú dưới đây ghi lại quá trình làm PA2.

Đã rà với [rubric gốc](<../reference/PA2 Rubric Harness Quality Gate.pdf>), trang 1–4, và [contract mẫu](../reference/Contract.md). Hạn trong rubric: **22:00 ngày 26/11/2026**.

Current status (2026-11-26): the submission is identified by tag `pa2`.
[Tag CI runs](https://github.com/Tienluat123/WebNC/actions/workflows/ci.yml?query=event%3Apush+branch%3Apa2) must show success at that tag's exact commit before ZIP creation.
Submission links are in [PA2.md](PA2.md)
and scores in [SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md). The P1 permissions policy, adopted GET /places contract,
Express implementation and executable HTTP contract tests exist.
[PR #2](https://github.com/Tienluat123/WebNC/pull/2) now proves real required CI red/green for the contract. The latest local
`npm test` run passed all 35 tests, including the HTTP contract tests. The team reports Google Gemini API
and `gemini-3.5-flash-lite`; the Free-tier project has no billing account. It has
no configured spending cap; these are separate facts and the missing cap is
disclosed in the self-assessment. Redacted no-billing evidence is included.
The detailed guidance below includes the
original scaffold inventory, kept as the team's working notes.

Repo đã có checks, required CI và bằng chứng PR đỏ → xanh cho phần Luật. Endpoint
PA2 hiện là `GET /places`, với implementation, contract Markdown và HTTP contract
tests; implementation và test data đều dùng synthetic/public catalogue. Có file và
có test không đồng nghĩa endpoint đã chứng minh mọi ownership scenario. Ghi chú dưới
đây phân biệt yêu cầu của thầy với cách nhóm chọn tổ chức repo.

## Quyết định

- **Stack:** frontend [React + TS](https://react.dev/learn) / backend [Express](https://expressjs.com/) / runtime Node.js 22.23.2 / npm 10.9.8 (local và CI dùng cùng phiên bản, xem `.nvmrc`).
- **Checks:** lint (ESLint) / format Prettier / tests node:test / typecheck (tsc cho TypeScript).
- **Endpoint (P1):** GET /places : a list, so it pages. Say what a filter it cannot read returns.

## Phân công theo rubric

| Người    | Mục rubric phụ trách                                          | Phạm vi                                                                                                                                             |
| -------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nghi Văn | [#2 Permissions/secrets](#rubric-2), [#5 Contract](#rubric-5) | Contract và code **một endpoint PA#2**; chính sách quyền, env/secrets, audit history và spending cap.                                               |
| Luật     | [#3 Commands](#rubric-3), [#4 CI](#rubric-4)                  | Cấu hình checks, hướng dẫn setup, CI/protection và bằng chứng PR đỏ → xanh.                                                                         |
| Ninh     | [#1 Rules](#rubric-1), [#6 Contract tests](#rubric-6)         | Duy trì AGENTS theo quy ước/entry thật của nhóm; viết HTTP contract tests cho `GET /places`; tạo fixture và chứng minh lần phá/sửa contract qua CI. |
| Cả ba    | [#7 AI-LOG](#rubric-7), [hồ sơ nộp](#submission)              | Mỗi người ghi log, link bằng chứng và tự chấm các mục mình làm; review chung trước khi nộp.                                                         |

Commit: gắn tag pa2.
Nhánh cho phần permissions/secrets và GET /places: `pa2-permissions-places`.
Commit nộp cuối của cả nhóm: tag `pa2`; branch, tag, CI và ZIP phải khớp cùng SHA.
Mỗi task nên có một nhánh riêng.

<details>
<summary>Chi tiết rubric và hướng dẫn điền từng file</summary>

<a id="rubric-1"></a>

## 1. Rules file — 15 điểm, rubric trang 1

**File chính: [AGENTS.md](../../AGENTS.md). Tên này đúng.** Rubric cho chọn một trong AGENTS.md, CLAUDE.md, .cursor/rules hoặc .github/copilot-instructions.md, tùy công cụ nhóm dùng. Không cần tạo đủ cả bốn.

AGENTS.md chứa các quy tắc assistant phải theo khi làm trong repo. Đây là nơi điền quyết định hiện hành, không phải nhật ký sử dụng AI và không phải chỗ chép lại rubric.

| Mục trong AGENTS.md | Bạn cần điền                                                                           | Khi nào nội dung đủ cụ thể?                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stack               | Ngôn ngữ, framework, runtime và công nghệ nhóm thực sự chọn.                           | Đọc vào biết dự án dùng gì; không tự gán model/database chưa chốt.                                                                               |
| Commands            | Các lệnh setup, lint, format check, type check nếu áp dụng, tests.                     | Lệnh tồn tại và chạy được; khớp package.json, README và CI.                                                                                      |
| Conventions         | Quy ước nhóm: đặt tên, cấu trúc code, xử lý lỗi, cách viết tests và thay đổi contract. | Ngắn, cụ thể với repo; tránh chỉ ghi “code sạch”.                                                                                                |
| Never               | Những điều cấm liên quan sản phẩm.                                                     | Rubric nêu ví dụ: không model key trong browser bundle; không gọi model thật trong unit tests; không sửa test/eval/validator chỉ để checks xanh. |

Thầy yêu cầu **ít nhất hai dòng quy tắc truy được về điều đã sai thật**, qua commit hoặc một entry trong AI-LOG. Khi gặp lỗi thật: ghi diễn biến trong AI-LOG; thêm quy tắc rút ra trong AGENTS và dẫn tới entry/commit. Không tự viết hai sự cố giả để điền cho đủ.

**Vì sao từng có AI-LOG ở dòng số 1?** Nó chỉ là nguồn chứng minh cho quy tắc, không phải Rules file thứ hai. File được chấm chính ở mục 1 vẫn là AGENTS.md; AI-LOG được chấm riêng ở mục 7. AGENTS phải phản ánh stack, lệnh, convention và cấm thật của repo; chưa có entry/sự cố thật không được biến thành bằng chứng.

<a id="rubric-2"></a>

## 2. Permissions và secrets — 10 điểm, rubric trang 2

| File / nơi thao tác                | Vai trò                                                                              | Điền hoặc làm gì?                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [PERMISSIONS.md](PERMISSIONS.md)   | Chính sách quyền assistant. Tên/path do repo chọn, thầy không bắt buộc file tên này. | Điền ba dòng Allowed / Ask first / Never bằng hành động cụ thể của nhóm. AGENTS dẫn tới file này để người dùng biết chính sách ở đâu.      |
| [.env.example](../../.env.example) | Danh sách biến môi trường cần có. Tên được rubric nêu rõ.                            | Thêm biến với giá trị trống khi runtime thật sử dụng nó; không commit giá trị. Trạng thái hiện tại xem [.env.example](../../.env.example). |
| [.gitignore](../../.gitignore)     | Quy tắc không đưa file local vào Git.                                                | Đã có .env và .env.\* cùng ngoại lệ cho .env.example. Cập nhật nếu có đường dẫn nhạy cảm khác; không thêm khóa vào file này.               |
| [README.md](README.md)             | Hướng dẫn chung và thông tin spending cap.                                           | Điền provider/model nhóm dùng và spending cap đã cấu hình thật; brief còn yêu cầu ghi chi phí một plan.                                    |
| Provider console và lịch sử Git    | Bằng chứng thực tế, không thay bằng một file TODO.                                   | Thiết lập cap ở provider; kiểm tra toàn bộ history. Nếu lộ khóa thì xoay khóa và ghi AI-LOG.                                               |

PERMISSIONS trả lời “assistant được tự làm gì / cần hỏi gì / không được làm gì”. Never trong AGENTS tập trung quy tắc phát triển sản phẩm. Hai phần có thể liên kết nhau; không cần chép nguyên văn một chính sách vào cả hai file. Nhóm cũng có thể gộp quyền vào Rules file nếu muốn ngắn hơn; rubric không bắt buộc tách riêng.

<a id="rubric-3"></a>

## 3. Một lệnh cho mỗi check — 10 điểm, rubric trang 2

**Luật phụ trách. Đã kiểm chứng trên local, bản clone mới từ GitHub tại `2b3c61c` và CI thật.** Hướng dẫn chạy nằm ở [README gốc](README.md#setup-và-checks--luật-rubric-3).

Rubric mức 9–10 yêu cầu lint, format check, typecheck (nếu áp dụng), tests đều có một lệnh được ghi rõ; local và CI dùng cùng lệnh; fresh clone làm theo README phải xanh.

| File                                                                                 | Phần đã cấu hình                                                                                                                          |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [package.json](../../package.json)                                                   | `lint`, `format:check`, `typecheck`, `test`; `check` chạy tổng hợp và `format` sửa định dạng.                                             |
| [package-lock.json](../../package-lock.json)                                         | Lockfile do npm sinh; setup local/CI dùng `npm ci`.                                                                                       |
| [.nvmrc](../../.nvmrc)                                                               | Node.js 22.23.2; package khai báo npm 10 và `packageManager` npm 10.9.8.                                                                  |
| [eslint.config.js](../../eslint.config.js)                                           | Recommended rules cho JS/TS, globals theo backend/frontend; warning làm lệnh lỗi.                                                         |
| [.prettierrc.json](../../.prettierrc.json), [.prettierignore](../../.prettierignore) | Single quotes/trailing commas; bỏ qua file sinh tự động, môi trường, tài liệu gốc và hồ sơ PA1.                                           |
| [tsconfig.json](../../tsconfig.json)                                                 | Thay `jsconfig.json` rỗng; bật `allowJs`, `checkJs`, `noEmit` và JSX React; không ép toàn bộ JavaScript sang strict TypeScript migration. |
| [README.md](README.md)                                                               | Phiên bản runtime, setup và đúng bốn lệnh mà CI chạy.                                                                                     |

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
```

**Điểm cần phối hợp:** HTTP contract tests kiểm tra `GET /places` qua server thật; clone sạch tại `39c66e5` đã qua đủ bốn checks và 35 tests ngày 2026-11-26. Test cases phải tiếp tục khớp contract; deliberate contract-break đã có PR #2 đỏ/xanh thật. Lệnh tests trong AGENTS, package.json, README và workflow phải đồng nhất.

Không cần điền câu “đã pass” vào config. Kết quả và link bằng chứng ghi trong hồ sơ nộp khi đã thực hiện thật.

<a id="rubric-4"></a>

## 4. CI thật sự chặn merge — 20 điểm, rubric trang 2

**Luật phụ trách. Đã có bằng chứng protection và PR đỏ bị chặn → commit sửa xanh ngày 21/11/2026.** Hồ sơ ở [PA2.md](PA2.md), ảnh và kiểm chứng ở [evidence/README.md](evidence/README.md).

| File / nơi thao tác                                                                                                                                                 | Trạng thái                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ci.yml](../../.github/workflows/ci.yml)                                                                                                                            | Job `checks` chạy `npm ci` và đúng bốn lệnh mục #3. [Run xanh](https://github.com/Tienluat123/WebNC/actions/runs/44907080432) đã chạy đủ các bước.                                                                                                                        |
| GitHub branch protection                                                                                                                                            | `main` yêu cầu PR và required check `checks` từ GitHub Actions, strict up-to-date, áp dụng admin; không cho force push/xóa nhánh. Đã đối chiếu rule lưu thật qua API.                                                                                                     |
| [Ảnh protection](evidence/main-protection-01.png), [required checks/admin](evidence/main-protection-02.png), [force push/deletion](evidence/main-protection-03.png) | Ảnh người dùng cung cấp, lưu nguyên bản.                                                                                                                                                                                                                                  |
| [PR #1](https://github.com/Tienluat123/WebNC/pull/1)                                                                                                                | [Commit đỏ 868f505](https://github.com/Tienluat123/WebNC/commit/868f505b763e424efeae7cc7cfb044e4fe47fcf8) làm format check lỗi và merge bị chặn; [ảnh đỏ](evidence/pr-1-required-check-red.png), [run đỏ](https://github.com/Tienluat123/WebNC/actions/runs/44906808477). |
| Commit sửa / CI xanh                                                                                                                                                | [2b3c61c](https://github.com/Tienluat123/WebNC/commit/2b3c61ce7116cf8d88e892c0896cdc7f213947eb) khôi phục format; [run xanh](https://github.com/Tienluat123/WebNC/actions/runs/44907080432), [ảnh merge được bật lại](evidence/pr-1-required-check-green.png).            |
| [PA2.md](PA2.md)                                                                                                                                                    | Đã có link phần Luật. Tag nộp cần dời sang commit cuối; deliberate contract break đã có PR #2 và CI đỏ/xanh.                                                                                                                                                              |

Hai commit demo chỉ thay đổi thụt dòng trong `package.json`, không sửa tests hay validator rules. Giữ lịch sử đỏ → xanh; không squash/rebase để dựng lại bằng chứng sau khi hoàn thành. Không push thẳng `main` kể từ lúc bật protection.

Bản nộp dùng tag `pa2` và CI khớp commit cuối. **Deliberate contract break** ở mục #6 đã có [PR #2](https://github.com/Tienluat123/WebNC/pull/2): `0662e90` làm [CI đỏ](https://github.com/Tienluat123/WebNC/actions/runs/45742980185), `0688637` khôi phục [CI xanh](https://github.com/Tienluat123/WebNC/actions/runs/45743114867). Lỗi format ở mục #4 là bằng chứng riêng.

<a id="rubric-5"></a>

## 5. Contract một endpoint — 25 điểm, rubric trang 2–3

**File chính: [docs/contract/endpoint.md](../contract/endpoint.md).** Thầy quy định pattern docs/contract/<endpoint>.md; endpoint chỉ là tên giữ chỗ. Chọn endpoint rồi đặt tên mô tả phù hợp. Không bắt buộc chọn Save và cũng chưa chốt prefix /v1.

[docs/reference/Contract.md](../reference/Contract.md) là mẫu Menu service của thầy, giữ để đọc. Bạn viết nội dung của nhóm trong docs/contract/, không điền bài vào file mẫu.

| Mục trong contract nhóm        | Bạn cần viết                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1. Conventions                 | Quy ước định dạng dữ liệu, ID, đơn vị và field.                                                                                    |
| 2. Errors                      | Mọi error type, HTTP status và điều kiện xảy ra, theo problem details RFC 9457.                                                    |
| 3. Resources                   | Schema request/response, kiểu và ràng buộc từng field, ví dụ nhất quán.                                                            |
| 4. Endpoints                   | Method/path, role, ownership: ai được thao tác dữ liệu của ai; success, lỗi, paging nếu là danh sách, idempotency nếu tạo/publish. |
| 5. Versions and the legacy API | Cách thay đổi contract và tương thích. Nếu chưa có legacy API thì ghi rõ, không cần dựng một API cũ cho giống mẫu.                 |

Theo contract hiện có, [GET /places](../contract/endpoint.md) là endpoint
dùng cho rubric #5. Chỉ ra chính sách public/shared catalogue, không có owned
resource, các filter, paging, cursor, problem details và không có request body.

Không chỉ viết “đã đăng nhập”; phải rõ quyền trên dữ liệu. Đích là người lạ có thể viết client từ contract mà không cần hỏi nhóm. Nhóm chốt ownership của endpoint này là public/shared catalogue: mọi caller nhận cùng dữ liệu công khai; user/owner/group selectors bị từ chối 400 và metadata riêng tư không được trả ra. Không thêm private-place resource chỉ để tạo một test 403.

<a id="rubric-6"></a>

## 6. Contract tests có tác dụng — 15 điểm, rubric trang 3

| File / nơi code                                                                          | Vai trò                                   | Bạn cần viết                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [places.test.js](../../backend/test/contract/places.test.js)                             | HTTP contract tests cho `GET /places`.    | Viết request thật tới implementation; kiểm tra success schema, public fields, filter AND, validation, cursor binding/expiry, 500 redaction, Authorization independence và rejection của private selectors. |
| [backend/test/fixtures/](../../backend/test/fixtures/README.md)                          | Dữ liệu synthetic và hướng dẫn fixture.   | Mở rộng fixture khi contract cần case mới; tên/id phải vẫn synthetic và không mô tả real place như đã xác minh.                                                                                            |
| [backend/src/app.js](../../backend/src/app.js), [places.js](../../backend/src/places.js) | Implementation HTTP/service cho endpoint. | Không thay implementation để ép test qua. Hành vi phải khớp [contract](../contract/endpoint.md), kể cả paging và problem details.                                                                          |
| [CI workflow](../../.github/workflows/ci.yml) và [PA2.md](PA2.md)                        | Chạy tests và dẫn bằng chứng.             | Đưa tests vào required CI; tạo một commit/PR làm implementation sai contract khiến tests đỏ, rồi sửa code và dẫn link.                                                                                     |

Contract Markdown và HTTP contract tests cùng tồn tại. Phạm vi rubric cần gồm:

- success path và response shape;
- mọi error type trong contract, với đúng HTTP status và RFC 9457 problem fields;
- ownership rule: request tới dữ liệu người khác phải có đúng status mà contract đặt ra.
  Với `GET /places` public hiện tại, tests chỉ chứng minh public/shared data,
  từ chối user selectors và không lộ private fields; không tự khẳng định đó là
  một owned-resource denial;
- paging hoặc idempotency nếu endpoint là list hoặc create/publish;
- kiểm tra nội dung/schema và ràng buộc field, không chỉ status code.

Tests phải chạy trong required CI. Sau đó giữ một commit/PR riêng cố ý làm
implementation sai contract để CI đỏ, rồi commit sửa riêng để CI xanh. Không sửa
test hay validator trong commit đỏ để làm nó pass.

Đã có deliberate contract break trên required CI thật ở [PR #2](https://github.com/Tienluat123/WebNC/pull/2):
`0662e90` trả `201` thay cho `200`, làm 3/35 tests đỏ; `0688637` khôi phục `200`
và làm 35/35 tests xanh. Lint, format và typecheck đều xanh trong run đỏ, nên lỗi
bị bắt đúng ở contract tests. Tests, fixtures và contract không đổi trong hai commit.
Hai commit còn nguyên trong lịch sử. Nhóm giữ claim 12/15 thận trọng vì catalogue
public không có owned-resource denial case; không còn thiếu CI demonstration.

<a id="rubric-7"></a>

## 7. Nhật ký AI — 5 điểm, rubric trang 3–4

**File chính: [AI-LOG.md](AI-LOG.md). Tên AI-LOG.md đúng theo mục 7 của rubric.** Nó ghi chuyện đã xảy ra khi dùng assistant, khác với quy tắc phải tuân thủ trong AGENTS.

Mỗi entry điền vào mẫu có sẵn:

| Trường   | Bạn ghi gì?                                                                                   |
| -------- | --------------------------------------------------------------------------------------------- |
| Date     | Ngày làm việc thực tế.                                                                        |
| Tool     | Công cụ AI thực sự dùng.                                                                      |
| Used for | Dùng cho phần việc cụ thể nào.                                                                |
| Changed  | AI đề xuất gì, nhóm đã sửa gì, vì sao.                                                        |
| Rejected | Nhóm từ chối đề xuất nào, vì sao. Không ghi chung chung “không phù hợp”.                      |
| Evidence | File/commit/CI run liên quan khi có, nhất là nếu entry được dùng để chứng minh quy tắc mục 1. |

Thầy chấm tool/phần việc và Changed / Rejected có thật. Date và Evidence là cách khung này giúp truy vết; không phải tên trường bắt buộc của rubric. Không chép ví dụ thành sự cố của nhóm. Root AI-LOG đã có entry cho Commands/CI, permissions, endpoint và contract tests; lượt rà cuối được ghi thêm theo kết quả thực tế. Log trong docs/pa1/ là của lần nộp cũ.

<a id="submission"></a>

## Hồ sơ nộp và README gốc

| File                                                   | Điền gì?                                                                                          | Tên / vị trí                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [PA2.md](PA2.md)                                       | Repo, protection, PR bị chặn, PR/commit xanh lại, CI run cho tag pa2, deliberate contract break.  | Rubric chỉ rõ file này ở root.                                           |
| [SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md) | Điểm tự nhận từng tiêu chí, bằng chứng cụ thể, tổng và phần chưa làm. Điền sau khi có bằng chứng. | Tên được yêu cầu; phải có trong ZIP. Repo giữ ở root để dễ tìm/đóng gói. |
| [AI-LOG.md](AI-LOG.md)                                 | Nhật ký ở mục 7.                                                                                  | Tên được rubric nêu; repo giữ ở root để phân biệt log PA#1.              |
| [README.md](README.md)                                 | Setup/check commands, spending cap; thông tin model/chi phí theo brief.                           | Hướng dẫn chính, dùng chung cho nhiều tiêu chí. Không thay thế PA2.md.   |

PA2.md, AI-LOG.md và SELF_ASSESSMENT_REPORT.md viết tiếng Anh. docs/pa2/README.md hiện tại là hướng dẫn tiếng Việt, không thay ba file đó.

Repo phải public; tag commit nộp là pa2 và push tag; ZIP gồm repo và .git (kèm tag `pa2`), không gồm `node_modules` và `.env`, tên `23127221-23127281-23127446_<final-total>.zip`; bản nộp hiện tại là `23127221-23127281-23127446_95.zip`. Tổng khớp SELF_ASSESSMENT_REPORT.md. Trước khi nộp: giải nén, `git checkout --detach refs/tags/pa2`, `npm ci`, `npm run check`. Một người nộp qua Google sinh viên; xem bảng honesty adjustment trong rubric trước khi chấm.

</details>

<details>
<summary>Ghi chú lưu trữ từ README PA2</summary>

Các ghi chú sau thuộc giai đoạn PA2. Vị trí file ở root là cấu trúc bản nộp tại tag `pa2`; trên nhánh PA3, hồ sơ được gom vào thư mục này.

## PA2 status - 2026-11-26

GET /places is implemented with Express and explicitly synthetic fixtures.
The adopted [contract](../contract/endpoint.md) defines public access, four
AND-combined filters, signed cursor pagination and RFC 9457 errors.
Submission links are in [PA2.md](PA2.md); scores and gaps are in
[SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md).

Repo đã có checks, CI chạy thật trên PR và protection cho `main`. Phần Luật đã có bằng chứng required check đỏ chặn merge rồi xanh sau khi sửa. Endpoint `GET /places` và HTTP contract tests đã có; deliberate contract break đã có [PR #2](https://github.com/Tienluat123/WebNC/pull/2) với CI đỏ khi trả 201 và xanh sau khi khôi phục 200. Bản nộp được định danh bằng tag `pa2`; [CI của tag](https://github.com/Tienluat123/WebNC/actions/workflows/ci.yml?query=event%3Apush+branch%3Apa2) phải xanh trên đúng commit trước khi đóng ZIP (xem [PA2.md](PA2.md)).

| Owner    | Scope                                            | Current state                                                           |
| -------- | ------------------------------------------------ | ----------------------------------------------------------------------- |
| Nghi Van | #2 Permissions/secrets, #5 contract and endpoint | Done; Free tier with no billing, no spending cap configured (disclosed) |
| Luat     | #3 commands, #4 required CI/protection           | Done; PR #1 red/green, branch protection; remote tag CI green           |
| Ninh     | #1 rules, #6 contract tests                      | Tests done; PR #2 has real contract CI red/green evidence               |
| All      | #7 AI log and submission                         | Total 95; tag pa2; ZIP 23127221-23127281-23127446_95.zip                |

## Setup và checks — Luật, rubric #3

Dùng **Node.js 22.23.2** (theo `.nvmrc`) và **npm 10.9.8**. Với fresh clone, clone URL repository ở trên, vào thư mục `WebNC` và checkout nhánh/tag chứa setup trước khi cài dependencies. Với bản nộp, dùng `git checkout --detach refs/tags/pa2` và xác minh SHA của tag; nhánh và tag cùng tên `pa2` có thể trỏ tới hai commit khác nhau. Từ thư mục repo đã checkout đúng commit/nhánh cần kiểm tra:

```sh
nvm install
nvm use
npm ci
```

Nếu không dùng nvm, cài đúng Node/npm ở trên trước khi chạy `npm ci`. Khi cài dependencies mới, commit cả `package.json` và `package-lock.json`.

| Check                            | Lệnh local và CI       |
| -------------------------------- | ---------------------- |
| Lint JavaScript / TypeScript     | `npm run lint`         |
| Kiểm tra format, không sửa file  | `npm run format:check` |
| Kiểm tra kiểu JS/TS và JSX React | `npm run typecheck`    |
| Tests bằng Node test runner      | `npm test`             |

Chạy toàn bộ: `npm run check`. Tự sửa format: `npm run format`. Trên nhánh PA3, `check` và CI còn chạy `npm run build` sau tests.

ESLint dùng recommended rules cho JS/TS; warning làm check thất bại. Typecheck bật `allowJs`, `checkJs`, `noEmit` và kiểm tra syntax/types khi JSDoc/type inference cung cấp thông tin; strictness không được bật để tránh biến JavaScript được nối nối sang TypeScript thành yêu cầu migration không cần thiết. Formatter bỏ qua dependencies, file sinh tự động, file môi trường, tài liệu gốc của thầy và hồ sơ PA1.

**Trạng thái hiện tại:** `backend/test/contract/places.test.js` chạy HTTP contract tests cho `GET /places`. Bản clone sạch tại `39c66e5` ngày 2026-11-26 đã qua `npm ci` và cả bốn checks, 35 tests, 0 failed. [Run CI của remote tag](https://github.com/Tienluat123/WebNC/actions/runs/45651154508) tại cùng commit cũng xanh. Deliberate contract break cho rubric #6 đã có CI đỏ/xanh trên PR #2 (xem [PA2.md](PA2.md)).

## CI và bằng chứng — Luật, rubric #4

[Workflow CI](../../.github/workflows/ci.yml) có job `checks`: checkout source, chọn Node theo `.nvmrc`, chạy `npm ci` rồi chạy cùng bốn lệnh trong bảng trên. Workflow nhận mọi PR, push vào `main`, push tag `pa2` hoặc `pa3`; có thể chạy thủ công khi workflow đã có trên default branch.

Đã kiểm chứng ngày 21/11/2026 trên [PR #1](https://github.com/Tienluat123/WebNC/pull/1):

| Bằng chứng                                                                                                                                                                            | Kết quả                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| [Protection](evidence/README.md)                                                                                                                                                      | `main` yêu cầu PR, bắt buộc `checks` từ GitHub Actions, up-to-date và áp dụng cả admin; tắt force push/xóa nhánh. |
| [Commit đỏ 868f505](https://github.com/Tienluat123/WebNC/commit/868f505b763e424efeae7cc7cfb044e4fe47fcf8), [run đỏ](https://github.com/Tienluat123/WebNC/actions/runs/44906808477)    | Format `package.json` sai; required check thất bại và PR bị chặn merge.                                           |
| [Commit sửa 2b3c61c](https://github.com/Tienluat123/WebNC/commit/2b3c61ce7116cf8d88e892c0896cdc7f213947eb), [run xanh](https://github.com/Tienluat123/WebNC/actions/runs/44907080432) | Khôi phục format; cả bốn checks xanh và PR hết bị chặn.                                                           |

Một bản clone mới từ GitHub tại `2b3c61c` cũng đã chạy `npm ci` và `npm run check` thành công với Node/npm ở trên. Hồ sơ [PA2.md](PA2.md) tập hợp ảnh, link và giới hạn của bằng chứng.

Tiếp tục giữ hai commit đỏ/sửa trong lịch sử; không tái dựng/rebase lịch sử bằng chứng và không push thẳng `main` sau khi bật protection. Bản nộp dùng `refs/tags/pa2`; xác minh SHA của tag trùng SHA [CI xanh](https://github.com/Tienluat123/WebNC/actions/workflows/ci.yml?query=event%3Apush+branch%3Apa2) trước khi đóng gói. ZIP được tạo từ clone đầy đủ, checkout đúng tag.

Bằng chứng cố tình phá **contract** ở mục #6: [PR #2](https://github.com/Tienluat123/WebNC/pull/2), commit đỏ `0662e90` ([run đỏ](https://github.com/Tienluat123/WebNC/actions/runs/45742980185)) và commit sửa `0688637` ([run xanh](https://github.com/Tienluat123/WebNC/actions/runs/45743114867)). Tests và contract không đổi trong hai commit; PR bị BLOCKED khi đỏ và CLEAN khi xanh. Bằng chứng format của PR #1 là phần riêng cho mục #4.

## Permissions, secrets and model budget

Assistant actions follow [PERMISSIONS.md](PERMISSIONS.md).
The backend currently reads only PORT and CURSOR_SECRET; both variable names
have empty values in .env.example. GET /places makes no model calls.

Run `python -X utf8 scripts/audit-secrets.py` for the local heuristic audit.
See [audit results and limitations](evidence/secrets-audit.md).

The team reports the following model-account configuration:

- Provider: Google Gemini API.
- Project: `travel-planner`.
- Model: `gemini-3.5-flash-lite`.
- Billing: Free tier; no billing account is linked to the project.
- API connectivity: successfully tested by a team member; no key or test output is stored here.
- Spending cap: none is configured. This is a separate fact from billing: the
  project is on the Free tier with no billing account, so it cannot currently incur
  charges, but the rubric's capped-key requirement is not met and the
  self-assessment discloses it.
- Synthetic full-itinerary benchmark: actual Free-tier cost USD 0; paid-tier
  equivalent USD 0.00162885 for one 84-input/1,293-output-token call. See the
  [measurement and limitations](evidence/model-cost-benchmark.md).

This is not a configured spending cap. It is the account's current no-billing/
Free-tier state: because no billing account or paid balance is active, the tool
does not currently generate paid charges. If billing is later enabled or the model
is switched to a paid service, the team must configure an enforced provider
spending cap and record it before using the key. A Free-tier usage limit or budget
notification alone must not be described as a hard paid-spending cap. See the
[Gemini API billing documentation](https://ai.google.dev/gemini-api/docs/billing).
No model key is committed or requested. A redacted account screenshot should
retain the project name, Free-tier badge and no-billing message while hiding the
email address and project identifier. The repository includes that
[redacted account evidence](evidence/gemini-free-tier-no-billing-2026-11-21.png).

</details>
