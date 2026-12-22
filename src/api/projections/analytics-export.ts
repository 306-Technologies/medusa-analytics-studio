import type { AnalyticsExportRecord } from "../../modules/analytics-workspace/service"
import type { ReportExport } from "../../shared/analytics/types"

/** Without the file id: downloads go through their own route. */
export const toReportExport = (
  record: AnalyticsExportRecord
): ReportExport => ({
  id: record.id,
  name: record.name,
  query: record.query,
  since: record.since,
  until: record.until,
  status: record.status,
  row_count: record.row_count,
  error: record.error,
  warning: record.warning,
  created_at: new Date(record.created_at).toISOString(),
})
