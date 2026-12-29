import type { ModelParameters } from "@regen-lab/core"
import { useEffect, useRef, useState } from "react"
import { createLimbScene, type HeightLayer, type LimbScene } from "../render/limb-scene.ts"
import { useColorMode } from "../render/use-color-mode.ts"
import type { Frame } from "../simulation/protocol.ts"

const LAYERS: readonly { readonly layer: HeightLayer; readonly label: string }[] = [
  { layer: "distalGrowth", label: "Distal growth (AEC)" },
  { layer: "nerve", label: "Nerve" },
  { layer: "proximal", label: "Proximal" },
  { layer: "identity", label: "Positional identity" },
]

export const LimbView = ({
  parameters,
  frame,
}: {
  readonly parameters: ModelParameters
  readonly frame: Frame | null
}) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<LimbScene | null>(null)
  const drag = useRef<{ readonly x: number; readonly y: number } | null>(null)
  const [layer, setLayer] = useState<HeightLayer>("distalGrowth")
  const mode = useColorMode()

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const instance = createLimbScene(element, parameters, mode)
    scene.current = instance
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect
      if (!box) return
      instance.resize(Math.max(box.width, 1), Math.max(box.height, 1))
      instance.render()
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      instance.dispose()
      scene.current = null
    }
  }, [parameters, mode])

  useEffect(() => {
    if (!frame || !scene.current) return
    scene.current.update(frame, layer, mode)
    scene.current.render()
  }, [frame, layer, mode])

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-ink">
          Limb in three dimensions · height is {LAYERS.find((l) => l.layer === layer)?.label}
        </span>
        <span className="text-ink-muted">
          grey differentiated · pink progenitor · drag to orbit
        </span>
      </figcaption>
      <canvas
        ref={canvas}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const from = drag.current
          if (!from || !scene.current) return
          scene.current.orbit(event.clientX - from.x, event.clientY - from.y)
          scene.current.render()
          drag.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerUp={(event) => {
          drag.current = null
          event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        onWheel={(event) => {
          if (!scene.current) return
          scene.current.zoom(event.deltaY)
          scene.current.render()
        }}
        className="w-full cursor-grab touch-none rounded border border-border active:cursor-grabbing"
        style={{ aspectRatio: "16 / 9" }}
        role="img"
        aria-label={`Three dimensional limb at step ${frame?.step ?? 0}`}
      />
      <div className="flex flex-wrap gap-1">
        {LAYERS.map((option) => (
          <button
            key={option.layer}
            type="button"
            onClick={() => setLayer(option.layer)}
            className={
              option.layer === layer
                ? "rounded border border-border bg-surface-2 px-2 py-1 text-xs font-medium text-ink"
                : "rounded border border-transparent px-2 py-1 text-xs text-ink-secondary hover:border-border"
            }
          >
            {option.label}
          </button>
        ))}
      </div>
    </figure>
  )
}
