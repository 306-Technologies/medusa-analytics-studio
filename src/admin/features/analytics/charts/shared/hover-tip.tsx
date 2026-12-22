import {
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"

import { TooltipCard, type TooltipRow } from "./chart-tooltip"
import { tipPosition } from "./tip-position"

export type Tip = { label?: ReactNode; rows: TooltipRow[] }

type Shown = Tip & { x: number; y: number }

/** Drawn on the page body, because chart cards clip whatever leaves them. */
const TipLayer = ({ label, rows, x, y }: Shown) => {
  const ref = useRef<HTMLDivElement>(null)

  // Placed before paint, once the tooltip's own size is known.
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) {
      return
    }
    const { left, top } = tipPosition(
      { x, y },
      { width: element.offsetWidth, height: element.offsetHeight },
      {
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      }
    )
    element.style.transform = `translate(${left}px, ${top}px)`
  }, [label, rows, x, y])

  return createPortal(
    <div ref={ref} className="pointer-events-none fixed left-0 top-0 z-50">
      <TooltipCard label={label} rows={rows} />
    </div>,
    document.body
  )
}

export const useHoverTip = () => {
  const [shown, setShown] = useState<Shown | null>(null)

  const bind = (
    tip: Tip,
    also?: { enter?: () => void; leave?: () => void }
  ) => ({
    onMouseMove: (event: MouseEvent) =>
      setShown({ ...tip, x: event.clientX, y: event.clientY }),
    onMouseEnter: also?.enter,
    onMouseLeave: () => {
      setShown(null)
      also?.leave?.()
    },
  })

  const layer = shown ? <TipLayer {...shown} /> : null

  return { bind, layer }
}
