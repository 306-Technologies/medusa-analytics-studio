import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"
import { analyticsLog } from "../../../shared/analytics/log"

export type DeleteOldAnalyticsExportsStepInput = {
  before: string
  limit: number
  /** Older ones to step over, because deleting them failed earlier in this run. */
  skip: number
}

// No compensation: a deleted file can't be brought back.
export const deleteOldAnalyticsExportsStep = createStep(
  "delete-old-analytics-exports",
  async (input: DeleteOldAnalyticsExportsStepInput, { container }) => {
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    const files = container.resolve(Modules.FILE)
    const log = analyticsLog(
      container.resolve(ContainerRegistrationKeys.LOGGER),
      "export"
    )
    const old = await service.listAnalyticsExports(
      {
        created_at: { $lt: new Date(input.before) },
        status: ["ready", "failed"],
      },
      {
        take: input.limit,
        skip: input.skip,
        order: { created_at: "ASC", id: "ASC" },
      }
    )

    const deleted: string[] = []
    for (const entry of old) {
      try {
        if (entry.file_id) {
          await files.deleteFiles(entry.file_id)
          // The S3 provider logs a refused delete instead of throwing, so look.
          const kept = await files.getAsBuffer(entry.file_id).then(
            () => true,
            () => false
          )
          if (kept) {
            log.warn(
              `Storage kept the file of export ${entry.id}, tried again next run`
            )
            continue
          }
        }
        deleted.push(entry.id)
      } catch (error) {
        log.warn(
          `Deleting the file of export ${entry.id} failed, kept for the next run`,
          error
        )
      }
    }
    if (deleted.length) {
      await service.deleteAnalyticsExports(deleted)
    }
    return new StepResponse({ selected: old.length, deleted: deleted.length })
  }
)
