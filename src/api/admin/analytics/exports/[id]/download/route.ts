import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../../../../modules/analytics-workspace/service"
import { analyticsLog } from "../../../../../../shared/analytics/log"
import { exportFilename } from "../../../../../../shared/analytics/report-csv"

// Sends the file itself: a storage link would expire, and work for anyone who has it.
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse<Buffer>
) => {
  const service: AnalyticsWorkspaceService = req.scope.resolve(
    ANALYTICS_WORKSPACE_MODULE
  )
  const found = await service.findUserExport(
    req.auth_context.actor_id,
    req.params.id
  )
  if (!found?.file_id || found.status !== "ready") {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "That export does not exist or is not ready."
    )
  }

  const content = await req.scope
    .resolve(Modules.FILE)
    .getAsBuffer(found.file_id)
    .catch((error: unknown) => {
      analyticsLog(
        req.scope.resolve(ContainerRegistrationKeys.LOGGER),
        "export"
      ).error(`Reading the file of export ${found.id} failed`, error)
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "The file could not be read from storage. Export the report again."
      )
    })

  const filename = exportFilename(found.name, found.since, found.until)
  res
    .status(200)
    .set({
      "Content-Type": "text/csv; charset=utf-8",
      // The plain name is for old browsers, the encoded one keeps accents.
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    })
    .send(content)
}
