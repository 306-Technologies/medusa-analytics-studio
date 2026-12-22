import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../../modules/analytics-workspace/service"
import type {
  CreateExportBody,
  ListExportsQuery,
} from "../../../../schemas/analytics"
import type {
  CreateExportResponse,
  ListExportsResponse,
} from "../../../../shared/analytics/types"
import { createAnalyticsExportWorkflow } from "../../../../workflows/create-analytics-export"
import { toReportExport } from "../../../projections/analytics-export"

export const GET = async (
  req: AuthenticatedMedusaRequest<unknown, ListExportsQuery>,
  res: MedusaResponse<ListExportsResponse>
) => {
  const { limit, offset } = req.validatedQuery
  const service: AnalyticsWorkspaceService = req.scope.resolve(
    ANALYTICS_WORKSPACE_MODULE
  )
  const [records, count] = await service.listAndCountAnalyticsExports(
    { user_id: req.auth_context.actor_id },
    { order: { created_at: "DESC", id: "DESC" }, take: limit, skip: offset }
  )

  res
    .status(200)
    .json({ exports: records.map(toReportExport), count, offset, limit })
}

export const POST = async (
  req: AuthenticatedMedusaRequest<CreateExportBody>,
  res: MedusaResponse<CreateExportResponse>
) => {
  const { result } = await createAnalyticsExportWorkflow(req.scope).run({
    input: { user_id: req.auth_context.actor_id, ...req.validatedBody },
  })

  res.status(201).json({ export: toReportExport(result) })
}
