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
  let failed = 0
  for (;;) {
    const { result } = await deleteOldAnalyticsExportsWorkflow(container).run({
      input: { before, limit: BATCH_SIZE, skip: failed },
    })
    deleted += result.deleted
    // Failed ones stay first in line, so step over them; tomorrow's run tries them again.
    failed += result.selected - result.deleted
    if (result.selected < BATCH_SIZE) {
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
