import { createLattice, type ModelParameters } from "@regen-lab/core"
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  GridHelper,
  InstancedMesh,
  type LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three"
import type { Frame } from "../simulation/protocol.ts"
import { type Mode, SURFACE, TISSUE } from "./palette.ts"

const CELL = 1
const EMPTY_SCALE = 0.0001
const BASE_HEIGHT = 0.35
const SIGNAL_HEIGHT = 2.6
const PROGENITOR = 2
const DIFFERENTIATED = 1

export type HeightLayer = "distalGrowth" | "nerve" | "proximal" | "identity"

export interface LimbScene {
  readonly update: (frame: Frame, layer: HeightLayer, mode: Mode) => void
  readonly resize: (width: number, height: number) => void
  readonly orbit: (deltaX: number, deltaY: number) => void
  readonly zoom: (delta: number) => void
  readonly render: () => void
  readonly dispose: () => void
}

const maximumOf = (values: Float32Array): number => {
  let maximum = 0
  for (let index = 0; index < values.length; index++) {
    const value = values[index] ?? 0
    if (value > maximum) maximum = value
  }
  return maximum
}

export const createLimbScene = (
  canvas: HTMLCanvasElement,
  parameters: ModelParameters,
  mode: Mode,
): LimbScene => {
  const lattice = createLattice(parameters.lattice)
  const { width, height, size } = lattice
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  const scene = new Scene()
  scene.background = new Color(SURFACE[mode])

  const camera = new PerspectiveCamera(42, 1, 0.1, 2000)
  const target = new Vector3(0, 1.5, 0)
  const spherical = { radius: Math.max(width, 60) * 0.98, theta: -0.62, phi: 0.98 }

  const placeCamera = () => {
    camera.position.set(
      target.x + spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta),
      target.y + spherical.radius * Math.cos(spherical.phi),
      target.z + spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta),
    )
    camera.lookAt(target)
  }
  placeCamera()

  scene.add(new AmbientLight(0xffffff, mode === "dark" ? 1.5 : 2.1))
  const key = new DirectionalLight(0xffffff, mode === "dark" ? 2.2 : 2.6)
  key.position.set(-40, 60, 40)
  scene.add(key)

  const cells = new InstancedMesh(
    new BoxGeometry(CELL, CELL, CELL),
    new MeshStandardMaterial({ roughness: 0.75, metalness: 0.02 }),
    size,
  )
  cells.instanceMatrix.setUsage(DynamicDrawUsage)
  scene.add(cells)

  const grid = new GridHelper(Math.max(width, height) * 1.1, 11)
  grid.position.y = -0.02
  const gridMaterial = grid.material as LineBasicMaterial
  gridMaterial.transparent = true
  gridMaterial.opacity = mode === "dark" ? 0.12 : 0.22
  scene.add(grid)

  const cutColumn = Math.round(parameters.amputation.level * width)
  const plane = new Mesh(
    new PlaneGeometry(height, 14),
    new MeshBasicMaterial({
      color: new Color(TISSUE[mode].progenitor),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  )
  plane.rotation.y = Math.PI / 2
  plane.position.set(cutColumn - width / 2, 5, 0)
  scene.add(plane)

  const matrix = new Matrix4()
  const colour = new Color()
  const differentiated = new Color(TISSUE[mode].differentiated)
  const progenitor = new Color(TISSUE[mode].progenitor)

  const background = new Color()

  const update = (frame: Frame, layer: HeightLayer, current: Mode) => {
    const values = frame[layer]
    const scale = layer === "identity" ? 1 : maximumOf(values) || 1
    const nerveScale = maximumOf(frame.nerve) || 1
    const lit = current === "dark"
    for (let index = 0; index < size; index++) {
      const kind = frame.kind[index] ?? 0
      if (kind === 0) {
        matrix.makeScale(EMPTY_SCALE, EMPTY_SCALE, EMPTY_SCALE)
        cells.setMatrixAt(index, matrix)
        continue
      }
      const column = index % width
      const row = Math.floor(index / width)
      const signal = Math.min((values[index] ?? 0) / scale, 1)
      const tall = BASE_HEIGHT + signal * SIGNAL_HEIGHT
      matrix.makeScale(CELL, tall, CELL)
      matrix.setPosition(column - width / 2, tall / 2, row - height / 2)
      cells.setMatrixAt(index, matrix)
      colour.copy(kind === PROGENITOR ? progenitor : differentiated)
      const nerve = Math.min((frame.nerve[index] ?? 0) / nerveScale, 1)
      if (kind === DIFFERENTIATED) {
        colour.lerp(progenitor, Math.min(frame.identity[index] ?? 0, 1) * 0.35)
      }
      colour.offsetHSL(0, 0, (lit ? 0.12 : -0.06) * nerve)
      cells.setColorAt(index, colour)
    }
    cells.instanceMatrix.needsUpdate = true
    if (cells.instanceColor) cells.instanceColor.needsUpdate = true
    scene.background = background.set(SURFACE[current])
  }

  const resize = (nextWidth: number, nextHeight: number) => {
    renderer.setSize(nextWidth, nextHeight, false)
    camera.aspect = nextWidth / Math.max(nextHeight, 1)
    camera.updateProjectionMatrix()
  }

  const orbit = (deltaX: number, deltaY: number) => {
    spherical.theta -= deltaX * 0.006
    spherical.phi = Math.min(Math.max(spherical.phi - deltaY * 0.006, 0.18), Math.PI / 2 - 0.02)
    placeCamera()
  }

  const zoom = (delta: number) => {
    spherical.radius = Math.min(Math.max(spherical.radius + delta * 0.08, 25), width * 3)
    placeCamera()
  }

  return {
    update,
    resize,
    orbit,
    zoom,
    render: () => renderer.render(scene, camera),
    dispose: () => {
      cells.geometry.dispose()
      ;(cells.material as MeshStandardMaterial).dispose()
      plane.geometry.dispose()
      ;(plane.material as MeshBasicMaterial).dispose()
      grid.dispose()
      renderer.dispose()
    },
  }
}
