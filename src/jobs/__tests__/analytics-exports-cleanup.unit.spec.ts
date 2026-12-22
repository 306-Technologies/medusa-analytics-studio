import type { MedusaContainer } from "@medusajs/framework/types"

import { runAnalyticsExportsCleanup } from "../analytics-exports-cleanup"

const run = jest.fn<
  Promise<{ result: { selected: number; deleted: number } }>,
  [{ input: { before: string; limit: number; skip: number } }]
>()

jest.mock("../../workflows/delete-old-analytics-exports", () => ({
  deleteOldAnalyticsExportsWorkflow: () => ({ run }),
}))

const container = {} as unknown as MedusaContainer

describe("runAnalyticsExportsCleanup", () => {
  it("steps over exports whose file could not be deleted", async () => {
    run
      .mockResolvedValueOnce({ result: { selected: 100, deleted: 0 } })
      .mockResolvedValueOnce({ result: { selected: 100, deleted: 98 } })
      .mockResolvedValueOnce({ result: { selected: 5, deleted: 5 } })

    expect(
      await runAnalyticsExportsCleanup(container, Date.parse("2026-12-31"))
    ).toBe(103)
    expect(run.mock.calls.map(([{ input }]) => input.skip)).toEqual([
      0, 100, 102,
    ])
    expect(run.mock.calls[0][0].input.before).toBe("2026-12-01T00:00:00.000Z")
  })
})
