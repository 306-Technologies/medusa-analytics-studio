export const DASHBOARD_HREF = "/analytics-studio"
export const LIVE_HREF = "/analytics-studio/live"
export const REPORTS_HREF = "/analytics-studio/reports"
export const EXPORTS_HREF = "/analytics-studio/exports"
export const SQL_HREF = "/analytics-studio/sql"

export const NEW_REPORT_ID = "new"

export const exportDownloadUrl = (id: string): string =>
  `/admin/analytics/exports/${id}/download`

export const reportHref = (id: string): string => `${REPORTS_HREF}/${id}`
