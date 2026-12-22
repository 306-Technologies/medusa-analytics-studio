import type { SqlEntityManager } from "@medusajs/framework/mikro-orm/postgresql"
import type { Context, InferTypeOf } from "@medusajs/framework/types"
import {
  InjectManager,
  MedusaContext,
  MedusaError,
  MedusaService,
} from "@medusajs/framework/utils"

import AnalyticsDashboard from "./models/analytics-dashboard"
import AnalyticsExport from "./models/analytics-export"
import AnalyticsReport from "./models/analytics-report"

export type AnalyticsReportRecord = InferTypeOf<typeof AnalyticsReport>
export type AnalyticsDashboardRecord = InferTypeOf<typeof AnalyticsDashboard>
export type AnalyticsExportRecord = InferTypeOf<typeof AnalyticsExport>

/** One try at an export. A worker may only finish the attempt it claimed. */
export type ExportAttempt = { id: string; attempt: number }

export const MAX_EXPORT_ATTEMPTS = 2
/** A working export is touched every minute, so one untouched this long was cut off. */
export const EXPORT_STALE_MINUTES = 5

const UNIQUE_VIOLATION = "23505"

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === UNIQUE_VIOLATION

const managerOf = (manager: SqlEntityManager | undefined): SqlEntityManager => {
  if (!manager) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Exports need a database connection."
    )
  }
  return manager
}

export type AnalyticsWorkspaceOptions = {
  /** The host refuses writes, so the admin keeps reports in the browser. */
  readOnly?: boolean
  /** Hides the small "Built by 306 Technologies" line under the dashboard. */
  hideCredit?: boolean
}

export const resolveWorkspaceReadOnly = (
  options: AnalyticsWorkspaceOptions | null | undefined
): boolean => {
  const readOnly = options?.readOnly ?? false
  if (typeof readOnly !== "boolean") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "analyticsWorkspace: readOnly must be true or false"
    )
  }
  return readOnly
}

export const resolveWorkspaceHideCredit = (
  options: AnalyticsWorkspaceOptions | null | undefined
): boolean => {
  const hideCredit = options?.hideCredit ?? false
  if (typeof hideCredit !== "boolean") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "analyticsWorkspace: hideCredit must be true or false"
    )
  }
  return hideCredit
}

class AnalyticsWorkspaceService extends MedusaService({
  AnalyticsReport,
  AnalyticsDashboard,
  AnalyticsExport,
}) {
  protected readonly readOnly_: boolean
  protected readonly hideCredit_: boolean

  constructor(container: object, options?: AnalyticsWorkspaceOptions) {
    super(container)
    this.readOnly_ = resolveWorkspaceReadOnly(options)
    this.hideCredit_ = resolveWorkspaceHideCredit(options)
  }

  async isReadOnly(): Promise<boolean> {
    return this.readOnly_
  }

  async hidesCredit(): Promise<boolean> {
    return this.hideCredit_
  }

  async findUserReport(
    userId: string,
    id: string
  ): Promise<AnalyticsReportRecord | null> {
    const [report] = await this.listAnalyticsReports(
      { id, user_id: userId },
      { take: 1 }
    )
    return report ?? null
  }

  async findUserDashboard(
    userId: string
  ): Promise<AnalyticsDashboardRecord | null> {
    const [dashboard] = await this.listAnalyticsDashboards(
      { user_id: userId },
      { take: 1 }
    )
    return dashboard ?? null
  }

  async findUserExport(
    userId: string,
    id: string
  ): Promise<AnalyticsExportRecord | null> {
    const [found] = await this.listAnalyticsExports(
      { id, user_id: userId },
      { take: 1 }
    )
    return found ?? null
  }

  /** Exports cut off by a restart go back in the queue, or fail once out of attempts. */
  @InjectManager()
  async recoverStaleExports(
    @MedusaContext() sharedContext: Context<SqlEntityManager> = {}
  ): Promise<number> {
    const rows = await managerOf(sharedContext.manager).execute<
      { id: string }[]
    >(
      `update analytics_export
       set status = case when attempts >= ? then 'failed' else 'queued' end,
           error = case when attempts >= ?
             then 'The export was interrupted twice. Try again.' end,
           updated_at = now()
       where status = 'running' and deleted_at is null
         and updated_at < now() - make_interval(mins => ?)
       returning id`,
      [MAX_EXPORT_ATTEMPTS, MAX_EXPORT_ATTEMPTS, EXPORT_STALE_MINUTES]
    )
    return rows.length
  }

  /** Takes the oldest queued export, or null when none waits or one is running already. */
  @InjectManager()
  async claimNextExport(
    @MedusaContext() sharedContext: Context<SqlEntityManager> = {}
  ): Promise<ExportAttempt | null> {
    try {
      const [row] = await managerOf(sharedContext.manager).execute<
        ExportAttempt[]
      >(
        `update analytics_export
         set status = 'running', attempts = attempts + 1, started_at = now(),
             updated_at = now()
         where id = (
           select id from analytics_export
           where status = 'queued' and deleted_at is null
           order by created_at, id
           limit 1
           for update
         )
         and not exists (
           select 1 from analytics_export
           where status = 'running' and deleted_at is null
         )
         returning id, attempts as attempt`
      )
      return row ?? null
    } catch (error) {
      // Another instance claimed one in the same moment: the index allows a single running row.
      if (isUniqueViolation(error)) {
        return null
      }
      throw error
    }
  }

  /** Shows that this attempt is still being worked on. False when it was given up on. */
  @InjectManager()
  async touchExport(
    attempt: ExportAttempt,
    @MedusaContext() sharedContext: Context<SqlEntityManager> = {}
  ): Promise<boolean> {
    const rows = await managerOf(sharedContext.manager).execute<
      { id: string }[]
    >(
      `update analytics_export
       set updated_at = now()
       where id = ? and attempts = ? and status = 'running'
       returning id`,
      [attempt.id, attempt.attempt]
    )
    return rows.length > 0
  }

  /** False when this attempt was given up on meanwhile, so its result must be dropped. */
  @InjectManager()
  async completeExport(
    attempt: ExportAttempt,
    file: { file_id: string; row_count: number; warning: string | null },
    @MedusaContext() sharedContext: Context<SqlEntityManager> = {}
  ): Promise<boolean> {
    const rows = await managerOf(sharedContext.manager).execute<
      { id: string }[]
    >(
      `update analytics_export
       set status = 'ready', file_id = ?, row_count = ?, warning = ?,
           error = null, updated_at = now()
       where id = ? and attempts = ? and status = 'running'
       returning id`,
      [file.file_id, file.row_count, file.warning, attempt.id, attempt.attempt]
    )
    return rows.length > 0
  }

  @InjectManager()
  async failExport(
    attempt: ExportAttempt,
    reason: string,
    @MedusaContext() sharedContext: Context<SqlEntityManager> = {}
  ): Promise<boolean> {
    const rows = await managerOf(sharedContext.manager).execute<
      { id: string }[]
    >(
      `update analytics_export
       set status = 'failed', error = ?, updated_at = now()
       where id = ? and attempts = ? and status = 'running'
       returning id`,
      [reason, attempt.id, attempt.attempt]
    )
    return rows.length > 0
  }
}

export default AnalyticsWorkspaceService
