import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"
import { analyticsLog } from "../../../shared/analytics/log"

export type CreateAnalyticsExportStepInput = {
  user_id: string
  name: string
  query: string
  since: string
  until: string
  currency: string
}

export const createAnalyticsExportStep = createStep(
  "create-analytics-export",
  async (input: CreateAnalyticsExportStepInput, { container }) => {
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    const created = await service.createAnalyticsExports(input)
    analyticsLog(
      container.resolve(ContainerRegistrationKeys.LOGGER),
      "export"
    ).info(`Export ${created.id} queued by user ${input.user_id}`)
    return new StepResponse(created, created.id)
  },
  async (id: string | undefined, { container }) => {
    if (!id) {
      return
    }
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    await service.deleteAnalyticsExports(id)
  }
)
