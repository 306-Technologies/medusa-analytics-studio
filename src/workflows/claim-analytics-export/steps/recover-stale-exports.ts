import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"
import { analyticsLog } from "../../../shared/analytics/log"

export const recoverStaleExportsStep = createStep(
  "recover-stale-exports",
  async (_: void, { container }) => {
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    const recovered = await service.recoverStaleExports()
    if (recovered) {
      analyticsLog(
        container.resolve(ContainerRegistrationKeys.LOGGER),
        "export"
      ).warn(`${recovered} interrupted exports queued again or failed`)
    }
    return new StepResponse(recovered)
  }
)
