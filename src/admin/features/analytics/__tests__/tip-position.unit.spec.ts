import { tipPosition } from "../charts/shared/tip-position"

const TIP = { width: 180, height: 80 }
const VIEW = { width: 1000, height: 600 }

describe("tipPosition", () => {
  it("centres the tooltip above the pointer", () => {
    expect(tipPosition({ x: 500, y: 300 }, TIP, VIEW)).toEqual({
      left: 410,
      top: 206,
    })
  })

  it("goes below the pointer when there is no room above", () => {
    expect(tipPosition({ x: 500, y: 60 }, TIP, VIEW).top).toBe(74)
  })

  it("stays inside the left and right edges of the window", () => {
    expect(tipPosition({ x: 5, y: 300 }, TIP, VIEW).left).toBe(8)
    expect(tipPosition({ x: 995, y: 300 }, TIP, VIEW).left).toBe(812)
  })
})
