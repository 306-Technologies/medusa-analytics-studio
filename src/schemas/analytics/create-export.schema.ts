import { z } from "@medusajs/framework/zod"

import { queryText } from "./query-text"

export const CreateExportSchema = z.object({
  name: z.string().trim().min(1).max(120),
  query: queryText,
})

export type CreateExportBody = z.infer<typeof CreateExportSchema>
