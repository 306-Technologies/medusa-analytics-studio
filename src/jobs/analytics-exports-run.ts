import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

import { analyticsLog } from "../shared/analytics/log"
import { claimAnalyticsExportWorkflow } from "../workflows/claim-analytics-export"
import { failAnalyticsExportWorkflow } from "../workflows/fail-analytics-export"
import { runAnalyticsExportWorkflow } from "../workflows/run-analytics-export"

const QUERY_CANCELED = "57014"

/** Shown to the admin user, so only messages written for them get through. */
export const exportFailureReason = (error: unknown): string => {
  if (typeof error === "object" && error !== null) {
    if (MedusaError.isMedusaError(error) && "message" in error) {
      return String(error.message)
    }
    if ("code" in error && error.code === QUERY_CANCELED) {
      return "The report took too long to run. Use a shorter period or a narrower GROUP BY."
    }
  }
  return "Something went wrong while making the file. Try again."
}

/** Works through the queue one export at a time. Returns at once if another instance is on it. */
export async function runAnalyticsExports(
  container: MedusaContainer
): Promise<number> {
  const log = analyticsLog(
    container.resolve(ContainerRegistrationKeys.LOGGER),
    "export"
  )
  let handled = 0
  for (;;) {
    const { result: attempt } =
      await claimAnalyticsExportWorkflow(container).run()
    if (!attempt) {
      return handled
    }
    const started = Date.now()
    try {
      const { result } = await runAnalyticsExportWorkflow(container).run({
        input: attempt,
      })
      log.info(
        `Export ${attempt.id} ready: ${result.row_count} rows in ${Date.now() - started}ms`
      )
    } catch (error) {
      log.error(
        `Export ${attempt.id} failed after ${Date.now() - started}ms`,
        error
      )
      await failAnalyticsExportWorkflow(container).run({
        input: { attempt, reason: exportFailureReason(error) },
      })
    }
    handled += 1
  }
}

// Exports normally start from their event; this picks up lost events and interrupted runs.
export default async function analyticsExportsRunJob(
  container: MedusaContainer
) {
  try {
    await runAnalyticsExports(container)
  } catch (error) {
    analyticsLog(
      container.resolve(ContainerRegistrationKeys.LOGGER),
      "export"
    ).error("Working through the export queue failed, retried next run", error)
  }
}

export const config = {
  name: "analytics-exports-run",
  schedule: "* * * * *",
}
