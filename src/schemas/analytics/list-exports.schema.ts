import { z } from "@medusajs/framework/zod"

export const ListExportsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
})

export type ListExportsQuery = z.infer<typeof ListExportsQuerySchema>
