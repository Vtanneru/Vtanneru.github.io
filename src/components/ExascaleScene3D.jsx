import { Component, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import {
  EffectComposer,
  Bloom,
  Vignette,
  ToneMapping,
  BrightnessContrast,
  HueSaturation,
  Noise,
} from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

/* ========================================================================== */
/* GPU CLUSTER TOPOLOGY — 7 PUBLICATIONS MAPPED 1-TO-1 TO 3D GPU MODULES      */
/* ========================================================================== */
export const GPU_NODES = [
  { id: 'pub-ieee-access', code: 'IEEE-LLM', pos: [0.0, -1.65, -114.2], rotY: 0 },
  { id: 'pub-commaware', code: 'COMMAWARE', pos: [-3.3, -1.7, -116.8], rotY: 0.24 },
  { id: 'pub-gradenet', code: 'GRADENET', pos: [3.3, -1.7, -116.8], rotY: -0.24 },
  { id: 'pub-hpidf', code: 'HPIDF', pos: [-5.6, -1.45, -120.5], rotY: 0.36 },
  { id: 'pub-scifm', code: 'SCIFM-EXA', pos: [0.0, -1.25, -121.0], rotY: 0 },
  { id: 'pub-saih', code: 'SAIH-HPC', pos: [5.6, -1.45, -120.5], rotY: -0.36 },
  { id: 'pub-elixir', code: 'ELIXIR-GPU', pos: [0.0, -0.85, -126.2], rotY: 0 },
]

const GPU_LINKS = [
  [0, 1],
  [0, 2],
  [0, 4],
  [1, 3],
  [1, 4],
  [2, 5],
  [2, 4],
  [3, 4],
  [5, 4],
  [3, 6],
  [4, 6],
  [5, 6],
  [1, 2],
]

const WORLD_UP = new THREE.Vector3(0, 1, 0)

/**
 * Strictly monotonic C1-smooth mapping from page scroll ratio p in [0..1]
 * to normalized arc-length u in [0..1] along the continuous 3D camera spline.
 * Guarantees constant smooth motion (du/dp > 0 everywhere, ZERO stop-start pauses)
 * while aligning Hero (0-25%), Curved Steel Pipeline (25-54%), GPU Data Center Hall (54-82%),
 * and Elevated Overview (82-100%) to the exact physical camera positions.
 */
function mapScrollToSplineU(p) {
  const x = THREE.MathUtils.clamp(p, 0, 1)
  // Strictly monotonic C1 PCHIP curve (m > 0 everywhere -> zero pauses, zero chop)
  // Aligns UF Innovate (0.44-0.54) directly with the flaring diffuser reveal into the GPU Vault (0.56-0.78)
  const xs = [0.0, 0.25, 0.46, 0.58, 0.78, 1.0]
  const ys = [0.0, 0.30, 0.67, 0.85, 0.94, 1.0]
  const ms = [1.15, 1.48, 1.65, 0.92, 0.34, 0.24]

  for (let i = 0; i < xs.length - 1; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const h = xs[i + 1] - xs[i]
      const t = (x - xs[i]) / h
      const t2 = t * t
      const t3 = t2 * t
      const h00 = 2 * t3 - 3 * t2 + 1
      const h10 = t3 - 2 * t2 + t
      const h01 = -2 * t3 + 3 * t2
      const h11 = t3 - t2
      return THREE.MathUtils.clamp(
        h00 * ys[i] + h10 * h * ms[i] + h01 * ys[i + 1] + h11 * h * ms[i + 1],
        0,
        1
      )
    }
  }
  return 1.0
}

/* ========================================================================== */
/* CONTINUOUS CURVED WORLD SPLINES (C² SMOOTH ARC-LENGTH PARAMETERIZED)       */
/* ========================================================================== */
function createPipelineCurve() {
  // Smooth S-curve anchored at the concrete/steel portal (+18.5, 0.2, -34),
  // curving cleanly to align straight along -Z by Z = -94 so the flared diffuser
  // opens directly onto the 7-GPU Data Center Vault with unbroken sightlines!
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(18.5, 0.2, -34.0),
      new THREE.Vector3(22.0, 0.2, -52.0),
      new THREE.Vector3(11.5, 0.25, -74.0),
      new THREE.Vector3(1.8, 0.3, -90.0),
      new THREE.Vector3(0.0, 0.32, -100.0),
    ],
    false,
    'centripetal',
    0.5
  )
}

function createJetFlightCurve(pipelineCurve) {
  // Smooth continuous flight: runway -> rightward liftoff -> portal -> THROUGH curved steel pipe
  // -> glides out of the flaring diffuser right ABOVE the coolant spillway & 7 GPUs, leading your eye directly onto the cluster!
  const p0 = pipelineCurve.getPointAt(0.0)
  const p1 = pipelineCurve.getPointAt(0.26)
  const p2 = pipelineCurve.getPointAt(0.56)
  const p3 = pipelineCurve.getPointAt(0.84)
  const pEnd = pipelineCurve.getPointAt(1.0)

  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(1.1, -0.85, 0.6),
      new THREE.Vector3(7.0, -0.45, -8.8),
      new THREE.Vector3(13.8, 0.95, -20.5),
      new THREE.Vector3(p0.x, p0.y + 0.12, p0.z),
      new THREE.Vector3(p1.x, p1.y - 0.1, p1.z),
      new THREE.Vector3(p2.x, p2.y - 0.1, p2.z),
      new THREE.Vector3(p3.x, p3.y + 0.05, p3.z),
      new THREE.Vector3(pEnd.x, pEnd.y + 0.65, pEnd.z - 5.0),
      new THREE.Vector3(0.0, 3.8, -116.0),
      new THREE.Vector3(0.0, 10.5, -134.0),
    ],
    false,
    'centripetal',
    0.5
  )
}

function getLevelFrame(curve, u, outPos, outTan, outRight, outUp) {
  curve.getPointAt(u, outPos)
  curve.getTangentAt(u, outTan).normalize()
  outRight.crossVectors(outTan, WORLD_UP).normalize()
  outUp.crossVectors(outRight, outTan).normalize()
}

/* ========================================================================== */
/* CNC-MACHINED CHAMFERED GEOMETRY & ULTRA-SMOOTH AEROSPACE LOFTING           */
/* ========================================================================== */
function createChamferedBoxGeo(w, h, d, bevel = 0.024) {
  const hw = Math.max(0.01, w * 0.5 - bevel)
  const hh = Math.max(0.01, h * 0.5 - bevel)
  const shape = new THREE.Shape()
  shape.moveTo(-hw, -hh)
  shape.lineTo(hw, -hh)
  shape.lineTo(hw, hh)
  shape.lineTo(-hw, hh)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  })
  geo.center()
  return geo
}

function buildLoftedStealthAirframe() {
  // Smooth Catmull-Rom interpolated axial stations (38 stations x 48 radial segments)
  // eliminates all polygon facets along the nosecone, canopy shoulders, and engine collar!
  const control = [
    [-5.65, 0.008, 0.008, 0.008, 0.0],
    [-5.15, 0.14, 0.08, 0.055, 0.0],
    [-4.35, 0.34, 0.19, 0.13, -0.01],
    [-3.4, 0.58, 0.32, 0.21, -0.02],
    [-2.35, 0.85, 0.42, 0.27, -0.035],
    [-1.25, 1.13, 0.48, 0.31, -0.04],
    [-0.1, 1.25, 0.5, 0.32, -0.04],
    [0.95, 1.2, 0.48, 0.31, -0.03],
    [1.75, 1.0, 0.44, 0.29, -0.02],
    [2.18, 0.76, 0.42, 0.31, -0.01],
    [2.38, 0.63, 0.46, 0.44, 0.0],
  ]

  // Build smooth spline interpolators for every fuselage profile parameter
  const cWidth = new THREE.SplineCurve(control.map((s) => new THREE.Vector2(s[0], s[1])))
  const cTop = new THREE.SplineCurve(control.map((s) => new THREE.Vector2(s[0], s[2])))
  const cBelly = new THREE.SplineCurve(control.map((s) => new THREE.Vector2(s[0], s[3])))
  const cChine = new THREE.SplineCurve(control.map((s) => new THREE.Vector2(s[0], s[4])))

  const axialSteps = 38
  const ringSteps = 48
  const positions = []
  const uvs = []
  const indices = []

  for (let i = 0; i <= axialSteps; i++) {
    const t = i / axialSteps
    const pW = cWidth.getPoint(t)
    const z = pW.x
    const hw = Math.max(0.006, pW.y)
    const th = Math.max(0.006, cTop.getPoint(t).y)
    const bd = Math.max(0.006, cBelly.getPoint(t).y)
    const cy = cChine.getPoint(t).y

    const v = (z + 5.65) / 8.05
    const aftBlend = THREE.MathUtils.smoothstep(z, 1.55, 2.38)

    for (let j = 0; j <= ringSteps; j++) {
      const u = j / ringSteps
      const angle = u * Math.PI * 2
      const c = Math.cos(angle)
      const s = Math.sin(angle)

      const x = c * hw
      const y = s >= 0 ? cy + Math.pow(s, 0.8) * th : cy - Math.pow(-s, 0.68) * bd
      const fx = THREE.MathUtils.lerp(x, c * 0.62, aftBlend)
      const fy = THREE.MathUtils.lerp(y, s * 0.62, aftBlend)

      positions.push(fx, fy, z)
      uvs.push(u * 2.0, v * 2.5)
    }
  }

  const row = ringSteps + 1
  for (let i = 0; i < axialSteps; i++) {
    for (let j = 0; j < ringSteps; j++) {
      const a = i * row + j
      const b = (i + 1) * row + j
      const c = (i + 1) * row + (j + 1)
      const d = i * row + (j + 1)
      indices.push(a, c, b, a, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Smooth 21-point NACA-style supersonic cambered airfoil surface with cleanly closed rounded wingtip.
 */
function buildTaperedAirfoilSurface({
  rootX,
  tipX,
  rootLeadZ,
  rootTrailZ,
  tipLeadZ,
  tipTrailZ,
  rootThick,
  tipThick,
  rootY = 0,
  tipY = 0,
  mirrorX = false,
}) {
  const spanSegs = 18
  // Smooth 21-point supersonic airfoil cross-section (cosine clustered near leading/trailing edges)
  const profileU = []
  const profileH = []
  const halfPts = 10
  for (let k = 0; k <= halfPts; k++) {
    const u = 0.5 * (1 - Math.cos((k / halfPts) * Math.PI))
    // Smooth NACA-like biconvex supersonic camber
    const h = Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.54
    profileU.push(u)
    profileH.push(h)
  }
  for (let k = halfPts - 1; k >= 0; k--) {
    const u = 0.5 * (1 - Math.cos((k / halfPts) * Math.PI))
    const h = -Math.sin(Math.pow(u, 0.76) * Math.PI) * 0.36
    profileU.push(u)
    profileH.push(h)
  }

  const positions = []
  const uvs = []
  const indices = []
  const sign = mirrorX ? -1 : 1

  for (let i = 0; i <= spanSegs; i++) {
    const s = i / spanSegs
    const x = THREE.MathUtils.lerp(rootX, tipX, s) * sign
    const yBase = THREE.MathUtils.lerp(rootY, tipY, s)
    const leadZ = THREE.MathUtils.lerp(rootLeadZ, tipLeadZ, s)
    const trailZ = THREE.MathUtils.lerp(rootTrailZ, tipTrailZ, s)
    // Smoothly close tip thickness to 0 at the final wingtip cap
    const tipPinch = i === spanSegs ? 0.0 : 1.0
    const thick = THREE.MathUtils.lerp(rootThick, tipThick, Math.pow(s, 0.85)) * tipPinch

    for (let j = 0; j < profileU.length; j++) {
      const pu = profileU[j]
      const z = THREE.MathUtils.lerp(leadZ, trailZ, pu)
      const y = yBase + profileH[j] * thick
      positions.push(x, y, z)
      uvs.push(s * 1.8, j / (profileU.length - 1))
    }
  }

  const row = profileU.length
  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < row - 1; j++) {
      const a = i * row + j
      const b = (i + 1) * row + j
      const c = (i + 1) * row + (j + 1)
      const d = i * row + (j + 1)
      if (mirrorX) {
        indices.push(a, b, c, a, c, d)
      } else {
        indices.push(a, c, b, a, d, c)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildTaperedVerticalFin(sideSign) {
  const heightSegs = 14
  const profileU = []
  const profileT = []
  const halfPts = 8
  for (let k = 0; k <= halfPts; k++) {
    const u = 0.5 * (1 - Math.cos((k / halfPts) * Math.PI))
    profileU.push(u)
    profileT.push(Math.sin(Math.pow(u, 0.78) * Math.PI) * 0.5)
  }
  for (let k = halfPts - 1; k >= 0; k--) {
    const u = 0.5 * (1 - Math.cos((k / halfPts) * Math.PI))
    profileU.push(u)
    profileT.push(-Math.sin(Math.pow(u, 0.78) * Math.PI) * 0.5)
  }

  const positions = []
  const uvs = []
  const indices = []
  const cant = 0.52

  for (let i = 0; i <= heightSegs; i++) {
    const s = i / heightSegs
    const h = s * 1.35
    const xCenter = sideSign * (0.62 + h * cant)
    const y = 0.2 + h
    const leadZ = THREE.MathUtils.lerp(0.55, 1.82, s)
    const trailZ = THREE.MathUtils.lerp(2.22, 2.55, s)
    const tipPinch = i === heightSegs ? 0.0 : 1.0
    const thick = THREE.MathUtils.lerp(0.11, 0.025, s) * tipPinch

    for (let j = 0; j < profileU.length; j++) {
      const z = THREE.MathUtils.lerp(leadZ, trailZ, profileU[j])
      const x = xCenter + profileT[j] * thick
      positions.push(x, y, z)
      uvs.push(s * 1.4, j / (profileU.length - 1))
    }
  }

  const row = profileU.length
  for (let i = 0; i < heightSegs; i++) {
    for (let j = 0; j < row - 1; j++) {
      const a = i * row + j
      const b = (i + 1) * row + j
      const c = (i + 1) * row + (j + 1)
      const d = i * row + (j + 1)
      indices.push(a, b, c, a, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/* ========================================================================== */
/* WATERTIGHT CURVED PIPELINE SHELL & FULL-WIDTH CHANNEL WATER BUILDERS       */
/* ========================================================================== */
/**
 * Curved steel tunnel shell whose final 14% flares gracefully outward into a wide
 * architectural diffuser throat opening seamlessly into the Data Center Vault ceiling!
 */
function buildCurvedTunnelShell(curve, segments, radialSegments, baseRadius) {
  const positions = []
  const normals = []
  const uvs = []
  const indices = []

  const pos = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const right = new THREE.Vector3()
  const up = new THREE.Vector3()
  const pt = new THREE.Vector3()
  const nrm = new THREE.Vector3()

  for (let i = 0; i <= segments; i++) {
    const v = i / segments
    getLevelFrame(curve, v, pos, tan, right, up)
    // Smoothly flare the final 14% of the tunnel radius from 5.35 -> 7.65 into the Data Center Vault!
    const flare = THREE.MathUtils.smoothstep(v, 0.84, 1.0)
    const radius = baseRadius + flare * flare * 2.35

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments
      const theta = u * Math.PI * 2
      const c = Math.cos(theta)
      const s = Math.sin(theta)

      nrm.set(0, 0, 0).addScaledVector(right, c).addScaledVector(up, s).normalize()
      // Lift flare slightly upward so the ceiling opens majestically into the compute hall
      pt.copy(pos)
        .addScaledVector(nrm, radius)
        .addScaledVector(up, flare * flare * 1.15)

      positions.push(pt.x, pt.y, pt.z)
      normals.push(-nrm.x, -nrm.y, -nrm.z)
      uvs.push(u * 4.0, v * 12.0)
    }
  }

  const row = radialSegments + 1
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j
      const b = (i + 1) * row + j
      const c = (i + 1) * row + (j + 1)
      const d = i * row + (j + 1)
      indices.push(a, c, b, a, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

/**
 * Continuous watertight water channel: flows wall-to-wall (width 10.75) through the entire
 * curved steel pipeline AND narrows gracefully down the machined Data Center spillway trough
 * straight into the stainless Cold-Plate Distribution Manifold Hub at Z = -111.6!
 */
function buildWatertightChannelSurface(curve, lengthSegments, widthSegments, width, yOffset) {
  const positions = []
  const normals = []
  const uvs = []
  const indices = []

  // Extend the water centerline seamlessly from tunnel end (0, 0.32, -100) to manifold hub (0, 0.15, -111.6)
  const pts = []
  for (let k = 0; k <= 20; k++) {
    pts.push(curve.getPointAt(k / 20))
  }
  pts.push(new THREE.Vector3(0.0, 0.25, -104.5))
  pts.push(new THREE.Vector3(0.0, 0.18, -108.5))
  pts.push(new THREE.Vector3(0.0, 0.14, -111.8))
  const extendedCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5)

  const pos = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const right = new THREE.Vector3()
  const up = new THREE.Vector3()
  const pt = new THREE.Vector3()

  for (let i = 0; i <= lengthSegments; i++) {
    const v = i / lengthSegments
    getLevelFrame(extendedCurve, v, pos, tan, right, up)

    // Smoothly feather water under the intake tarmac threshold at v < 0.04
    const sillDrop = (1 - THREE.MathUtils.smoothstep(v, 0.0, 0.04)) * 0.58
    // Gracefully funnel full tunnel water width (10.75) into the machined 2.2-wide manifold spillway at v > 0.84!
    const funnel = THREE.MathUtils.smoothstep(v, 0.83, 0.98)
    const localWidth = THREE.MathUtils.lerp(width, 2.15, funnel)
    // Match exact floor level of the Data Center manifold trench (-1.85 -> -1.78)
    const localY = THREE.MathUtils.lerp(yOffset, -1.86, funnel)

    for (let j = 0; j <= widthSegments; j++) {
      const u = j / widthSegments
      const lat = (u - 0.5) * localWidth
      pt.copy(pos)
        .addScaledVector(right, lat)
        .addScaledVector(up, localY - sillDrop)
      positions.push(pt.x, pt.y, pt.z)
      normals.push(up.x, up.y, up.z)
      uvs.push(u, v)
    }
  }

  const row = widthSegments + 1
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < widthSegments; j++) {
      const a = i * row + j
      const b = (i + 1) * row + j
      const c = (i + 1) * row + (j + 1)
      const d = i * row + (j + 1)
      indices.push(a, c, b, a, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

function createOffsetCurve(curve, rightOffset, upOffset, samples = 28) {
  const pts = []
  const pos = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const right = new THREE.Vector3()
  const up = new THREE.Vector3()
  for (let i = 0; i <= samples; i++) {
    getLevelFrame(curve, i / samples, pos, tan, right, up)
    pts.push(pos.clone().addScaledVector(right, rightOffset).addScaledVector(up, upOffset))
  }
  return new THREE.CatmullRomCurve3(pts)
}

/* ========================================================================== */
/* PROCEDURAL PBR TEXTURES: AEROSPACE PANELS, WEATHERED RUNWAY, STEEL PLATES  */
/* ========================================================================== */
function createAerospacePanelTextures() {
  const size = 1024
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const aCtx = albedoCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')

  aCtx.fillStyle = '#242830'
  aCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = '#707070'
  rCtx.fillRect(0, 0, size, size)

  let seed = 4242
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  const cols = 8
  const rows = 8
  const pw = size / cols
  const ph = size / rows

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = Math.floor(28 + rand() * 15)
      aCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 7})`
      aCtx.fillRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4)

      const rough = Math.floor(96 + rand() * 44)
      rCtx.fillStyle = `rgb(${rough}, ${rough}, ${rough})`
      rCtx.fillRect(c * pw + 2, r * ph + 2, pw - 4, ph - 4)

      aCtx.strokeStyle = 'rgba(8, 10, 14, 0.72)'
      aCtx.lineWidth = 2
      aCtx.strokeRect(c * pw + 1, r * ph + 1, pw - 2, ph - 2)

      bCtx.strokeStyle = '#303030'
      bCtx.lineWidth = 2.5
      bCtx.strokeRect(c * pw + 1, r * ph + 1, pw - 2, ph - 2)

      bCtx.fillStyle = '#505050'
      for (let k = 12; k < pw - 8; k += 22) {
        bCtx.fillRect(c * pw + k, r * ph + 7, 2.2, 2.2)
        bCtx.fillRect(c * pw + k, (r + 1) * ph - 9, 2.2, 2.2)
      }
    }
  }

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = 30 + rand() * 140
    const v = Math.floor(110 + rand() * 42)
    bCtx.strokeStyle = `rgba(${v},${v},${v},0.16)`
    bCtx.lineWidth = 0.8
    bCtx.beginPath()
    bCtx.moveTo(x, y)
    bCtx.lineTo(x + len, y)
    bCtx.stroke()
  }

  const map = new THREE.CanvasTexture(albedoCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = THREE.RepeatWrapping
  map.wrapT = THREE.RepeatWrapping

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.wrapS = THREE.RepeatWrapping
  roughnessMap.wrapT = THREE.RepeatWrapping

  return { map, bumpMap, roughnessMap }
}

/**
 * Procedural weathered aerospace runway concrete & damp asphalt map:
 * expansion joints, rubber tire touchdown streaks, aggregate grain, subtle painted threshold markings.
 */
function createWeatheredRunwayTextures() {
  const size = 1024
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const aCtx = albedoCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')

  // Deep weathered night tarmac base
  aCtx.fillStyle = '#0c0e12'
  aCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = '#929292'
  rCtx.fillRect(0, 0, size, size)

  let seed = 9001
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  // Asphalt aggregate speckle + subtle damp specular patches
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size
    const y = rand() * size
    const v = Math.floor(8 + rand() * 18)
    aCtx.fillStyle = `rgba(${v}, ${v + 1}, ${v + 3}, 0.55)`
    aCtx.fillRect(x, y, 2, 2)

    const bv = Math.floor(104 + rand() * 52)
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`
    bCtx.fillRect(x, y, 2, 2)
  }

  // Subtle damp rain-sheen patches on tarmac roughness map
  for (let i = 0; i < 48; i++) {
    const x = rand() * size
    const y = rand() * size
    const rad = 40 + rand() * 140
    const grad = rCtx.createRadialGradient(x, y, 4, x, y, rad)
    grad.addColorStop(0, 'rgba(38, 38, 38, 0.55)')
    grad.addColorStop(1, 'rgba(150, 150, 150, 0)')
    rCtx.fillStyle = grad
    rCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }

  // Concrete runway slab expansion joints
  aCtx.strokeStyle = 'rgba(4, 5, 7, 0.82)'
  aCtx.lineWidth = 3
  bCtx.strokeStyle = '#323232'
  bCtx.lineWidth = 3
  for (let y = 0; y < size; y += 128) {
    aCtx.beginPath()
    aCtx.moveTo(0, y)
    aCtx.lineTo(size, y)
    aCtx.stroke()
    bCtx.beginPath()
    bCtx.moveTo(0, y)
    bCtx.lineTo(size, y)
    bCtx.stroke()
  }
  for (let x = 0; x < size; x += 256) {
    aCtx.beginPath()
    aCtx.moveTo(x, 0)
    aCtx.lineTo(x, size)
    aCtx.stroke()
    bCtx.beginPath()
    bCtx.moveTo(x, 0)
    bCtx.lineTo(x, size)
    bCtx.stroke()
  }

  // Subtle dark rubber tire touchdown skid marks flanking runway centerline
  for (let i = 0; i < 60; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const x = size * 0.5 + side * (55 + rand() * 90)
    const y = rand() * size
    const h = 90 + rand() * 240
    aCtx.fillStyle = 'rgba(3, 4, 5, 0.34)'
    aCtx.fillRect(x, y, 4 + rand() * 8, h)
  }

  // Weathered muted painted shoulder lines (x = 0.14 & x = 0.86) and dashed centerline
  aCtx.fillStyle = 'rgba(175, 182, 192, 0.34)'
  aCtx.fillRect(size * 0.13, 0, 10, size)
  aCtx.fillRect(size * 0.87 - 10, 0, 10, size)

  aCtx.fillStyle = 'rgba(198, 204, 212, 0.44)'
  for (let y = 32; y < size; y += 256) {
    aCtx.fillRect(size * 0.5 - 7, y, 14, 148)
  }

  // Softly fade left & right asphalt shoulders into #07080A surrounding ground so there is ZERO hard rectangle seam!
  const leftFade = aCtx.createLinearGradient(0, 0, size * 0.12, 0)
  leftFade.addColorStop(0, '#07080a')
  leftFade.addColorStop(1, 'rgba(7, 8, 10, 0)')
  aCtx.fillStyle = leftFade
  aCtx.fillRect(0, 0, size * 0.12, size)

  const rightFade = aCtx.createLinearGradient(size * 0.88, 0, size, 0)
  rightFade.addColorStop(0, 'rgba(7, 8, 10, 0)')
  rightFade.addColorStop(1, '#07080a')
  aCtx.fillStyle = rightFade
  aCtx.fillRect(size * 0.88, 0, size * 0.12, size)

  const map = new THREE.CanvasTexture(albedoCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = THREE.ClampToEdgeWrapping
  map.wrapT = THREE.RepeatWrapping
  map.repeat.set(1, 3.2)

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(1, 3.2)

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.wrapS = THREE.RepeatWrapping
  roughnessMap.wrapT = THREE.RepeatWrapping
  roughnessMap.repeat.set(1, 3.2)

  return { map, bumpMap, roughnessMap }
}

function createIndustrialSteelTextures() {
  const size = 512
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const aCtx = albedoCanvas.getContext('2d')

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')

  aCtx.fillStyle = '#363c46'
  aCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = '#585858'
  rCtx.fillRect(0, 0, size, size)

  let seed = 8891
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const sh = Math.floor(46 + rand() * 18)
      aCtx.fillStyle = `rgb(${sh}, ${sh + 3}, ${sh + 6})`
      aCtx.fillRect(c * 128 + 2, r * 128 + 2, 124, 124)

      bCtx.strokeStyle = '#242424'
      bCtx.lineWidth = 3
      bCtx.strokeRect(c * 128 + 1, r * 128 + 1, 126, 126)

      rCtx.strokeStyle = '#a0a0a0'
      rCtx.lineWidth = 4
      rCtx.strokeRect(c * 128 + 1, r * 128 + 1, 126, 126)
    }
  }

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = 35 + rand() * 180
    const v = Math.floor(96 + rand() * 68)
    bCtx.strokeStyle = `rgba(${v},${v},${v},0.22)`
    bCtx.lineWidth = 0.8 + rand() * 0.9
    bCtx.beginPath()
    bCtx.moveTo(x, y)
    bCtx.lineTo(x + len, y)
    bCtx.stroke()

    const rv = Math.floor(64 + rand() * 78)
    rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.24)`
    rCtx.beginPath()
    rCtx.moveTo(x, y)
    rCtx.lineTo(x + len, y)
    rCtx.stroke()
  }

  const map = new THREE.CanvasTexture(albedoCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = THREE.RepeatWrapping
  map.wrapT = THREE.RepeatWrapping

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping

  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  roughnessMap.wrapS = THREE.RepeatWrapping
  roughnessMap.wrapT = THREE.RepeatWrapping

  return { map, bumpMap, roughnessMap }
}

/* ========================================================================== */
/* SHARED PHOTOREALISTIC PBR MATERIAL SUITE                                   */
/* ========================================================================== */
function useHardwareMaterials() {
  return useMemo(() => {
    const air = createAerospacePanelTextures()
    const steel = createIndustrialSteelTextures()
    const runwayTex = createWeatheredRunwayTextures()

    const stealthAirframe = new THREE.MeshPhysicalMaterial({
      map: air.map,
      bumpMap: air.bumpMap,
      bumpScale: 0.022,
      roughnessMap: air.roughnessMap,
      metalness: 0.78,
      roughness: 0.44,
      clearcoat: 0.16,
      clearcoatRoughness: 0.36,
      side: THREE.DoubleSide,
    })

    const titanium = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#8e949f'),
      metalness: 0.94,
      roughness: 0.28,
      clearcoat: 0.18,
      clearcoatRoughness: 0.26,
      bumpMap: steel.bumpMap,
      bumpScale: 0.014,
      roughnessMap: steel.roughnessMap,
    })

    const heatBluedTitanium = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#656d7a'),
      metalness: 0.96,
      roughness: 0.24,
      iridescence: 0.55,
      iridescenceIOR: 1.5,
      iridescenceThicknessMinimum: 180,
      iridescenceThicknessMaximum: 410,
      bumpMap: steel.bumpMap,
      bumpScale: 0.018,
      roughnessMap: steel.roughnessMap,
    })

    const pipelineWall = new THREE.MeshPhysicalMaterial({
      map: steel.map,
      bumpMap: steel.bumpMap,
      bumpScale: 0.028,
      roughnessMap: steel.roughnessMap,
      metalness: 0.88,
      roughness: 0.34,
      clearcoat: 0.14,
      clearcoatRoughness: 0.35,
      side: THREE.DoubleSide,
    })

    const brushedSteel = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6b727f'),
      metalness: 0.92,
      roughness: 0.28,
      clearcoat: 0.15,
      clearcoatRoughness: 0.3,
      bumpMap: steel.bumpMap,
      bumpScale: 0.02,
      roughnessMap: steel.roughnessMap,
      side: THREE.DoubleSide,
    })

    // Matte reinforced concrete bulkhead anchoring the tunnel portal into the ground
    const portalConcrete = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#13161b'),
      metalness: 0.18,
      roughness: 0.86,
      bumpMap: steel.bumpMap,
      bumpScale: 0.015,
    })

    const darkAnodized = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#111419'),
      metalness: 0.84,
      roughness: 0.38,
      bumpMap: steel.bumpMap,
      bumpScale: 0.01,
      roughnessMap: steel.roughnessMap,
      side: THREE.DoubleSide,
    })

    const gunmetal = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272c35'),
      metalness: 0.88,
      roughness: 0.32,
      bumpMap: steel.bumpMap,
      bumpScale: 0.012,
      roughnessMap: steel.roughnessMap,
    })

    const canopyGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#141210'),
      metalness: 0.42,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.72,
      iridescenceIOR: 1.65,
      iridescenceThicknessMinimum: 280,
      iridescenceThicknessMaximum: 440,
      envMapIntensity: 1.75,
    })

    const siliconDie = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#18212e'),
      metalness: 0.92,
      roughness: 0.14,
      iridescence: 0.78,
      iridescenceIOR: 1.8,
      iridescenceThicknessMinimum: 210,
      iridescenceThicknessMaximum: 560,
    })

    const runwaySurface = new THREE.MeshStandardMaterial({
      map: runwayTex.map,
      bumpMap: runwayTex.bumpMap,
      bumpScale: 0.018,
      roughnessMap: runwayTex.roughnessMap,
      metalness: 0.18,
      roughness: 0.72,
    })

    const terrainGround = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#07080a'),
      metalness: 0.08,
      roughness: 0.94,
    })

    const hallFloor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#080a0e'),
      metalness: 0.24,
      roughness: 0.82,
    })

    return {
      air,
      steel,
      runwayTex,
      stealthAirframe,
      titanium,
      heatBluedTitanium,
      pipelineWall,
      brushedSteel,
      portalConcrete,
      darkAnodized,
      gunmetal,
      canopyGlass,
      siliconDie,
      runwaySurface,
      terrainGround,
      hallFloor,
      dispose() {
        air.map.dispose()
        air.bumpMap.dispose()
        air.roughnessMap.dispose()
        steel.map.dispose()
        steel.bumpMap.dispose()
        steel.roughnessMap.dispose()
        runwayTex.map.dispose()
        runwayTex.bumpMap.dispose()
        runwayTex.roughnessMap.dispose()
        stealthAirframe.dispose()
        titanium.dispose()
        heatBluedTitanium.dispose()
        pipelineWall.dispose()
        brushedSteel.dispose()
        portalConcrete.dispose()
        darkAnodized.dispose()
        gunmetal.dispose()
        canopyGlass.dispose()
        siliconDie.dispose()
        runwaySurface.dispose()
        terrainGround.dispose()
        hallFloor.dispose()
      },
    }
  }, [])
}

/* ========================================================================== */
/* ACT I & II: NATURAL AIRFIELD RUNWAY + PHOTOREALISTIC STEALTH JET           */
/* ========================================================================== */
const SHOCK_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  uniform float uTime;
  uniform float uThrottle;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(uv.y * 34.0 - uTime * 18.0) * 0.024 * (1.0 - uv.y) * uThrottle;
    pos.x *= 1.0 + wave;
    pos.z *= 1.0 + wave;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`

const SHOCK_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  uniform float uTime;
  uniform float uThrottle;

  void main() {
    float axial = 1.0 - vUv.y;
    float fresnelCore = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 2.1);

    float diamonds = pow(max(0.0, cos(axial * 36.0 - uTime * 12.0)), 7.0);
    float fineWave = pow(max(0.0, cos(axial * 72.0 - uTime * 18.0)), 9.0) * 0.25;
    float throatFade = smoothstep(0.0, 0.04, axial) * smoothstep(0.32, 0.02, axial);
    float tailAtten = smoothstep(1.0, 0.05, axial);

    vec3 burntAmber = vec3(1.25, 0.52, 0.1);
    vec3 whiteAmber = vec3(1.45, 1.04, 0.68);
    vec3 ionBlue = vec3(0.42, 0.62, 0.92);

    vec3 col = mix(ionBlue, burntAmber, clamp(throatFade * 1.15 + diamonds * 0.85, 0.0, 1.0));
    col = mix(col, whiteAmber, clamp(diamonds * 0.72 * (1.0 - axial * 0.5) + throatFade * 0.35, 0.0, 1.0));

    float density = (throatFade * 0.65 + (diamonds + fineWave) * 0.88 + 0.07) * tailAtten * fresnelCore * uThrottle;
    gl_FragColor = vec4(col * density, clamp(density * 0.72, 0.0, 0.84));
  }
`

function SupersonicJetFlight({
  materials,
  jetCurve,
  jetWorldPosRef,
  storyRef,
  reducedMotion,
  isMobile,
}) {
  const jetGroupRef = useRef(null)
  const vaporLeftRef = useRef(null)
  const vaporRightRef = useRef(null)
  const afterburnerLightRef = useRef(null)
  const elapsedRef = useRef(1.4)

  const geometries = useMemo(() => {
    const airframe = buildLoftedStealthAirframe()

    const rightWing = buildTaperedAirfoilSurface({
      rootX: 0.92,
      tipX: 4.35,
      rootLeadZ: -1.35,
      rootTrailZ: 1.75,
      tipLeadZ: 1.42,
      tipTrailZ: 2.15,
      rootThick: 0.24,
      tipThick: 0.032,
      rootY: -0.04,
      tipY: -0.09,
      mirrorX: false,
    })
    const leftWing = buildTaperedAirfoilSurface({
      rootX: 0.92,
      tipX: 4.35,
      rootLeadZ: -1.35,
      rootTrailZ: 1.75,
      tipLeadZ: 1.42,
      tipTrailZ: 2.15,
      rootThick: 0.24,
      tipThick: 0.032,
      rootY: -0.04,
      tipY: -0.09,
      mirrorX: true,
    })

    const rightTail = buildTaperedAirfoilSurface({
      rootX: 0.65,
      tipX: 2.28,
      rootLeadZ: 1.85,
      rootTrailZ: 2.65,
      tipLeadZ: 2.75,
      tipTrailZ: 3.12,
      rootThick: 0.11,
      tipThick: 0.022,
      rootY: -0.02,
      tipY: -0.05,
      mirrorX: false,
    })
    const leftTail = buildTaperedAirfoilSurface({
      rootX: 0.65,
      tipX: 2.28,
      rootLeadZ: 1.85,
      rootTrailZ: 2.65,
      tipLeadZ: 2.75,
      tipTrailZ: 3.12,
      rootThick: 0.11,
      tipThick: 0.022,
      rootY: -0.02,
      tipY: -0.05,
      mirrorX: true,
    })

    const rightFin = buildTaperedVerticalFin(1)
    const leftFin = buildTaperedVerticalFin(-1)

    const plumeOuter = new THREE.CylinderGeometry(0.42, 0.06, 4.8, 30, 26, true)
    plumeOuter.rotateX(-Math.PI / 2)
    plumeOuter.translate(0, 0, 2.4)

    const plumeInner = new THREE.CylinderGeometry(0.24, 0.02, 3.6, 24, 18, true)
    plumeInner.rotateX(-Math.PI / 2)
    plumeInner.translate(0, 0, 1.8)

    const vaporGeo = new THREE.CylinderGeometry(0.006, 0.065, 6.2, 8, 1, true)
    vaporGeo.rotateX(-Math.PI / 2)
    vaporGeo.translate(0, 0, 3.1)

    // CNC-chamfered titanium nozzle turkey-feather petals (eliminates boxy edges close-up!)
    const outerPetalGeo = createChamferedBoxGeo(0.175, 0.04, 0.8, 0.01)
    const innerPetalGeo = createChamferedBoxGeo(0.14, 0.024, 0.62, 0.006)

    return {
      airframe,
      rightWing,
      leftWing,
      rightTail,
      leftTail,
      rightFin,
      leftFin,
      plumeOuter,
      plumeInner,
      vaporGeo,
      outerPetalGeo,
      innerPetalGeo,
    }
  }, [])

  const shockMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHOCK_VERTEX,
        fragmentShader: SHOCK_FRAGMENT,
        uniforms: {
          uTime: { value: 1.4 },
          uThrottle: { value: 1.0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    []
  )

  const vaporMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0.0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uOpacity;
          void main() {
            float fade = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
            gl_FragColor = vec4(vec3(0.82, 0.86, 0.92), fade * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  )

  const petalCount = isMobile ? 12 : 18
  const petals = useMemo(
    () => Array.from({ length: petalCount }, (_, i) => ({ angle: (i / petalCount) * Math.PI * 2 })),
    [petalCount]
  )

  // Low-profile recessed runway edge light fixtures (real small airfield ground lights, NOT huge neon bars!)
  const runwayAngle = -Math.atan2(18.5 - 1.1, 34 + 0.6)
  const edgeLightRef = useRef(null)
  const edgeLightCount = 36

  useEffect(() => {
    if (!edgeLightRef.current) return
    const d = new THREE.Object3D()
    let idx = 0
    for (let i = 0; i < 18; i++) {
      const z = 18 - i * 2.45
      d.position.set(-6.2, 0.04, z)
      d.scale.set(0.09, 0.045, 0.18)
      d.updateMatrix()
      edgeLightRef.current.setMatrixAt(idx++, d.matrix)

      d.position.set(6.2, 0.04, z)
      d.scale.set(0.09, 0.045, 0.18)
      d.updateMatrix()
      edgeLightRef.current.setMatrixAt(idx++, d.matrix)
    }
    edgeLightRef.current.instanceMatrix.needsUpdate = true
  }, [])

  const tmpPos = useMemo(() => new THREE.Vector3(), [])
  const tmpAhead = useMemo(() => new THREE.Vector3(), [])
  const tmpLookMat = useMemo(() => new THREE.Matrix4(), [])
  const tmpQuat = useMemo(() => new THREE.Quaternion(), [])
  const bankQuat = useMemo(() => new THREE.Quaternion(), [])
  const pitchQuat = useMemo(() => new THREE.Quaternion(), [])
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), [])
  const xAxis = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose())
      shockMaterial.dispose()
      vaporMat.dispose()
    }
  }, [geometries, shockMaterial, vaporMat])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = storyRef.current.progress
    // Drive jet smoothly from the SAME C1 monotonic arc-length parameter u(p) as the camera,
    // keeping the jet gracefully ~12-16 units ahead through the entire steel pipeline before
    // climbing smoothly upward out of the vault exhaust bay right as the GPU hall opens!
    const splineU = mapScrollToSplineU(p)
    const flightU = THREE.MathUtils.clamp(splineU / 0.86, 0, 1)

    if (!reducedMotion) {
      elapsedRef.current += dt
      shockMaterial.uniforms.uTime.value = elapsedRef.current
    }

    const throttle = 0.82 + THREE.MathUtils.smoothstep(p, 0.04, 0.24) * 0.36
    shockMaterial.uniforms.uThrottle.value = throttle

    if (afterburnerLightRef.current) {
      afterburnerLightRef.current.intensity = 6.2 * throttle
    }

    if (jetGroupRef.current) {
      jetCurve.getPointAt(flightU, tmpPos)
      jetCurve.getPointAt(Math.min(1, flightU + 0.012), tmpAhead)

      if (!reducedMotion) {
        tmpPos.y += Math.sin(elapsedRef.current * 2.1) * 0.016
      }

      jetGroupRef.current.position.copy(tmpPos)
      jetWorldPosRef.current.copy(tmpPos)

      tmpLookMat.lookAt(tmpPos, tmpAhead, WORLD_UP)
      tmpQuat.setFromRotationMatrix(tmpLookMat)

      const rightBank = Math.sin(THREE.MathUtils.smoothstep(p, 0.06, 0.27) * Math.PI)
      const tunnelCurveBank = Math.sin(THREE.MathUtils.smoothstep(p, 0.28, 0.49) * Math.PI)
      const takeoffPitch = Math.sin(THREE.MathUtils.smoothstep(p, 0.06, 0.22) * Math.PI) * 0.12
      const rollAngle = -rightBank * 0.36 + tunnelCurveBank * 0.2

      pitchQuat.setFromAxisAngle(xAxis, takeoffPitch)
      bankQuat.setFromAxisAngle(zAxis, rollAngle)

      jetGroupRef.current.quaternion.copy(tmpQuat).multiply(pitchQuat).multiply(bankQuat)
      jetGroupRef.current.visible = flightU < 0.995
    }

    const vaporOpacity =
      THREE.MathUtils.smoothstep(p, 0.1, 0.22) *
      (1 - THREE.MathUtils.smoothstep(p, 0.45, 0.54)) *
      0.24
    vaporMat.uniforms.uOpacity.value = vaporOpacity
    if (vaporLeftRef.current) vaporLeftRef.current.visible = vaporOpacity > 0.01
    if (vaporRightRef.current) vaporRightRef.current.visible = vaporOpacity > 0.01
  })

  return (
    <group>
      {/* Expansive Seamless Dark Airfield Ground fading naturally into horizon fog (NO floating slab edge!) */}
      <mesh
        position={[10, -2.26, -24]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.terrainGround}
      >
        <planeGeometry args={[260, 220]} />
      </mesh>

      {/* Weathered Asphalt & Concrete Runway Flush with Ground leading smoothly into the Steel Portal */}
      <group position={[8.6, -2.23, -13.2]} rotation={[0, runwayAngle, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={materials.runwaySurface}>
          <planeGeometry args={[17.5, 48]} />
        </mesh>

        {/* Subtle Recessed Airfield Edge Fixtures */}
        <instancedMesh ref={edgeLightRef} args={[null, null, edgeLightCount]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color={[1.05, 0.92, 0.72]} toneMapped={false} />
        </instancedMesh>
      </group>

      {/* ================================================================= */}
      {/* PHOTOREALISTIC LOFTED STEALTH SUPERSONIC AIRCRAFT                 */}
      {/* ================================================================= */}
      <group ref={jetGroupRef} position={[1.1, -0.85, 0.6]}>
        <mesh geometry={geometries.airframe} material={materials.stealthAirframe} />

        {/* Recessed Dark Air Intake Ducts under Forward Chines */}
        <mesh position={[0.78, -0.09, -1.6]} rotation={[0, -0.18, 0]} material={materials.darkAnodized}>
          <boxGeometry args={[0.38, 0.2, 0.9]} />
        </mesh>
        <mesh position={[-0.78, -0.09, -1.6]} rotation={[0, 0.18, 0]} material={materials.darkAnodized}>
          <boxGeometry args={[0.38, 0.2, 0.9]} />
        </mesh>

        {/* Flush Smoked Gold-Graphite Stealth Canopy (high-res 48x32) */}
        <mesh
          position={[0, 0.36, -2.15]}
          scale={[0.34, 0.22, 1.48]}
          material={materials.canopyGlass}
        >
          <sphereGeometry args={[1, 48, 32]} />
        </mesh>

        {/* Tapered Diamond-Airfoil Stealth Main Wings, Stabilators & Canted Fins */}
        <mesh geometry={geometries.rightWing} material={materials.stealthAirframe} />
        <mesh geometry={geometries.leftWing} material={materials.stealthAirframe} />
        <mesh geometry={geometries.rightTail} material={materials.stealthAirframe} />
        <mesh geometry={geometries.leftTail} material={materials.stealthAirframe} />
        <mesh geometry={geometries.rightFin} material={materials.stealthAirframe} />
        <mesh geometry={geometries.leftFin} material={materials.stealthAirframe} />

        {/* Deep Hollow Titanium CD Afterburner Nozzle (high-res 48-seg shroud + chamfered petals) */}
        <group position={[0, 0, 2.38]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.titanium}>
            <cylinderGeometry args={[0.63, 0.66, 0.42, 48, 1, true]} />
          </mesh>
          <mesh position={[0, 0, -0.12]} rotation={[Math.PI / 2, 0, 0]} material={materials.darkAnodized}>
            <cylinderGeometry args={[0.48, 0.52, 1.15, 36, 1, true]} />
          </mesh>
          <mesh position={[0, 0, -0.58]} rotation={[Math.PI / 2, 0, 0]} material={materials.darkAnodized}>
            <coneGeometry args={[0.24, 0.48, 28]} />
          </mesh>
          <mesh position={[0, 0, -0.22]}>
            <torusGeometry args={[0.34, 0.022, 12, 36]} />
            <meshBasicMaterial color={[1.45, 0.62, 0.12]} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -0.38]}>
            <torusGeometry args={[0.2, 0.018, 12, 32]} />
            <meshBasicMaterial color={[1.65, 0.85, 0.25]} toneMapped={false} />
          </mesh>

          {petals.map((petal, idx) => (
            <group key={idx} rotation={[0, 0, petal.angle]}>
              <mesh
                geometry={geometries.outerPetalGeo}
                position={[0, 0.56, 0.44]}
                rotation={[-0.14, 0, 0]}
                material={materials.heatBluedTitanium}
              />
              <mesh
                geometry={geometries.innerPetalGeo}
                position={[0, 0.49, 0.34]}
                rotation={[0.08, 0, 0]}
                material={materials.darkAnodized}
              />
              <mesh
                position={[0, 0.64, 0.08]}
                rotation={[Math.PI / 2 - 0.12, 0, 0]}
                material={materials.titanium}
              >
                <cylinderGeometry args={[0.015, 0.015, 0.44, 10]} />
              </mesh>
            </group>
          ))}

          <mesh geometry={geometries.plumeOuter} position={[0, 0, 0.05]} material={shockMaterial} />
          <mesh geometry={geometries.plumeInner} position={[0, 0, 0.02]} material={shockMaterial} />

          <pointLight
            ref={afterburnerLightRef}
            position={[0, 0, 0.9]}
            color="#E87A24"
            intensity={6.2}
            distance={14}
            decay={2}
          />
        </group>

        <pointLight
          position={[-3.2, 3.2, -1.8]}
          color="#D8E0EC"
          intensity={12}
          distance={18}
          decay={2}
        />

        <mesh
          ref={vaporRightRef}
          geometry={geometries.vaporGeo}
          position={[4.3, -0.09, 2.0]}
          material={vaporMat}
        />
        <mesh
          ref={vaporLeftRef}
          geometry={geometries.vaporGeo}
          position={[-4.3, -0.09, 2.0]}
          material={vaporMat}
        />
      </group>
    </group>
  )
}

/* ========================================================================== */
/* ACT II: GROUNDED PORTAL + ENCLOSED STEEL PIPELINE + WATERTIGHT REAL WATER  */
/* ========================================================================== */
const REAL_WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float axial = uv.y * 68.0;
    float lat = (uv.x - 0.5) * 10.6;
    float w1 = sin(axial * 0.62 - uTime * 5.6 + sin(lat * 0.65) * 0.65) * 0.08;
    float w2 = sin(axial * 1.48 - uTime * 8.8 + lat * 1.25) * 0.036;
    float w3 = cos(axial * 2.95 - uTime * 12.4 - lat * 2.1) * 0.015;
    float dampEdge = smoothstep(5.1, 1.4, abs(lat));
    pos += normal * ((w1 + w2 + w3) * dampEdge);

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const REAL_WATER_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform vec3 uJetPos;

  // Multi-directional rotated organic wave ripples (zero grid dots)
  float ripple(vec2 p, float t) {
    float h = 0.0;
    vec2 q = p + vec2(sin(p.y * 0.42 - t * 2.2) * 0.6, cos(p.x * 0.52 + t * 1.4) * 0.42);
    h += sin(dot(q, vec2(0.32, 1.35)) - t * 6.8) * 0.42;
    h += sin(dot(q, vec2(-0.88, 2.45)) - t * 9.6) * 0.26;
    h += cos(dot(q, vec2(1.45, 4.15)) - t * 13.4) * 0.16;
    h += sin(dot(q, vec2(-2.15, 7.6)) - t * 17.8) * 0.09;
    h += cos(dot(q, vec2(3.6, 12.2)) - t * 22.5) * 0.045;
    return h;
  }

  void main() {
    vec2 p = vec2((vUv.x - 0.5) * 10.6, vUv.y * 64.0);
    float eps = 0.075;
    float h0 = ripple(p, uTime);
    float hx = ripple(p + vec2(eps, 0.0), uTime);
    float hy = ripple(p + vec2(0.0, eps), uTime);

    vec3 N = normalize(vec3((h0 - hx) * 1.75, 1.0, (h0 - hy) * 1.75));
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndv = max(0.0, dot(N, V));
    float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.2);

    // Deep dark obsidian-slate industrial water body
    vec3 deepWater = vec3(0.011, 0.017, 0.025);
    vec3 steelSkyReflect = vec3(0.11, 0.145, 0.2);

    vec3 L_overhead = normalize(vec3(0.0, 1.0, -0.35));
    vec3 H_overhead = normalize(L_overhead + V);
    float specOverhead = pow(max(0.0, dot(N, H_overhead)), 104.0);

    float ceilingPool = 0.45 + 0.55 * pow(max(0.0, sin(vUv.y * 38.0)), 4.0);

    // Physical jet combustion amber reflection + subtle aerodynamic wake shimmer underneath the jet
    vec3 toJet = uJetPos - vWorldPos;
    float jetDist = length(toJet);
    vec3 L_jet = toJet / max(jetDist, 0.001);
    vec3 H_jet = normalize(L_jet + V);
    float jetAtten = 1.0 / (1.0 + jetDist * jetDist * 0.024);
    float specJet = pow(max(0.0, dot(N, H_jet)), 48.0) * jetAtten;
    float diffJet = max(0.0, dot(N, L_jet)) * jetAtten * 0.22;

    // Subtle cryo-steel reflection boost as the water funnels into the Data Center manifold hub (vUv.y > 0.8)
    float vaultZone = smoothstep(0.78, 0.96, vUv.y);
    vec3 cryoReflect = vec3(0.32, 0.5, 0.72) * vaultZone * (0.28 + specOverhead * 0.85);

    vec3 col = mix(deepWater, steelSkyReflect, fresnel * 0.78);
    col += vec3(0.68, 0.77, 0.88) * specOverhead * (0.62 + 0.58 * ceilingPool);
    col += cryoReflect;
    col += vec3(1.15, 0.56, 0.16) * (specJet * 1.3 + diffJet);

    // Natural dark wet meniscus shadow where the water meets the curved steel walls & intake sill
    float wallAO = smoothstep(0.04, 0.18, vUv.x) * smoothstep(0.96, 0.82, vUv.x);
    float sillAO = smoothstep(0.0, 0.045, vUv.y);
    col *= (0.28 + 0.72 * wallAO) * (0.35 + 0.65 * sillAO);

    gl_FragColor = vec4(col, 1.0);
  }
`

function PipelineTunnelActII({
  materials,
  pipelineCurve,
  jetWorldPosRef,
  reducedMotion,
  isMobile,
}) {
  const boltInstRef = useRef(null)
  const ribInstRef = useRef(null)
  const fixtureInstRef = useRef(null)
  const elapsedRef = useRef(1.4)

  const boltCount = 32
  const ribCount = 26
  const fixtureCount = 14

  const intakeTransform = useMemo(() => {
    const pos = new THREE.Vector3()
    const tan = new THREE.Vector3()
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    getLevelFrame(pipelineCurve, 0, pos, tan, right, up)
    const mat = new THREE.Matrix4().makeBasis(right, up, tan.clone().negate())
    const quat = new THREE.Quaternion().setFromRotationMatrix(mat)
    return { pos, quat }
  }, [pipelineCurve])

  // Grounded concrete bulkhead portal wall with clean circular cutout anchoring the steel intake into the earth
  const portalWallGeo = useMemo(() => {
    const wall = new THREE.Shape()
    wall.moveTo(-26, -3.2)
    wall.lineTo(26, -3.2)
    wall.lineTo(26, 13.5)
    wall.lineTo(-26, 13.5)
    wall.closePath()

    const hole = new THREE.Path()
    hole.absarc(0, 0, 5.45, 0, Math.PI * 2, true)
    wall.holes.push(hole)

    const g = new THREE.ExtrudeGeometry(wall, {
      depth: 2.8,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.18,
      bevelSegments: 2,
    })
    g.translate(0, 0, -2.6)
    return g
  }, [])

  const curvedGeos = useMemo(() => {
    const bellPts = [
      new THREE.Vector2(5.15, 0.0),
      new THREE.Vector2(5.28, -0.8),
      new THREE.Vector2(5.72, -1.65),
      new THREE.Vector2(6.55, -2.2),
      new THREE.Vector2(7.05, -2.2),
      new THREE.Vector2(7.05, -1.7),
      new THREE.Vector2(6.15, -1.1),
      new THREE.Vector2(5.72, 0.0),
    ]
    const intakeBell = new THREE.LatheGeometry(bellPts, 64)
    intakeBell.rotateX(-Math.PI / 2)

    const segs = isMobile ? 48 : 96
    const fullSteelHull = buildCurvedTunnelShell(pipelineCurve, segs, isMobile ? 36 : 56, 5.35)

    // Full wall-to-wall watertight water channel (high-res smooth mesh)
    const waterRibbon = buildWatertightChannelSurface(
      pipelineCurve,
      isMobile ? 72 : 160,
      isMobile ? 28 : 56,
      10.75,
      -1.85
    )

    const beamOffsets = [
      [-4.95, 1.3],
      [4.95, 1.3],
      [-3.5, 3.8],
      [3.5, 3.8],
    ]
    const beams = beamOffsets.map(([rx, ry]) => {
      const c = createOffsetCurve(pipelineCurve, rx, ry, 36)
      return new THREE.TubeGeometry(c, isMobile ? 40 : 76, 0.16, 10, false)
    })

    return { intakeBell, fullSteelHull, waterRibbon, beams }
  }, [pipelineCurve, isMobile])

  const waterMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: REAL_WATER_VERTEX,
        fragmentShader: REAL_WATER_FRAGMENT,
        uniforms: {
          uTime: { value: 1.4 },
          uJetPos: { value: new THREE.Vector3(18.5, 0.2, -34) },
        },
        transparent: false,
        side: THREE.DoubleSide,
      }),
    []
  )

  useEffect(() => {
    if (!boltInstRef.current) return
    const d = new THREE.Object3D()
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2
      d.position.set(Math.cos(a) * 6.65, Math.sin(a) * 6.65, 2.25)
      d.rotation.set(Math.PI / 2, 0, a)
      d.updateMatrix()
      boltInstRef.current.setMatrixAt(i, d.matrix)
    }
    boltInstRef.current.instanceMatrix.needsUpdate = true
  }, [])

  useEffect(() => {
    const d = new THREE.Object3D()
    const pos = new THREE.Vector3()
    const tan = new THREE.Vector3()
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    const basis = new THREE.Matrix4()

    if (ribInstRef.current) {
      for (let i = 0; i < ribCount; i++) {
        const t = 0.02 + (i / (ribCount - 1)) * 0.965
        getLevelFrame(pipelineCurve, t, pos, tan, right, up)
        const flare = THREE.MathUtils.smoothstep(t, 0.84, 1.0)
        const scaleR = 1.0 + flare * flare * 0.44
        basis.makeBasis(right, up, tan.clone().negate())
        d.position.copy(pos).addScaledVector(up, flare * flare * 1.15)
        d.quaternion.setFromRotationMatrix(basis)
        d.scale.set(scaleR, scaleR, 1)
        d.updateMatrix()
        ribInstRef.current.setMatrixAt(i, d.matrix)
      }
      ribInstRef.current.instanceMatrix.needsUpdate = true
    }

    if (fixtureInstRef.current) {
      for (let i = 0; i < fixtureCount; i++) {
        const t = 0.05 + (i / (fixtureCount - 1)) * 0.9
        getLevelFrame(pipelineCurve, t, pos, tan, right, up)
        basis.makeBasis(right, up, tan.clone().negate())
        d.position.copy(pos).addScaledVector(up, 4.92)
        d.quaternion.setFromRotationMatrix(basis)
        d.scale.set(0.55, 0.06, 2.2)
        d.updateMatrix()
        fixtureInstRef.current.setMatrixAt(i, d.matrix)
      }
      fixtureInstRef.current.instanceMatrix.needsUpdate = true
    }
  }, [pipelineCurve])

  useEffect(() => {
    return () => {
      portalWallGeo.dispose()
      curvedGeos.intakeBell.dispose()
      curvedGeos.fullSteelHull.dispose()
      curvedGeos.waterRibbon.dispose()
      curvedGeos.beams.forEach((g) => g.dispose())
      waterMat.dispose()
    }
  }, [portalWallGeo, curvedGeos, waterMat])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!reducedMotion) {
      elapsedRef.current += dt
      waterMat.uniforms.uTime.value = elapsedRef.current
    }
    waterMat.uniforms.uJetPos.value.copy(jetWorldPosRef.current)
  })

  return (
    <group>
      {/* Grounded Reinforced Concrete & Steel Portal Facility Wall anchoring the Pipeline Intake */}
      <group position={intakeTransform.pos} quaternion={intakeTransform.quat}>
        <mesh geometry={portalWallGeo} material={materials.portalConcrete} />
        <mesh geometry={curvedGeos.intakeBell} material={materials.brushedSteel} />

        {/* Flush Steel Portal Drain Apron — level with runway tarmac so there is ZERO raised step bar */}
        <mesh position={[0, -2.52, 0.35]} material={materials.darkAnodized}>
          <boxGeometry args={[10.8, 0.36, 1.4]} />
        </mesh>

        <instancedMesh
          ref={boltInstRef}
          args={[null, null, boltCount]}
          material={materials.titanium}
        >
          <cylinderGeometry args={[0.14, 0.14, 0.28, 6]} />
        </instancedMesh>

        <mesh position={[0, 0, 0.85]}>
          <torusGeometry args={[5.44, 0.032, 10, 64]} />
          <meshBasicMaterial color={[0.78, 0.88, 1.05]} toneMapped={false} />
        </mesh>

        <pointLight
          position={[-3.5, 4.5, 6.5]}
          color="#D2DCE8"
          intensity={16}
          distance={26}
          decay={2}
        />
      </group>

      {/* Fully Enclosed 360° Heavy-Gauge Welded Brushed Steel Conduit */}
      <mesh geometry={curvedGeos.fullSteelHull} material={materials.pipelineWall} />

      {curvedGeos.beams.map((geo, i) => (
        <mesh key={i} geometry={geo} material={materials.gunmetal} />
      ))}

      <instancedMesh
        ref={ribInstRef}
        args={[null, null, ribCount]}
        material={materials.brushedSteel}
      >
        <torusGeometry args={[5.15, 0.19, 20, 64]} />
      </instancedMesh>

      <instancedMesh ref={fixtureInstRef} args={[null, null, fixtureCount]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={[1.15, 1.2, 1.28]} toneMapped={false} />
      </instancedMesh>

      <pointLight position={[22.0, 3.6, -48]} color="#CFD9E6" intensity={16} distance={28} decay={2} />
      <pointLight position={[15.0, 3.6, -72]} color="#CFD9E6" intensity={16} distance={28} decay={2} />
      <pointLight position={[3.5, 3.6, -92]} color="#CFD9E6" intensity={14} distance={26} decay={2} />

      {/* Wall-to-Wall Watertight Dark Mirror Turbulent Flowing Water */}
      <mesh geometry={curvedGeos.waterRibbon} material={waterMat} />
    </group>
  )
}

/* ========================================================================== */
/* ACT III–V: CONNECTED HYPERSCALE DATA CENTER VAULT + 7 LINKED AI GPUs       */
/* ========================================================================== */
const FIBER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FIBER_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uActive;
  uniform float uSpeed;
  uniform float uOffset;

  void main() {
    float p1 = fract(vUv.x * 2.0 - uTime * uSpeed + uOffset);
    float pulse1 = smoothstep(0.16, 0.0, abs(p1 - 0.5));
    float p2 = fract(vUv.x * 2.0 + uTime * (uSpeed * 0.72) + uOffset * 1.7);
    float pulse2 = smoothstep(0.12, 0.0, abs(p2 - 0.5)) * 0.45;

    float pulse = max(pulse1, pulse2);
    vec3 jacket = vec3(0.05, 0.06, 0.08);
    vec3 activeOptical = vec3(0.66, 0.84, 1.18);
    vec3 quietOptical = vec3(0.26, 0.38, 0.54);

    vec3 pulseColor = mix(quietOptical, activeOptical, uActive);
    vec3 col = mix(jacket, pulseColor * (1.0 + uActive * 0.45), clamp(pulse + uActive * 0.22, 0.0, 1.0));
    gl_FragColor = vec4(col, 0.96);
  }
`

function GpuModule({
  node,
  index,
  materials,
  gpuGeos,
  storyRef,
  isMobile,
  onHoverNode,
  onSelectNode,
}) {
  const groupRef = useRef(null)
  const ledMatRef = useRef(null)
  const baseY = node.pos[1]

  const finCount = isMobile ? 6 : 10
  const finPositions = useMemo(() => {
    const arr = []
    for (let i = 0; i < finCount; i++) {
      const t = i / (finCount - 1) - 0.5
      arr.push(t * 1.65)
    }
    return arr
  }, [finCount])

  useFrame((_, delta) => {
    const activeIdx =
      storyRef.current.hoveredPubIndex !== null
        ? storyRef.current.hoveredPubIndex
        : storyRef.current.activePubIndex
    const isActive = activeIdx === index

    if (groupRef.current) {
      const targetY = baseY + (isActive ? 0.24 : 0)
      groupRef.current.position.y = THREE.MathUtils.damp(
        groupRef.current.position.y,
        targetY,
        7,
        delta
      )
    }

    if (ledMatRef.current) {
      const targetR = isActive ? 0.85 : 0.24
      const targetG = isActive ? 1.04 : 0.32
      const targetB = isActive ? 1.38 : 0.44
      ledMatRef.current.color.r = THREE.MathUtils.damp(ledMatRef.current.color.r, targetR, 8, delta)
      ledMatRef.current.color.g = THREE.MathUtils.damp(ledMatRef.current.color.g, targetG, 8, delta)
      ledMatRef.current.color.b = THREE.MathUtils.damp(ledMatRef.current.color.b, targetB, 8, delta)
    }
  })

  return (
    <group
      ref={groupRef}
      position={node.pos}
      rotation={[0, node.rotY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHoverNode(index)
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHoverNode(null)
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelectNode(index)
      }}
    >
      {/* CNC-Chamfered Anodized Baseplate & Brushed Aluminum Shroud Rails */}
      <mesh geometry={gpuGeos.base} position={[0, 0, 0]} material={materials.darkAnodized} />
      <mesh geometry={gpuGeos.rail} position={[-1.08, 0.18, 0]} material={materials.brushedSteel} />
      <mesh geometry={gpuGeos.rail} position={[1.08, 0.18, 0]} material={materials.brushedSteel} />
      <mesh geometry={gpuGeos.rearBar} position={[0, 0.18, -1.28]} material={materials.gunmetal} />

      {/* Precision Anodized Heatsink Cooling Fin Array */}
      {finPositions.map((fx, i) => (
        <mesh key={i} geometry={gpuGeos.fin} position={[fx, 0.24, -0.78]} material={materials.gunmetal} />
      ))}

      {/* Interposer Substrate + Chamfered Iridescent AI GPU Silicon Die */}
      <mesh geometry={gpuGeos.interposer} position={[0, 0.14, 0.35]} material={materials.darkAnodized} />
      <mesh geometry={gpuGeos.die} position={[0, 0.19, 0.35]} material={materials.siliconDie} />
      <mesh position={[0, 0.185, -0.1]} material={materials.titanium}>
        <boxGeometry args={[0.84, 0.035, 0.05]} />
      </mesh>
      <mesh position={[0, 0.185, 0.8]} material={materials.titanium}>
        <boxGeometry args={[0.84, 0.035, 0.05]} />
      </mesh>

      {/* 4 Flanking Beveled HBM3e Memory Stack Chiplets */}
      {[
        [-0.54, 0.185, 0.12],
        [-0.54, 0.185, 0.58],
        [0.54, 0.185, 0.12],
        [0.54, 0.185, 0.58],
      ].map(([hx, hy, hz], i) => (
        <mesh key={i} geometry={gpuGeos.hbm} position={[hx, hy, hz]} material={materials.titanium} />
      ))}

      {/* Dual Stainless Liquid-Cooling Quick-Disconnect Manifold Ports */}
      <mesh position={[-0.65, 0.25, -1.36]} rotation={[Math.PI / 2, 0, 0]} material={materials.titanium}>
        <cylinderGeometry args={[0.08, 0.08, 0.28, 20]} />
      </mesh>
      <mesh position={[0.65, 0.25, -1.36]} rotation={[Math.PI / 2, 0, 0]} material={materials.titanium}>
        <cylinderGeometry args={[0.08, 0.08, 0.28, 20]} />
      </mesh>

      {/* Front QSFP-DD InfiniBand Optical Status Bar */}
      <mesh position={[0, 0.17, 1.36]}>
        <boxGeometry args={[1.65, 0.048, 0.05]} />
        <meshBasicMaterial
          ref={ledMatRef}
          color={[0.85, 1.04, 1.38]}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function GpuFabricActIII({
  materials,
  storyRef,
  reducedMotion,
  isMobile,
  onHoverNode,
  onSelectNode,
}) {
  const activeFocusLightRef = useRef(null)

  // Shared CNC-chamfered geometries reused across all 7 GPU modules (zero draw overhead)
  const gpuGeos = useMemo(
    () => ({
      base: createChamferedBoxGeo(2.35, 0.22, 2.75, 0.032),
      rail: createChamferedBoxGeo(0.18, 0.24, 2.75, 0.025),
      rearBar: createChamferedBoxGeo(2.0, 0.24, 0.18, 0.024),
      fin: createChamferedBoxGeo(0.045, 0.26, 0.85, 0.008),
      interposer: createChamferedBoxGeo(1.48, 0.06, 1.38, 0.014),
      die: createChamferedBoxGeo(0.72, 0.05, 0.82, 0.012),
      hbm: createChamferedBoxGeo(0.24, 0.045, 0.34, 0.009),
      curb: createChamferedBoxGeo(0.26, 0.36, 12.0, 0.04),
    }),
    []
  )

  const fiberData = useMemo(() => {
    return GPU_LINKS.map(([aIdx, bIdx], i) => {
      const a = new THREE.Vector3(...GPU_NODES[aIdx].pos)
      const b = new THREE.Vector3(...GPU_NODES[bIdx].pos)
      const mid = a.clone().add(b).multiplyScalar(0.5)
      mid.y += 0.55 + (i % 3) * 0.28
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(a.x, a.y + 0.18, a.z),
        mid,
        new THREE.Vector3(b.x, b.y + 0.18, b.z),
      ])
      const geometry = new THREE.TubeGeometry(
        curve,
        isMobile ? 24 : 48,
        0.044,
        12,
        false
      )
      const material = new THREE.ShaderMaterial({
        vertexShader: FIBER_VERTEX,
        fragmentShader: FIBER_FRAGMENT,
        uniforms: {
          uTime: { value: 1.4 },
          uActive: { value: aIdx === 0 || bIdx === 0 ? 1.0 : 0.0 },
          uSpeed: { value: 0.42 + (i % 4) * 0.08 },
          uOffset: { value: i * 0.27 },
        },
        transparent: true,
        toneMapped: false,
      })
      return { aIdx, bIdx, geometry, material }
    })
  }, [isMobile])

  const coolantFeedGeos = useMemo(() => {
    const hub = new THREE.Vector3(0, -1.65, -111.6)
    return GPU_NODES.map((node) => {
      const target = new THREE.Vector3(node.pos[0], node.pos[1] + 0.24, node.pos[2] - 1.2)
      const mid = hub.clone().lerp(target, 0.5)
      mid.y += 0.32
      const curve = new THREE.CatmullRomCurve3([hub, mid, target])
      return new THREE.TubeGeometry(curve, 18, 0.058, 8, false)
    })
  }, [])

  useEffect(() => {
    return () => {
      Object.values(gpuGeos).forEach((g) => g.dispose())
      fiberData.forEach((f) => {
        f.geometry.dispose()
        f.material.dispose()
      })
      coolantFeedGeos.forEach((g) => g.dispose())
    }
  }, [gpuGeos, fiberData, coolantFeedGeos])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    const activeIdx =
      storyRef.current.hoveredPubIndex !== null
        ? storyRef.current.hoveredPubIndex
        : storyRef.current.activePubIndex

    if (activeFocusLightRef.current) {
      const targetNode = GPU_NODES[activeIdx] || GPU_NODES[0]
      if (reducedMotion) {
        activeFocusLightRef.current.position.set(
          targetNode.pos[0],
          targetNode.pos[1] + 1.35,
          targetNode.pos[2] + 0.3
        )
      } else {
        activeFocusLightRef.current.position.x = THREE.MathUtils.damp(
          activeFocusLightRef.current.position.x,
          targetNode.pos[0],
          7,
          dt
        )
        activeFocusLightRef.current.position.y = THREE.MathUtils.damp(
          activeFocusLightRef.current.position.y,
          targetNode.pos[1] + 1.35,
          7,
          dt
        )
        activeFocusLightRef.current.position.z = THREE.MathUtils.damp(
          activeFocusLightRef.current.position.z,
          targetNode.pos[2] + 0.3,
          7,
          dt
        )
      }
    }

    for (let i = 0; i < fiberData.length; i++) {
      const f = fiberData[i]
      if (!reducedMotion) {
        f.material.uniforms.uTime.value += dt
      }
      const connected = f.aIdx === activeIdx || f.bIdx === activeIdx ? 1.0 : 0.0
      f.material.uniforms.uActive.value = THREE.MathUtils.damp(
        f.material.uniforms.uActive.value,
        connected,
        7,
        dt
      )
    }
  })

  return (
    <group>
      {/* Hyperscale Data Center Vault Floor & Architectural Framing Columns */}
      <mesh
        position={[0, -2.05, -118]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.hallFloor}
      >
        <planeGeometry args={[76, 68]} />
      </mesh>

      {/* Architectural Expanding Vault Portal Ribs bridging the flared steel tunnel seamlessly into the Compute Hall */}
      {[
        { z: -102.5, r: 8.6, y: 1.8 },
        { z: -106.5, r: 10.2, y: 2.3 },
        { z: -111.5, r: 11.8, y: 2.8 },
      ].map((arch, i) => (
        <mesh
          key={i}
          position={[0, arch.y, arch.z]}
          material={materials.brushedSteel}
        >
          <torusGeometry args={[arch.r, 0.24, 20, 72, Math.PI]} />
        </mesh>
      ))}

      {/* Architectural Data Center Columns & Overhead Beams flanking the Compute Hall */}
      {[-106, -116, -126].map((pz) => (
        <group key={pz}>
          <mesh position={[-11.8, 4.0, pz]} material={materials.darkAnodized}>
            <boxGeometry args={[0.75, 12.2, 0.9]} />
          </mesh>
          <mesh position={[11.8, 4.0, pz]} material={materials.darkAnodized}>
            <boxGeometry args={[0.75, 12.2, 0.9]} />
          </mesh>
          <mesh position={[0, 10.2, pz]} material={materials.gunmetal}>
            <boxGeometry args={[24.4, 0.5, 0.65]} />
          </mesh>
        </group>
      ))}

      {/* Chamfered Stainless Spillway Channel Curbs guiding the unbroken tunnel water straight into the Manifold Hub */}
      <mesh geometry={gpuGeos.curb} position={[-1.35, -1.82, -106.0]} material={materials.brushedSteel} />
      <mesh geometry={gpuGeos.curb} position={[1.35, -1.82, -106.0]} material={materials.brushedSteel} />
      <mesh position={[0, -2.14, -106.0]} material={materials.darkAnodized}>
        <boxGeometry args={[3.0, 0.12, 12.4]} />
      </mesh>

      {/* Central Stainless Cold-Plate Coolant Manifold Hub (high-res 44 segs) */}
      <mesh position={[0, -1.65, -111.6]} material={materials.brushedSteel}>
        <cylinderGeometry args={[1.05, 1.25, 0.55, 44]} />
      </mesh>
      <mesh position={[0, -1.36, -111.6]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.92, 0.032, 16, 48]} />
        <meshBasicMaterial color={[0.76, 0.92, 1.2]} toneMapped={false} />
      </mesh>

      {coolantFeedGeos.map((geo, i) => (
        <mesh key={i} geometry={geo} material={materials.gunmetal} />
      ))}

      {GPU_NODES.map((node, idx) => (
        <GpuModule
          key={node.id}
          node={node}
          index={idx}
          materials={materials}
          gpuGeos={gpuGeos}
          storyRef={storyRef}
          isMobile={isMobile}
          onHoverNode={onHoverNode}
          onSelectNode={onSelectNode}
        />
      ))}

      {fiberData.map((f, i) => (
        <mesh key={i} geometry={f.geometry} material={f.material} />
      ))}

      <pointLight
        ref={activeFocusLightRef}
        position={[0, -0.3, -113.9]}
        color="#A3C1E8"
        intensity={8.0}
        distance={8.5}
        decay={2}
      />

      <pointLight position={[0, 8.5, -115]} color="#C8D6E8" intensity={14} distance={38} decay={2} />
      <pointLight position={[7, 6.5, -112]} color="#E6EAF0" intensity={10} distance={30} decay={2} />
      <pointLight position={[-6, 7.5, -114]} color="#B0C4DE" intensity={6} distance={28} decay={2} />
    </group>
  )
}

/* ========================================================================== */
/* SINGLE CONTINUOUS C² ARC-LENGTH CAMERA SPLINE (ZERO CHOPPY PAUSES!)        */
/* ========================================================================== */
function CameraChoreographyRig({ pipelineCurve, storyRef, reducedMotion, isMobile }) {
  const { camera } = useThree()

  // One unified centripetal CatmullRomCurve3 for camera position + one for lookAt target.
  // Sampled with .getPointAt(u) (arc-length parameterized) -> silky constant cinematic motion!
  const { posCurve, lookCurve } = useMemo(() => {
    const pA = new THREE.Vector3()
    const tA = new THREE.Vector3()
    const rA = new THREE.Vector3()
    const uA = new THREE.Vector3()

    const pB = new THREE.Vector3()
    const tB = new THREE.Vector3()
    const rB = new THREE.Vector3()
    const uB = new THREE.Vector3()

    const pC = new THREE.Vector3()
    const tC = new THREE.Vector3()
    const rC = new THREE.Vector3()
    const uC = new THREE.Vector3()

    getLevelFrame(pipelineCurve, 0.14, pA, tA, rA, uA)
    getLevelFrame(pipelineCurve, 0.5, pB, tB, rB, uB)
    getLevelFrame(pipelineCurve, 0.86, pC, tC, rC, uC)

    const lookA = pipelineCurve.getPointAt(0.38)
    const lookB = pipelineCurve.getPointAt(0.74)
    const lookC = pipelineCurve.getPointAt(1.0)

    const posCurve = new THREE.CatmullRomCurve3(
      [
        // 01 Hero: 3/4 side-profile framing stealth jet aimed rightward down weathered runway
        new THREE.Vector3(-4.4, 1.25, 5.5),
        // 01 Mid: Smooth rightward climb tracking behind the banking stealth jet
        new THREE.Vector3(6.2, 1.25, -7.8),
        // 01->02 Portal entry: Sweeping cleanly into the grounded bolted steel intake
        new THREE.Vector3(16.2, 0.65, -26.5),
        // 02 Inside curved steel pipeline (offset gently right so left Experience cards breathe)
        new THREE.Vector3(pA.x + rA.x * 0.48, pA.y + 0.45, pA.z + rA.z * 0.48),
        new THREE.Vector3(pB.x + rB.x * 0.5, pB.y + 0.4, pB.z + rB.z * 0.5),
        new THREE.Vector3(pC.x + rC.x * 0.32, pC.y + 0.45, pC.z + rC.z * 0.32),
        // 03 Emerging seamlessly out of the diffuser cleanly into the Data Center Compute Vault
        new THREE.Vector3(0.0, 2.65, -105.0),
        // 03 Prime GPU Fabric view
        new THREE.Vector3(0.0, 3.85, -106.8),
        // 04-05 Calm elevated wide-angle architectural overview of the data center
        new THREE.Vector3(0.0, 10.6, -101.5),
      ],
      false,
      'centripetal',
      0.5
    )

    const lookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.5, -0.45, -0.4),
        new THREE.Vector3(13.8, 0.55, -21.0),
        new THREE.Vector3(19.8, 0.1, -42.0),
        new THREE.Vector3(lookA.x, lookA.y - 0.3, lookA.z),
        new THREE.Vector3(lookB.x, lookB.y - 0.32, lookB.z),
        new THREE.Vector3(lookC.x, lookC.y - 0.45, lookC.z - 6.0),
        new THREE.Vector3(0.0, -1.35, -116.5),
        new THREE.Vector3(0.0, -1.5, -118.8),
        new THREE.Vector3(0.0, -1.5, -120.2),
      ],
      false,
      'centripetal',
      0.5
    )

    return { posCurve, lookCurve }
  }, [pipelineCurve])

  const targetPos = useRef(new THREE.Vector3(-4.4, 1.25, 5.5))
  const targetLook = useRef(new THREE.Vector3(1.5, -0.45, -0.4))
  const currentLook = useRef(new THREE.Vector3(1.5, -0.45, -0.4))

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = THREE.MathUtils.clamp(storyRef.current.progress, 0, 1)
    const splineU = mapScrollToSplineU(p)

    // Smooth monotonic mapping from scroll ratio [0..1] to uniform arc-length spline [0..1]
    posCurve.getPointAt(splineU, targetPos.current)
    lookCurve.getPointAt(splineU, targetLook.current)

    // In Act III (Research, 56%–80%), gently ease camera target toward the focused GPU node
    const inResearch =
      THREE.MathUtils.smoothstep(p, 0.56, 0.63) *
      (1 - THREE.MathUtils.smoothstep(p, 0.78, 0.86))

    if (inResearch > 0.01) {
      const idx =
        storyRef.current.hoveredPubIndex !== null
          ? storyRef.current.hoveredPubIndex
          : storyRef.current.activePubIndex
      const node = GPU_NODES[idx] || GPU_NODES[0]

      targetPos.current.x += node.pos[0] * 0.44 * inResearch
      targetPos.current.y += (isMobile ? 1.4 : 0.2) * inResearch
      targetPos.current.z += (node.pos[2] + 118.5) * 0.2 * inResearch

      targetLook.current.x = THREE.MathUtils.lerp(
        targetLook.current.x,
        node.pos[0] * 0.8,
        inResearch
      )
      targetLook.current.y = THREE.MathUtils.lerp(
        targetLook.current.y,
        node.pos[1] + 0.15,
        inResearch
      )
      targetLook.current.z = THREE.MathUtils.lerp(
        targetLook.current.z,
        node.pos[2],
        inResearch
      )
    }

    if (reducedMotion) {
      camera.position.copy(targetPos.current)
      currentLook.current.copy(targetLook.current)
    } else {
      // Responsive smooth damping (eliminates rubber-band lag while staying silky with Lenis)
      const damp = 9.5
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos.current.x, damp, dt)
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos.current.y, damp, dt)
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos.current.z, damp, dt)

      currentLook.current.x = THREE.MathUtils.damp(currentLook.current.x, targetLook.current.x, damp, dt)
      currentLook.current.y = THREE.MathUtils.damp(currentLook.current.y, targetLook.current.y, damp, dt)
      currentLook.current.z = THREE.MathUtils.damp(currentLook.current.z, targetLook.current.z, damp, dt)
    }

    camera.lookAt(currentLook.current)
  })

  return null
}

/* ========================================================================== */
/* MAIN 3D WORLD CONTENT                                                      */
/* ========================================================================== */
function WorldContent({
  storyRef,
  reducedMotion,
  isMobile,
  onHoverNode,
  onSelectNode,
}) {
  const materials = useHardwareMaterials()
  const pipelineCurve = useMemo(() => createPipelineCurve(), [])
  const jetCurve = useMemo(() => createJetFlightCurve(pipelineCurve), [pipelineCurve])
  const jetWorldPosRef = useRef(new THREE.Vector3(1.1, -0.85, 0.6))

  useEffect(() => {
    return () => materials.dispose()
  }, [materials])

  return (
    <>
      <color attach="background" args={['#06070A']} />
      <fog attach="fog" args={['#06070A', 26, 96]} />

      {/* Masterclass Warm-Key / Cool-Rim Studio Softboxes for Multi-Tonal Metal Separation */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#f5f7fb"
          position={[0, 14, 6]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[26, 10, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.75}
          color="#9abae0"
          position={[16, 5, -8]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[20, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#e2d5c4"
          position={[-14, 4, 4]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[16, 6, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#cad3df"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={18}
        />
      </Environment>

      <ambientLight intensity={0.2} color="#cfd5df" />
      <directionalLight position={[12, 16, 12]} intensity={2.25} color="#f7f5f0" />
      <directionalLight position={[-12, 7, -16]} intensity={1.2} color="#98b8dd" />

      <SupersonicJetFlight
        materials={materials}
        jetCurve={jetCurve}
        jetWorldPosRef={jetWorldPosRef}
        storyRef={storyRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      <PipelineTunnelActII
        materials={materials}
        pipelineCurve={pipelineCurve}
        jetWorldPosRef={jetWorldPosRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      <GpuFabricActIII
        materials={materials}
        storyRef={storyRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
        onHoverNode={onHoverNode}
        onSelectNode={onSelectNode}
      />

      <CameraChoreographyRig
        pipelineCurve={pipelineCurve}
        storyRef={storyRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      {/* Cinema DI Color-Grading Stack: 4x MSAA + Halation Bloom + Contrast/Saturation + Vignette + Subtle Film Grain + AgX Tone Mapping */}
      {!isMobile && (
        <EffectComposer multisampling={4}>
          <Bloom
            intensity={0.42}
            luminanceThreshold={1.06}
            luminanceSmoothing={0.28}
            mipmapBlur
          />
          <BrightnessContrast brightness={0.015} contrast={0.075} />
          <HueSaturation hue={0} saturation={0.06} />
          <Vignette eskil={false} offset={0.24} darkness={0.54} />
          <Noise opacity={0.016} premultiply />
          <ToneMapping mode={ToneMappingMode.AGX} />
        </EffectComposer>
      )}
    </>
  )
}

/* ========================================================================== */
/* WEBGL ERROR BOUNDARY FALLBACK                                              */
/* ========================================================================== */
class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 bg-[radial-gradient(circle_at_72%_38%,rgba(122,162,212,0.12),#07080A_68%)]"
        />
      )
    }
    return this.props.children
  }
}

/* ========================================================================== */
/* EXPORTED FULL-VIEWPORT PERSISTENT 3D WEBGL STAGE                           */
/* ========================================================================== */
export default function ExascaleScene3D({
  storyRef,
  onHoverNode,
  onSelectNode,
}) {
  const [isMobile, setIsMobile] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const mobileMq = window.matchMedia('(max-width: 767px)')
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)')

    const sync = () => {
      setIsMobile(mobileMq.matches)
      setReducedMotion(motionMq.matches)
    }
    sync()

    mobileMq.addEventListener('change', sync)
    motionMq.addEventListener('change', sync)
    return () => {
      mobileMq.removeEventListener('change', sync)
      motionMq.removeEventListener('change', sync)
    }
  }, [])

  return (
    <div
      aria-label="Interactive 3D aerospace and exascale infrastructure visualization"
      className="fixed inset-0 z-0 bg-[#07080A]"
    >
      <WebGLErrorBoundary>
        <Canvas
          dpr={isMobile ? [1, 1.5] : [1, 2]}
          camera={{ position: [-4.4, 1.25, 5.5], fov: isMobile ? 54 : 44, near: 0.1, far: 175 }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
            powerPreference: 'high-performance',
          }}
        >
          <WorldContent
            storyRef={storyRef}
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            onHoverNode={onHoverNode}
            onSelectNode={onSelectNode}
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  )
}
