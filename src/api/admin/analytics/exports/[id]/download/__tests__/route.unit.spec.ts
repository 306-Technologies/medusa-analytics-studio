import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../../../../../modules/analytics-workspace"
import { GET } from "../route"

type Found = {
  id: string
  name: string
  since: string
  until: string
  status: string
  file_id: string | null
}

const READY: Found = {
  id: "anexp_1",
  name: "Café sales",
  since: "2026-01-01",
  until: "2026-01-31",
  status: "ready",
  file_id: "file_1",
}

const call = async (found: Found | null) => {
  const service = { findUserExport: jest.fn(async () => found) }
  const files = { getAsBuffer: jest.fn(async () => Buffer.from("a,b")) }
  const req = {
    auth_context: { actor_id: "user_1" },
    params: { id: "anexp_1" },
    scope: {
      resolve: (key: string) =>
        key === ANALYTICS_WORKSPACE_MODULE
          ? service
          : key === Modules.FILE
            ? files
            : undefined,
    },
  } as unknown as AuthenticatedMedusaRequest
  let headers: Record<string, string> = {}
  let body: unknown
  const res = {
    status: () => res,
    set: (value: Record<string, string>) => {
      headers = value
      return res
    },
    send: (value: unknown) => {
      body = value
    },
  } as unknown as MedusaResponse<Buffer>
  await GET(req, res)
  return { headers, body, service }
}

describe("GET /admin/analytics/exports/:id/download", () => {
  it("sends the caller's own file with a readable name", async () => {
    const { headers, body, service } = await call(READY)
    expect(service.findUserExport).toHaveBeenCalledWith("user_1", "anexp_1")
    expect(String(body)).toBe("a,b")
    expect(headers["Content-Disposition"]).toBe(
      "attachment; filename=\"caf_-sales_2026-01-01_2026-01-31.csv\"; filename*=UTF-8''caf%C3%A9-sales_2026-01-01_2026-01-31.csv"
    )
  })

  it("answers not found for someone else's export or an unfinished one", async () => {
    await expect(call(null)).rejects.toMatchObject({ type: "not_found" })
    await expect(
      call({ ...READY, status: "running", file_id: null })
    ).rejects.toMatchObject({ type: "not_found" })
  })
})
