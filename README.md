<br>

<p align="center">
  <a href="https://www.306technologies.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/lockup-dark.svg"><img alt="Medusa × 306 Technologies" src="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/lockup-light.svg" height="40"></picture></a>
</p>

<br>

<p align="center">
  <img alt="Medusa Analytics Studio" src="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/hero.webp" width="100%">
</p>

<h1 align="center">Medusa Analytics Studio</h1>

<p align="center">
  Sales reports, dashboards, a live view and a read-only SQL editor for the Medusa Admin.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@306technologies/medusa-analytics-studio"><img src="https://img.shields.io/npm/v/@306technologies/medusa-analytics-studio?color=18181B" alt="npm version"></a>
  <a href="https://docs.medusajs.com"><img src="https://img.shields.io/badge/Medusa-v2.19%2B-18181B" alt="Medusa v2.19+"></a>
  <a href="https://github.com/306-Technologies/medusa-analytics-studio/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-18181B" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="#options">Options</a> ·
  <a href="#add-your-own-views">Reporting views</a> ·
  <a href="#query-language">Query language</a> ·
  <a href="#safety">Safety</a>
</p>

<br>

`@306technologies/medusa-analytics-studio` · Analytics for the Medusa Admin: sales reports, a customisable dashboard, a live view of today's orders and an optional read-only SQL editor. Reports read from pre-computed sales facts, not raw orders, on their own read-only connection pool, so they never slow down checkout.

<br>

<table align="center">
  <tr>
    <td align="center">
      <br>
      <b>Built by <a href="https://www.306technologies.com">306 Technologies</a></b>
      <br>
      Medusa & headless commerce experts. Senior-led engineering, accelerated by AI.
      <br><br>
      <a href="https://www.306technologies.com"><img src="https://img.shields.io/badge/Website-306%20Technologies-111827?logo=google-chrome" alt="306 Technologies website"></a>
      <a href="https://cal.com/team/306-technologies/meeting-with-raj?overlayCalendar=true"><img src="https://img.shields.io/badge/Book%20a%20Call-30%20min-2563EB?logo=google-calendar&logoColor=white" alt="Book a call"></a>
      <a href="mailto:info@306technologies.com"><img src="https://img.shields.io/badge/Contact-info%40306technologies.com-10B981?logo=minutemailer&logoColor=white" alt="Email 306 Technologies"></a>
      <br><br>
    </td>
  </tr>
</table>

<br>

## Features

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img alt="Dashboard" src="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/dashboard.webp"><br><br>
      <b>Dashboard</b>
    </td>
    <td width="50%" align="center" valign="top">
      <img alt="Reports" src="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/reports.webp"><br><br>
      <b>Reports</b>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img alt="Live view" src="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/live-view.webp"><br><br>
      <b>Live view</b>
    </td>
    <td width="50%" align="center" valign="top">
      <img alt="SQL mode" src="https://raw.githubusercontent.com/306-Technologies/medusa-analytics-studio/main/.github/assets/sql-mode.webp"><br><br>
      <b>SQL mode</b>
    </td>
  </tr>
</table>

- **Dashboard**: drag-and-drop tiles, each a saved report with its own chart.
- **Reports**: built-in reports and your own, written in a small query language with a visual editor and 19 chart types.
- **CSV export**: any report or dashboard tile, all rows, made in the background. See [Exports](#exports).
- **Live view**: today's orders, active carts and checkouts on a globe, refreshed every 10 seconds.
- **SQL mode** (optional, off by default): admin-written SQL over curated reporting views, as a restricted read-only Postgres role.
- **Sales facts**: per-order and per-line facts plus daily rollups, kept current from order and refund events, with currency conversion and a store-wide reporting timezone.
- **Read-only by design**: see [Safety](#safety).

<br>

## Requirements

- Medusa `2.19.0` or later (any 2.x from 2.19). Keep all `@medusajs/*` packages in your project on the same version.
- PostgreSQL (tested with 16).
- Redis recommended in production (`REDIS_URL`): report caching, queued events and one-instance-at-a-time jobs.

<br>

## Install

### 1. Add the package

```bash
yarn add @306technologies/medusa-analytics-studio
```

### 2. Register the plugin

Register the plugin, then list its modules under `modules` so each one gets its own options. A plugin's `options` would otherwise go to every module alike.

```ts
// medusa-config.ts
import { defineConfig } from "@medusajs/framework/utils"

const plugin = "@306technologies/medusa-analytics-studio"

module.exports = defineConfig({
  // projectConfig: { ... },
  plugins: [{ resolve: plugin, options: {} }],
  modules: [
    {
      resolve: `${plugin}/modules/analytics-workspace`,
      options: { readOnly: false },
    },
    {
      resolve: `${plugin}/modules/sales-facts`,
      options: { jobsEnabled: true },
    },
    {
      resolve: `${plugin}/modules/analytics-reader`,
      options: {
        databaseUrl: process.env.ANALYTICS_DATABASE_URL,
        separateDatabase: Boolean(process.env.ANALYTICS_DATABASE_URL),
      },
    },
    {
      resolve: `${plugin}/modules/analytics-sql`,
      options: {
        disabled: process.env.ANALYTICS_SQL_DISABLED !== "false",
        password: process.env.ANALYTICS_SQL_PASSWORD,
        analyticsDatabaseUrl: process.env.ANALYTICS_DATABASE_URL,
        allowPrimary: process.env.ANALYTICS_SQL_ALLOW_PRIMARY === "true",
        mainDatabaseUrl: process.env.DATABASE_URL,
        reportingViews: ["sales_daily", "analytics_reports_daily"],
        ssl: process.env.ANALYTICS_SQL_SSL !== "false",
      },
    },
  ],
})
```

SQL mode stays off until you set `ANALYTICS_SQL_DISABLED=false` and `ANALYTICS_SQL_PASSWORD`. It runs on the replica in `ANALYTICS_DATABASE_URL`, or on the primary only with `ANALYTICS_SQL_ALLOW_PRIMARY=true`. TLS is on unless you set `ANALYTICS_SQL_SSL=false` (for example, a local database without TLS). Add the names to your `.env.template`:

```bash
ANALYTICS_DATABASE_URL=
ANALYTICS_SQL_DISABLED=true
ANALYTICS_SQL_PASSWORD=
ANALYTICS_SQL_ALLOW_PRIMARY=false
ANALYTICS_SQL_SSL=true
```

### 3. Migrate and start

Then run the migrations and start Medusa:

```bash
npx medusa db:migrate
npx medusa develop
```

> **Large store?** On a large store (hundreds of thousands of orders or more), build the analytics indexes on `order` and `cart` without blocking checkout before the first `db:migrate`; the migration then finds them and does nothing:
>
> ```bash
> psql "$DATABASE_URL" -f node_modules/@306technologies/medusa-analytics-studio/sql/create-indexes-concurrently.sql
> ```

> **First run:** the first backfill of sales facts runs within five minutes of boot. Until it finishes, reports show that they are still filling.

### 4. Set your reporting timezone

Reports decide which day (and hour) an order belongs to using one store-wide **reporting timezone**. It starts as `UTC`, so an order placed at 11pm in New York lands on the next day.

Set it once in **Settings → Store → Reporting timezone** to the timezone you run the business in. It applies to every admin user and every report.

Changing it later is safe:

- Facts rebuild in the background in the new timezone, within a few minutes (longer on a large store).
- Until the rebuild finishes, reports keep the old timezone and show a "Switching to …" notice.
- Past days are re-split, so daily numbers shift. Totals over a period don't change.

<br>

## Options

### `analytics-reader`

| Option               | Default           | Description                                                                    |
| -------------------- | ----------------- | ------------------------------------------------------------------------------ |
| `databaseUrl`        | the main database | Where reports read from, for example a read replica.                           |
| `separateDatabase`   | `false`           | `true` when `databaseUrl` is not the main database. Requires `databaseUrl`.    |
| `poolMax`            | `3`               | Most connections the report pool may hold.                                     |
| `statementTimeoutMs` | `15000`           | Postgres cancels any report query running longer than this.                    |
| `ssl`                | `false`           | TLS for the report pool. Encrypts, but does not verify the server certificate. |

### `sales-facts`

| Option        | Default                  | Description                                                                                                            |
| ------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `jobsEnabled` | `true`                   | Run the backfill, drain, reconcile and exchange-rate jobs. Set `false` on instances that should leave them to another. |
| `fxUrl`       | Frankfurter's public API | A Frankfurter-compatible `https` URL for exchange rates, or `"off"`.                                                   |
| `database`    | the shared connection    | Medusa module database options, to give the facts their own small pool.                                                |

### `analytics-workspace`

| Option       | Default | Description                                                                                                                                                                                                              |
| ------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `readOnly`   | `false` | Tells the admin the host refuses writes (for example a public demo), so saved reports and the dashboard stay in the browser, and exports are hidden. It does not block writes itself: pair it with your own write guard. |
| `hideCredit` | `false` | Hides the small "Built by 306 Technologies" line under the dashboard.                                                                                                                                                    |

### `analytics-sql`

SQL mode stays off unless `disabled` is explicitly `false`, a password is set, and the role and replica checks pass.

| Option                 | Default  | Description                                                                                  |
| ---------------------- | -------- | -------------------------------------------------------------------------------------------- |
| `disabled`             | required | `true` turns SQL mode off whatever else is set.                                              |
| `password`             | none     | Password for the `reporting_reader` role: at least 16 printable ASCII characters, no spaces. |
| `analyticsDatabaseUrl` | none     | The read replica SQL mode runs on.                                                           |
| `allowPrimary`         | `false`  | Run on the primary when there is no replica.                                                 |
| `mainDatabaseUrl`      | none     | The primary, where the role and its grants are set up.                                       |
| `reportingViews`       | none     | Views the role may read: names, `"prefix_*"` or `"*"`.                                       |
| `poolMax`              | `2`      | Connections per instance.                                                                    |
| `connectionLimit`      | `5`      | The role's connection limit.                                                                 |
| `ssl`                  | required | TLS for SQL-mode connections. Encrypts, but does not verify the server certificate.          |

When the app's database user can create roles, the role is set up at boot. Otherwise add this one-line script to your app, so the command the admin suggests has a stable path:

```ts
// src/scripts/setup-sql-role.ts
export { default } from "@306technologies/medusa-analytics-studio/scripts/setup-sql-role"
```

Then print the statements for a database admin:

```bash
yarn medusa exec ./src/scripts/setup-sql-role.ts print
```

The output holds the password's SCRAM verifier: treat it as a secret. Use a random password of 32 or more characters.

<br>

## Add your own views

SQL mode reads only views in the `reporting` schema, so data from your own modules (loyalty points, subscriptions, B2B accounts) needs a view there. The plugin ships `sales_daily` and `analytics_reports_daily`. Build yours with the same helper, in a migration of one of your app's modules:

```ts
// src/modules/loyalty/migrations/Migration20260101000000.ts
import { Migration } from "@medusajs/framework/mikro-orm/migrations"
import {
  dropReportingView,
  reportingView,
} from "@306technologies/medusa-analytics-studio/shared/analytics/reporting-view"

export class Migration20260101000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      reportingView({
        name: "loyalty_points_daily",
        comment: "Loyalty points earned and spent per day",
        sql: `
          select created_at::date as day,
                 sum(points) filter (where points > 0) as earned,
                 -sum(points) filter (where points < 0) as spent
          from loyalty_transaction
          where deleted_at is null
          group by 1`,
        columns: {
          day: "Day, in UTC",
          earned: "Points earned",
          spent: "Points spent",
        },
      })
    )
  }

  override async down(): Promise<void> {
    this.addSql(dropReportingView("loyalty_points_daily"))
  }
}
```

- `reportingView` creates the `reporting` schema if needed, then `create or replace view reporting.<name>` with your `select`, and the view and column comments. The SQL editor shows those comments in its views panel.
- `name` and column names: lowercase letters, digits and `_`, starting with a letter, at most 63 characters.
- `sql` is one `select` (or `with ... select`). A trailing `;` is dropped.
- The view runs with its owner's rights, so it may join any table, and SQL mode sees only the columns you select. Leave out customer details (emails, names, addresses) unless admins should query them.
- `create or replace` can only add columns at the end. To rename, remove or reorder columns, call `dropReportingView(name)` first in the same migration.

Then:

1. Run `npx medusa db:migrate`.
2. Add the view to `reportingViews` (`"loyalty_points_daily"`, or a prefix such as `"loyalty_*"`). A view that isn't listed shows as "Not enabled yet" in the views panel, and SQL mode can't read it.
3. Restart the app. Grants are applied at boot, on the primary: the role is granted `select` on each listed view and loses access to every other view in the schema. Running the `setup-sql-role` script without `print` applies them too.

On a streaming read replica, the views and grants arrive by replication. They don't need to be created there.

<br>

## Query language

```text
FROM sales
SHOW total_sales, orders
GROUP BY month
SINCE -12m UNTIL today
COMPARE TO previous_year
ORDER BY total_sales DESC
LIMIT 10
CURRENCY eur
```

- **Metrics**: `orders`, `gross_sales`, `discounts`, `returns`, `refunds`, `net_sales`, `shipping`, `taxes`, `total_sales`, `average_order_value`, `units`, `returned_units`, `net_units`, `customers`, `new_customers`, `returning_customers`.
- **Dimensions** (up to two): `day`, `week`, `month`, `day_of_week`, `hour_of_day`, `country`, `city`, `sales_channel`, `customer_type`, `product`, `variant`.
- **Dates**: `today`, `yesterday`, `-30d`, `-4w`, `-3m`, `-1y` or `2026-01-31`.
- **Compare**: `previous_period` or `previous_year`.

Reports can also be run without HTTP:

```ts
const reader = container.resolve("analyticsReader")
const result = await reader.runReport(
  "FROM sales SHOW orders SINCE -6d UNTIL today",
  { currency: "eur", timezone: "UTC" }
)
```

<br>

## Exports

**Export** on a report, in the reports list or on a dashboard tile queues a CSV of that report, with the same dates, sort, currency and comparison. The file appears on the **Exports** page. SQL reports can't be exported.

- **One at a time**: exports run on your worker instances, one at a time across all of them, oldest first. `jobsEnabled: false` does not stop them.
- **All rows**: up to 50,000 (screens show 5,000). A larger report fails and says so, it is never cut short. A `LIMIT` in the query is kept.
- **Private**: admin users see and download only their own exports.
- **Kept 30 days**: then the file and its entry are deleted.

Files are stored through Medusa's [File Module](https://docs.medusajs.com/resources/infrastructure-modules/file). In production use shared storage such as S3: with the local provider, a file made on one instance can't be downloaded from another, and Medusa serves its files publicly to anyone who knows the URL.

The first row holds the column names, which don't change between releases:

| Column              | Value                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Each dimension      | `day`, `product`, ... as in the query language. Empty when unknown.                                                                           |
| `previous_<time>`   | With a comparison, grouped by `day`, `week` or `month` alone: the date compared with, as `previous_day`, `previous_week` or `previous_month`. |
| Each metric         | `total_sales`, `orders`, ... as plain numbers. Money has the currency's decimals: `12699.00`.                                                 |
| `previous_<metric>` | With a comparison: the metric in the earlier period.                                                                                          |
| `currency`          | `CAD`, when the report has a money metric.                                                                                                    |

Dates are `2026-01-31` (a week is its Monday, a month its first day), `day_of_week` is 1 for Monday to 7, `hour_of_day` is 0 to 23, and `country` is a two-letter code. Files are UTF-8 and open directly in Excel. Text that a spreadsheet would run as a formula gets a leading `'`.

<br>

## Safety

Reports cannot write to your database. Each layer holds on its own:

1. The query language accepts only its own clauses and listed metric and dimension names. The server builds the SQL; values are bound parameters.
2. Every report query runs in its own transaction that starts `SET TRANSACTION READ ONLY` with a local statement timeout, so nothing a query does to the session can make a later one writable.
3. The reader runs only a single `SELECT` or `WITH` statement with no write keywords, and refuses functions that could change the session, take locks or reach outside the database.
4. Every report connection is opened with `default_transaction_read_only = on`, and one whose setting cannot be confirmed is discarded.

SQL mode runs as a role that can read only the listed views, inside a read-only transaction with a statement timeout, a 5,000-row cap and a 10 MB result cap. It turns itself off if the role can read anything else, or create objects on the primary.

<br>

## Admin

- **Analytics Studio** in the sidebar, at `/app/analytics-studio`: dashboard, reports, exports, live view.
- **SQL** at `/app/analytics-studio/sql`, only when SQL mode is on.
- **Reporting timezone** widget on the store details page (see [step 4](#4-set-your-reporting-timezone)).

<br>

## Development

```bash
npm install
npm run build       # compile to .medusa/server
npm run dev         # rebuild on change, for a Medusa app linked to this plugin
npm run test:unit
npm run check-types
npm run lint
npm run format
```

Generate migrations for a changed model with `npx medusa plugin:db:generate`.

Every change needs an entry in [CHANGELOG.md](CHANGELOG.md), and releases follow [Semantic Versioning](https://semver.org/).

Issues and pull requests are welcome at [github.com/306-Technologies/medusa-analytics-studio](https://github.com/306-Technologies/medusa-analytics-studio). Accepted changes are applied upstream and released from there, so a merged pull request appears in the next release.

<br>

## Links

- **Website:** [306technologies.com](https://www.306technologies.com)
- **Book a call:** [30 min with 306 Technologies](https://cal.com/team/306-technologies/meeting-with-raj?overlayCalendar=true)
- **Email:** [info@306technologies.com](mailto:info@306technologies.com)

<br>

## License

[MIT](LICENSE) © 306 Technologies
