import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { analyticsLog } from "../shared/analytics/log"
import { deleteOldAnalyticsExportsWorkflow } from "../workflows/delete-old-analytics-exports"

export const EXPORT_RETENTION_DAYS = 30
const BATCH_SIZE = 100

export async function runAnalyticsExportsCleanup(
  container: MedusaContainer,
  now = Date.now()
): Promise<number> {
  const before = new Date(
    now - EXPORT_RETENTION_DAYS * 86_400_000
  ).toISOString()
  let deleted = 0
  for (;;) {
    const { result } = await deleteOldAnalyticsExportsWorkflow(container).run({
      input: { before, limit: BATCH_SIZE },
    })
    deleted += result.deleted
    // A batch with failures would come back the same, so the rest waits for tomorrow.
    if (result.selected < BATCH_SIZE || result.deleted < result.selected) {
      return deleted
    }
  }
}

export default async function analyticsExportsCleanupJob(
  container: MedusaContainer
) {
  const log = analyticsLog(
    container.resolve(ContainerRegistrationKeys.LOGGER),
    "export"
  )
  try {
    const deleted = await runAnalyticsExportsCleanup(container)
    if (deleted) {
      log.info(
        `Deleted ${deleted} exports older than ${EXPORT_RETENTION_DAYS} days`
      )
    }
  } catch (error) {
    log.error("Deleting old exports failed, retried tomorrow", error)
  }
}

export const config = {
  name: "analytics-exports-cleanup",
  schedule: "45 3 * * *",
}
