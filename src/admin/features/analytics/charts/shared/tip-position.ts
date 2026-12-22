type Size = { width: number; height: number }

/** Space between the tooltip and the pointer. */
const POINTER_GAP = 14
/** Space kept between the tooltip and the edge of the window. */
const WINDOW_GAP = 8

/** Top-left corner, in window coordinates: above the pointer, or below it when there is no room. */
export const tipPosition = (
  pointer: { x: number; y: number },
  tip: Size,
  view: Size
): { left: number; top: number } => {
  const furthestLeft = view.width - tip.width - WINDOW_GAP
  const left = Math.max(
    WINDOW_GAP,
    Math.min(pointer.x - tip.width / 2, furthestLeft)
  )
  const above = pointer.y - tip.height - POINTER_GAP
  return { left, top: above >= WINDOW_GAP ? above : pointer.y + POINTER_GAP }
}
