# 0001: Reports export to CSV in the background, listed in an Exports tab

Status: accepted
Date: 2026-12-21

## Context

- Store owners and accountants want report numbers in a spreadsheet. Today they can only read them on screen.
- The table shows 200 rows, and a report result holds at most 5,000 (`MAX_GROUPED_ROWS`). An export has to hold all of them.
- People want to start several exports and carry on working.
- Reports are totals per day, product, city and so on. They hold no customer names or emails.
- Reports read through a small read-only pool (3 connections by default), shared with the dashboard. Exports must not crowd it out.

## Decision

### Flow

1. **Export** calls `POST /admin/analytics/exports` with the report's name and query. The route resolves relative dates and the store's currency, so neither can shift while the export waits, then a workflow saves an `analytics_export` row as `queued` and emits an event.
2. A subscriber starts the queue. Medusa loads subscribers only on instances that do background work, so with a separate worker instance the export runs there. A job checks every minute for anything the event missed.
3. The worker runs the report, builds the CSV, saves it as a private file through Medusa's File Module and marks the row `ready`, or `failed` with a reason.
4. The person downloads it from the Exports tab.

### The table is the queue

- One export runs at a time for the whole store, oldest first. A partial unique index allows a single `running` row, so this holds across instances without keeping a database lock open during the upload.
- When one finishes, the worker takes the next.
- The worker touches the row every minute while it uploads, for at most 30 minutes. A `running` row untouched for 5 minutes was interrupted, for example by a restart. It goes back in the queue once, then fails. A worker can only finish the attempt it started, so a late one can't overwrite a retry.
- A report that errors, times out or passes 50,000 rows fails straight away with a message saying what to change. A partial file is never offered as complete.

The table lives in the `analyticsWorkspace` module, next to saved reports, because it is also data owned by one admin user. Stores then need a migration but no change to `medusa-config.ts`.

### Exports tab

- A new page under Analytics Studio, next to Reports and Live view. It lists report name, dates, status, row count and created time, newest first, with **Download** when ready and **Try again** when failed.
- It refreshes every few seconds while something is queued or running, and stops when nothing is.
- Clicking Export shows "Export started" with a link to the tab. If the person is still in Analytics Studio when it finishes, they see "Ready to download".
- If orders were left out for lack of an exchange rate, or facts were rebuilding, the row says so.

### Access and retention

- People see and download only their own exports. Every route filters by the signed-in user, and someone else's export is a 404.
- `GET /admin/analytics/exports/:id/download` streams the file. Storage links are never shown: they expire (1 hour by default on S3), and anyone holding one can use it.
- A daily job deletes the file and its row after 30 days.

### Where the button is

| Place            | What it exports                                                       |
| ---------------- | --------------------------------------------------------------------- |
| Report page      | The query last run, not unsaved edits in the query box                |
| Reports list     | The saved query                                                       |
| Dashboard widget | The widget's query with the dashboard's period and comparison applied |

- A `LIMIT` in the query is kept: a top 10 report exports 10 rows.
- Export is off until the first backfill finishes. The route refuses it too.
- The button and the tab are hidden when the workspace is `readOnly`, because every export writes a row.
- SQL reports and SQL widgets have no export button in this version.

### File contents

One header row, then one row per result row, in the order on screen. No totals row, title or notes, because they break pivot tables and imports. A report without `GROUP BY` has one row, its totals.

| Column              | When                             | Example                |
| ------------------- | -------------------------------- | ---------------------- |
| Each dimension      | Always                           | `day`, `product`       |
| `previous_<time>`   | Comparison, grouped by time only | `previous_day`         |
| Each metric         | Always                           | `total_sales`          |
| `previous_<metric>` | Comparison                       | `previous_total_sales` |
| `currency`          | Any money metric                 | `CAD`                  |

- Headers are the query language names, not the labels on screen. The README already documents those names, and labels can then be reworded without breaking anyone's import. Renaming or removing a header is a breaking change.
- Comparison rows in a time series are matched by position, so the previous date can't be worked out once rows are sorted. The engine adds it to each row as a new `compare_key` field. It is empty when the previous period has no matching date.

| Value                  | Written as                                                              |
| ---------------------- | ----------------------------------------------------------------------- |
| Money                  | Plain decimal with the currency's own decimals: `12699.00`, JPY `12699` |
| Counts                 | Plain number: `203`                                                     |
| `day`, `week`, `month` | ISO date. Weeks are their Monday, months their first day                |
| `day_of_week`          | 1 to 7, Monday is 1                                                     |
| `hour_of_day`          | 0 to 23                                                                 |
| `country`              | Two-letter code: `CA`                                                   |
| Unknown                | Empty cell                                                              |

### File format

- UTF-8 with a byte order mark, so Excel reads accented characters correctly. Comma separated, CRLF line endings, quoted as in RFC 4180.
- **Formula injection:** a text cell gets a leading `'` when it starts with `=`, `+`, `-`, `@`, their full-width forms, a tab or a line break. Numbers are written by us and never prefixed, so `-50.00` stays a number.
- **Filename:** `<report-name>_<since>_<until>.csv`, for example `sales-by-product_2026-11-23_2026-12-22.csv`. Dates are the resolved ones, never `today` or `-30d`. The name is lowercased, anything but letters and digits becomes `-`, and an empty name becomes `report`.

### Engine changes

- The row cap becomes a setting of the run: 5,000 for screens, 50,000 for exports. The query route doesn't expose it, and exports skip the report cache. The read-only connection and statement timeout still apply.
- The comparison query sends each row's key as its own bound parameter. Postgres allows 65,535 per statement, so 50,000 rows with two dimensions would fail. The keys move to one array parameter per dimension.

### Rejected

- **Building the file in the browser.** Instant for small reports, but it ties the export to an open page, keeps no history and still needs the server for large ones.
- **Medusa's sidebar notifications.** The bell checks once a minute, links in old notifications expire, and before Medusa 2.23 other admins can read them through the API. They also need the `feed` provider, which a store may have replaced. One can be added later as an extra signal.
- **Several exports at once.** Most take seconds, so a queue costs little and protects the database.
- **A CSV library.** We only write CSV, and the injection and number rules would be ours anyway.

## Consequences

- This is a minor release: a new table, page and routes. The README documents the headers, value formats, storage needs and 30-day retention.
- Small exports take a few seconds instead of being instant.
- The report runs again, so numbers can differ slightly from a screen loaded earlier.
- Without a separate worker instance, exports run in the main server's background. One export can then briefly use the whole report pool and slow the dashboard.
- Production stores need shared file storage such as S3. Medusa's local provider is for development: its files can be opened by anyone with the URL, and other instances can't read them.
- `jobsEnabled: false` (`sales-facts`) doesn't stop exports, or they would stay queued forever. Medusa's worker mode decides where they run.
- Scripts reading the file must skip the byte order mark (`utf-8-sig` in Python).
- A product named `-20% bundle` exports as `'-20% bundle`. No escape is both safe and lossless, and [OWASP](https://owasp.org/www-community/attacks/CSV_Injection) notes Excel can drop it when a file is saved and reopened.
- Where Excel expects semicolons (much of Europe), double-clicking the file puts everything in one column. Data > From Text/CSV works. A separator choice can come later.
- Outside time series, the comparison covers only rows in the current period, as on screen. A product that sold last period but not in this one is missing.
- Later: SQL reports, sidebar notifications, % change columns, column choice, Excel files, scheduled emails.

We know it works when:

1. A report with more than 5,000 rows exports all of them, with and without a comparison on two dimensions. More than 50,000 fails with a clear reason.
2. Five exports started together all finish, one at a time, also with two instances running.
3. Restarting the server during an export doesn't lose it.
4. One admin can't list or download another's export.
5. The file's values match the report, and an export started before midnight keeps its dates.
6. A product named `=1+1` shows as text, and `Café` shows correctly, in Excel, Google Sheets and Numbers.
7. After 30 days both the file and the row are gone.
