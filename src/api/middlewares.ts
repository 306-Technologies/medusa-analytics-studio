import {
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"

import {
  CreateExportSchema,
  ListExportsQuerySchema,
  RunReportQuerySchema,
  RunSqlSchema,
  SaveDashboardSchema,
  SaveReportSchema,
} from "../schemas/analytics"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin/analytics/query",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(RunReportQuerySchema, {})],
    },
    {
      matcher: "/admin/analytics/sql",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(RunSqlSchema)],
    },
    {
      matcher: "/admin/analytics/reports",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SaveReportSchema)],
    },
    {
      matcher: "/admin/analytics/dashboard",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(SaveDashboardSchema)],
    },
    {
      matcher: "/admin/analytics/exports",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(ListExportsQuerySchema, {})],
    },
    {
      matcher: "/admin/analytics/exports",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(CreateExportSchema)],
    },
  ],
})
