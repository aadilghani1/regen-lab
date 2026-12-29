import type { Color } from "three"
import type { Mode } from "./palette.ts"

export const CELL = 1
export const EMPTY_SCALE = 0.0001
export const BASE_HEIGHT = 0.35
export const SIGNAL_HEIGHT = 2.6
export const PROGENITOR = 2
export const DIFFERENTIATED = 1
export const IDENTITY_TINT = 0.35
export const NERVE_LIGHTNESS: Record<Mode, number> = { dark: 0.12, light: -0.06 }

export type HeightLayer = "distalGrowth" | "nerve" | "proximal" | "identity"

export const maximumOf = (values: Float32Array): number => {
  let maximum = 0
  for (let index = 0; index < values.length; index++) {
    const value = values[index] ?? 0
    if (value > maximum) maximum = value
  }
  return maximum
}

export const scaleOf = (layer: HeightLayer, values: Float32Array): number =>
  layer === "identity" ? 1 : maximumOf(values) || 1

export const fractionOf = (value: number, scale: number): number =>
  Math.min(Math.max(value, 0) / scale, 1)

export const heightOf = (value: number, scale: number): number =>
  BASE_HEIGHT + fractionOf(value, scale) * SIGNAL_HEIGHT

export const tintInto = (
  target: Color,
  differentiated: Color,
  progenitor: Color,
  kind: number,
  identity: number,
  nerve: number,
  mode: Mode,
): Color => {
  target.copy(kind === PROGENITOR ? progenitor : differentiated)
  if (kind === DIFFERENTIATED)
    target.lerp(progenitor, Math.min(Math.max(identity, 0), 1) * IDENTITY_TINT)
  target.offsetHSL(0, 0, NERVE_LIGHTNESS[mode] * nerve)
  return target
}
