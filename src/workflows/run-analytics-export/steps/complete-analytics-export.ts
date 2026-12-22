import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"
import type { ExportAttempt } from "../../../modules/analytics-workspace/service"

export type CompleteAnalyticsExportStepInput = {
  attempt: ExportAttempt
  file: { file_id: string; row_count: number; warning: string | null }
}

// No compensation: it is the last step.
export const completeAnalyticsExportStep = createStep(
  "complete-analytics-export",
  async (input: CompleteAnalyticsExportStepInput, { container }) => {
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    // Throwing deletes this attempt's file; the attempt that replaced it writes its own.
    if (!(await service.completeExport(input.attempt, input.file))) {
      throw new MedusaError(
        MedusaError.Types.CONFLICT,
        "The export took too long and was started again."
      )
    }
    return new StepResponse(input.attempt.id)
  }
)
