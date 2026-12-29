import { describe, expect, test } from "bun:test"
import { Color } from "three"
import {
  BASE_HEIGHT,
  DIFFERENTIATED,
  fractionOf,
  heightOf,
  maximumOf,
  PROGENITOR,
  SIGNAL_HEIGHT,
  scaleOf,
  tintInto,
} from "../src/render/limb-mapping.ts"

const DIFFERENTIATED_COLOUR = new Color("#b9b8b2")
const PROGENITOR_COLOUR = new Color("#e87ba4")

const tint = (kind: number, identity: number, nerve: number, mode: "light" | "dark" = "light") =>
  tintInto(
    new Color(),
    DIFFERENTIATED_COLOUR,
    PROGENITOR_COLOUR,
    kind,
    identity,
    nerve,
    mode,
  ).getHexString()

describe("signal scaling", () => {
  test("a signal layer is scaled by its own maximum", () => {
    expect(scaleOf("nerve", new Float32Array([0, 2, 8]))).toBe(8)
  })

  test("positional identity is already a fraction and is never rescaled", () => {
    expect(scaleOf("identity", new Float32Array([0, 0.2, 0.4]))).toBe(1)
  })

  test("an empty signal field does not divide by zero", () => {
    expect(scaleOf("nerve", new Float32Array([0, 0, 0]))).toBe(1)
    expect(Number.isFinite(heightOf(0, scaleOf("nerve", new Float32Array([0]))))).toBe(true)
  })

  test("the maximum of an empty array is zero", () => {
    expect(maximumOf(new Float32Array([]))).toBe(0)
  })
})

describe("height", () => {
  test("a cell with no signal still has a visible base", () => {
    expect(heightOf(0, 1)).toBe(BASE_HEIGHT)
  })

  test("the strongest cell reaches the full height", () => {
    expect(heightOf(8, 8)).toBeCloseTo(BASE_HEIGHT + SIGNAL_HEIGHT)
  })

  test("height is monotonic in the signal", () => {
    expect(heightOf(2, 8)).toBeLessThan(heightOf(6, 8))
  })

  test("a value above the scale is clamped rather than spiking", () => {
    expect(heightOf(80, 8)).toBe(heightOf(8, 8))
  })

  test("a negative value cannot sink a cell below its base", () => {
    expect(fractionOf(-5, 8)).toBe(0)
    expect(heightOf(-5, 8)).toBe(BASE_HEIGHT)
  })
})

describe("colour", () => {
  test("a progenitor reads as the progenitor colour", () => {
    expect(tint(PROGENITOR, 0, 0)).toBe(PROGENITOR_COLOUR.getHexString())
  })

  test("a proximal differentiated cell reads as the differentiated colour", () => {
    expect(tint(DIFFERENTIATED, 0, 0)).toBe(DIFFERENTIATED_COLOUR.getHexString())
  })

  test("positional identity tints differentiated tissue toward the tip colour", () => {
    expect(tint(DIFFERENTIATED, 1, 0)).not.toBe(tint(DIFFERENTIATED, 0, 0))
  })

  test("identity never tints a differentiated cell all the way to a progenitor", () => {
    expect(tint(DIFFERENTIATED, 1, 0)).not.toBe(PROGENITOR_COLOUR.getHexString())
  })

  test("identity does not change a progenitor, which is already the tip colour", () => {
    expect(tint(PROGENITOR, 1, 0)).toBe(tint(PROGENITOR, 0, 0))
  })

  test("nerve signal moves lightness in opposite directions per colour mode", () => {
    expect(tint(DIFFERENTIATED, 0, 1, "dark")).not.toBe(tint(DIFFERENTIATED, 0, 1, "light"))
  })

  test("no nerve signal leaves the colour untouched in either mode", () => {
    expect(tint(DIFFERENTIATED, 0, 0, "dark")).toBe(tint(DIFFERENTIATED, 0, 0, "light"))
  })

  test("the target is reused rather than reallocated per cell", () => {
    const target = new Color()
    expect(
      tintInto(target, DIFFERENTIATED_COLOUR, PROGENITOR_COLOUR, PROGENITOR, 0, 0, "light"),
    ).toBe(target)
  })
})
