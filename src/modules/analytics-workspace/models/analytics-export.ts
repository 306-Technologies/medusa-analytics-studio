import { model } from "@medusajs/framework/utils"

// The rows are also the queue: "queued" ones wait, oldest first.
const AnalyticsExport = model
  .define("analytics_export", {
    id: model.id({ prefix: "anexp" }).primaryKey(),
    user_id: model.text(),
    name: model.text(),
    query: model.text(),
    since: model.text(),
    until: model.text(),
    // The store's currency when queued, so a changed default can't switch it meanwhile.
    currency: model.text().nullable(),
    status: model
      .enum(["queued", "running", "ready", "failed"])
      .default("queued"),
    attempts: model.number().default(0),
    row_count: model.number().nullable(),
    error: model.text().nullable(),
    warning: model.text().nullable(),
    file_id: model.text().nullable(),
    started_at: model.dateTime().nullable(),
  })
  .indexes([
    {
      name: "IDX_analytics_export_user_created",
      on: ["user_id", "created_at"],
      where: "deleted_at is null",
    },
    {
      name: "IDX_analytics_export_queued",
      on: ["created_at"],
      where: "status = 'queued' and deleted_at is null",
    },
    // At most one row can be running, so one export runs at a time across every instance.
    {
      name: "IDX_analytics_export_one_running",
      on: ["status"],
      unique: true,
      where: "status = 'running' and deleted_at is null",
    },
  ])

export default AnalyticsExport
