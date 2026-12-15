# Published class dataset

These three JSON files are copied byte-for-byte from the product owners'
[data folder](https://github.com/DuyITLOR/ai-travel-planner/tree/main/data), checked
on 2026-12-08 at upstream commit `2d9d136`. The publisher's verification date and
internal adapter version remain 2026-11-24. Public source metadata does not imply
that this team independently checked each venue or owns its catalogue.

| File | SHA-256 |
| --- | --- |
| `places.json` | `9c31f024671b567b65a8f541c1d0a5a3cd2efe9087b4117a7d7630207042fc2d` |
| `menu_items.json` | `a230b0e51f1d59d7be6ec67123cc74960dff837198d6bcb8d4050b6937eb2e95` |
| `travel_time_matrix.json` | `98d14d6369938a35e51482ca44207a649cb75052dfa5ca80a9ed8d59e751f535` |

Do not format or edit the raw files. Normalization belongs in
`backend/src/data/class-dataset.js`. The restoration adds the publisher's image/
verification metadata and source-note changes; ticket prices, opening-hour
intervals, menu values and travel matrix values match the previous local copy.
The app currently projects its existing public fields and category icons rather
than embedding the publisher's image files.

## Dev-set weather

`weather.json` is the lecturer's frozen dev-set forecast (`travel-eval/dev-set/weather.json`,
December 14–22, 2026), copied byte-for-byte as `travel-eval/README.md` instructs so that
`eval.mjs --data backend/data/class` and the agent command read the same weather. The web app
does not read it; it uses the live Open-Meteo forecast.
