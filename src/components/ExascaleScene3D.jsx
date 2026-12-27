import { Component, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import {
  EffectComposer,
  Bloom,
  Vignette,
  ToneMapping,
} from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import {
  createAerospacePBR,
  createIndustrialSteelPBR,
  createRunwayPBR,
  ensureUv2,
} from './proceduralTextures'
import { ScrollMotionBlur } from './MotionBlurEffect'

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

function mapScrollToSplineU(p) {
  const x = THREE.MathUtils.clamp(p, 0, 1)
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
  return ensureUv2(geo)
}

function buildLoftedStealthAirframe() {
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
  return ensureUv2(geo)
}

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
  const profileU = []
  const profileH = []
  const halfPts = 10
  for (let k = 0; k <= halfPts; k++) {
    const u = 0.5 * (1 - Math.cos((k / halfPts) * Math.PI))
    profileU.push(u)
    profileH.push(Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.54)
  }
  for (let k = halfPts - 1; k >= 0; k--) {
    const u = 0.5 * (1 - Math.cos((k / halfPts) * Math.PI))
    profileU.push(u)
    profileH.push(-Math.sin(Math.pow(u, 0.76) * Math.PI) * 0.36)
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
  return ensureUv2(geo)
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
  return ensureUv2(geo)
}

/* ========================================================================== */
/* WATERTIGHT FLARING STEEL PIPELINE & CONTINUOUS CHANNEL WATER BUILDERS      */
/* ========================================================================== */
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
    const flare = THREE.MathUtils.smoothstep(v, 0.84, 1.0)
    const radius = baseRadius + flare * flare * 2.35

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments
      const theta = u * Math.PI * 2
      const c = Math.cos(theta)
      const s = Math.sin(theta)

      nrm.set(0, 0, 0).addScaledVector(right, c).addScaledVector(up, s).normalize()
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
  return ensureUv2(geo)
}

function buildWatertightChannelSurface(curve, lengthSegments, widthSegments, width, yOffset) {
  const positions = []
  const normals = []
  const uvs = []
  const indices = []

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

    const sillDrop = (1 - THREE.MathUtils.smoothstep(v, 0.0, 0.04)) * 0.58
    const funnel = THREE.MathUtils.smoothstep(v, 0.83, 0.98)
    const localWidth = THREE.MathUtils.lerp(width, 2.15, funnel)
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

function createOffsetCurve(curve, rightOffset, upOffset, samples = 36) {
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
/* SHARED PBR MATERIAL SUITE (TRUE SOBEL NORMAL MAPS + ROUGHNESS + AO + SSS)  */
/* ========================================================================== */
function useHardwareMaterials() {
  return useMemo(() => {
    const air = createAerospacePBR()
    const steel = createIndustrialSteelPBR()
    const runway = createRunwayPBR()

    const stealthAirframe = new THREE.MeshPhysicalMaterial({
      map: air.map,
      normalMap: air.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: air.roughnessMap,
      aoMap: air.aoMap,
      aoMapIntensity: 0.9,
      metalness: 0.78,
      roughness: 1.0, // Driven directly by procedural roughnessMap!
      clearcoat: 0.18,
      clearcoatRoughness: 0.34,
      side: THREE.DoubleSide,
    })

    const titanium = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#9097a3'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: steel.roughnessMap,
      aoMap: steel.aoMap,
      aoMapIntensity: 0.75,
      metalness: 0.95,
      roughness: 0.65,
      clearcoat: 0.2,
      clearcoatRoughness: 0.25,
    })

    const heatBluedTitanium = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#68707f'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: steel.roughnessMap,
      aoMap: steel.aoMap,
      aoMapIntensity: 0.85,
      metalness: 0.96,
      roughness: 0.52,
      iridescence: 0.62,
      iridescenceIOR: 1.5,
      iridescenceThicknessMinimum: 185,
      iridescenceThicknessMaximum: 420,
    })

    const pipelineWall = new THREE.MeshPhysicalMaterial({
      map: steel.map,
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: steel.roughnessMap,
      aoMap: steel.aoMap,
      aoMapIntensity: 1.0,
      metalness: 0.88,
      roughness: 0.88,
      clearcoat: 0.16,
      clearcoatRoughness: 0.34,
      side: THREE.DoubleSide,
    })

    const brushedSteel = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6d7583'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: steel.roughnessMap,
      aoMap: steel.aoMap,
      aoMapIntensity: 0.85,
      metalness: 0.92,
      roughness: 0.7,
      clearcoat: 0.16,
      clearcoatRoughness: 0.28,
      side: THREE.DoubleSide,
    })

    const portalConcrete = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#13161c'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      aoMap: steel.aoMap,
      aoMapIntensity: 0.95,
      metalness: 0.16,
      roughness: 0.88,
    })

    const darkAnodized = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#12151b'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: steel.roughnessMap,
      aoMap: steel.aoMap,
      aoMapIntensity: 0.85,
      metalness: 0.84,
      roughness: 0.82,
      side: THREE.DoubleSide,
    })

    const gunmetal = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272d37'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: steel.roughnessMap,
      aoMap: steel.aoMap,
      aoMapIntensity: 0.8,
      metalness: 0.88,
      roughness: 0.72,
    })

    // Luminous Cryo-Polymer Material (shares compiled PBR program -> zero mid-scroll shader stutter!)
    const cryoSubsurface = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5a86b8'),
      emissive: new THREE.Color('#346094'),
      emissiveIntensity: 0.78,
      metalness: 0.32,
      roughness: 0.12,
      envMapIntensity: 2.2,
    })

    const canopyGlass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#141210'),
      metalness: 0.42,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.74,
      iridescenceIOR: 1.65,
      iridescenceThicknessMinimum: 280,
      iridescenceThicknessMaximum: 440,
      envMapIntensity: 1.85,
    })

    // Mirror-finish AI Silicon Die (shares compiled PBR program -> instant zero-hitch vault entry!)
    const siliconDie = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#24364e'),
      emissive: new THREE.Color('#142338'),
      emissiveIntensity: 0.45,
      metalness: 0.94,
      roughness: 0.1,
      envMapIntensity: 2.4,
    })

    // Damp weathered runway with crisp HDRI specular sheen & rainwater puddle roughness (zero double-render pass!)
    const runwaySurface = new THREE.MeshPhysicalMaterial({
      map: runway.map,
      normalMap: runway.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: runway.roughnessMap,
      aoMap: runway.aoMap,
      aoMapIntensity: 0.92,
      metalness: 0.26,
      roughness: 0.92,
      clearcoat: 0.38,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.85,
    })

    const terrainGround = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#06070a'),
      metalness: 0.08,
      roughness: 0.94,
    })

    const hallFloor = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#080a0f'),
      normalMap: steel.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughnessMap: steel.roughnessMap,
      metalness: 0.28,
      roughness: 0.78,
    })

    return {
      air,
      steel,
      runway,
      stealthAirframe,
      titanium,
      heatBluedTitanium,
      pipelineWall,
      brushedSteel,
      portalConcrete,
      darkAnodized,
      gunmetal,
      cryoSubsurface,
      canopyGlass,
      siliconDie,
      runwaySurface,
      terrainGround,
      hallFloor,
      dispose() {
        air.dispose()
        steel.dispose()
        runway.dispose()
        stealthAirframe.dispose()
        titanium.dispose()
        heatBluedTitanium.dispose()
        pipelineWall.dispose()
        brushedSteel.dispose()
        portalConcrete.dispose()
        darkAnodized.dispose()
        gunmetal.dispose()
        cryoSubsurface.dispose()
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
/* PROCEDURAL HDRI TWILIGHT AEROSPACE SKY DOME (FBM CIRRUS + RAYLEIGH/MIE)    */
/* ========================================================================== */
const HDRI_SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const HDRI_SKY_FRAGMENT = /* glsl */ `
  varying vec3 vWorldDir;
  uniform float uTime;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y, -0.2, 1.0);

    // Deep aerospace night zenith -> cool steel twilight horizon -> subtle distant amber dusk scatter
    vec3 zenith = vec3(0.014, 0.017, 0.025);
    vec3 midSky = vec3(0.032, 0.044, 0.064);
    vec3 horizonSteel = vec3(0.075, 0.098, 0.135);
    vec3 duskWarmth = vec3(0.16, 0.095, 0.058);

    float hMask = exp(-max(0.0, elev) * 5.2);
    vec3 col = mix(zenith, midSky, smoothstep(0.65, 0.05, elev));
    col = mix(col, horizonSteel, hMask * 0.72);

    // Subtle directional twilight Mie scatter toward forward-right horizon (+X, -Z)
    vec3 sunDir = normalize(vec3(0.45, 0.06, -0.88));
    float mie = pow(max(0.0, dot(dir, sunDir)), 8.0);
    col += duskWarmth * mie * hMask * 0.85;

    // High-altitude faint FBM cirrus cloud band catching twilight horizon light
    if (elev > 0.01) {
      vec2 cloudUv = dir.xz / (elev + 0.18) * 0.65 + vec2(uTime * 0.004, -uTime * 0.002);
      float clouds = smoothstep(0.46, 0.78, fbm(cloudUv));
      float cloudFade = smoothstep(0.01, 0.14, elev) * smoothstep(0.68, 0.18, elev);
      col += vec3(0.09, 0.11, 0.15) * clouds * cloudFade * 0.55;
    }

    // Ground hemisphere blends smoothly into carbon obsidian
    col = mix(vec3(0.02, 0.023, 0.03), col, smoothstep(-0.08, 0.02, elev));
    gl_FragColor = vec4(col, 1.0);
  }
`

function ProceduralHdriSky({ reducedMotion }) {
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: HDRI_SKY_VERTEX,
        fragmentShader: HDRI_SKY_FRAGMENT,
        uniforms: { uTime: { value: 1.0 } },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  )

  useEffect(() => () => skyMat.dispose(), [skyMat])

  useFrame((_, delta) => {
    if (!reducedMotion) {
      skyMat.uniforms.uTime.value += Math.min(delta, 0.05)
    }
  })

  return (
    <mesh position={[0, 0, -50]} material={skyMat} renderOrder={-1}>
      <sphereGeometry args={[165, 32, 20]} />
    </mesh>
  )
}

/* ========================================================================== */
/* VOLUMETRIC LIGHT SHAFTS (FRESNEL-SOFTENED ADDITIVE GOD-RAYS + FBM DUST)    */
/* ========================================================================== */
const VOLUMETRIC_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`

const VOLUMETRIC_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;

  void main() {
    // Soft Fresnel edge attenuation eliminates any sharp geometric cone silhouettes!
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float softEdge = pow(ndv, 2.2);
    // Smooth exponential falloff from fixture top (vUv.y = 1) down to floor (vUv.y = 0)
    float vertical = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
    // Subtle drifting atmospheric dust curtains inside the volumetric beam
    float dust = 0.82 + 0.18 * sin(vUv.x * 18.0 + uTime * 0.45) * cos(vUv.y * 9.0 - uTime * 0.3);

    float alpha = softEdge * vertical * dust * uIntensity;
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`

function VolumetricLightBeams({ pipelineCurve, reducedMotion, isMobile }) {
  const { tunnelBeams, vaultBeams, coneGeo, wideConeGeo, tunnelMat, vaultMat } = useMemo(() => {
    const coneGeo = new THREE.CylinderGeometry(0.45, 2.8, 7.2, 24, 1, true)
    const wideConeGeo = new THREE.CylinderGeometry(1.4, 5.4, 12.2, 28, 1, true)

    const tunnelMat = new THREE.ShaderMaterial({
      vertexShader: VOLUMETRIC_VERTEX,
      fragmentShader: VOLUMETRIC_FRAGMENT,
      uniforms: {
        uColor: { value: new THREE.Color('#c2d0e2') },
        uIntensity: { value: 0.085 },
        uTime: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })

    const vaultMat = new THREE.ShaderMaterial({
      vertexShader: VOLUMETRIC_VERTEX,
      fragmentShader: VOLUMETRIC_FRAGMENT,
      uniforms: {
        uColor: { value: new THREE.Color('#9abae0') },
        uIntensity: { value: 0.09 },
        uTime: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })

    const pos = new THREE.Vector3()
    const tan = new THREE.Vector3()
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()

    // Select 5 key overhead tunnel fixtures for subtle volumetric light shafts
    const tunnelTs = [0.06, 0.28, 0.52, 0.74, 0.92]
    const tunnelBeams = tunnelTs.map((t) => {
      getLevelFrame(pipelineCurve, t, pos, tan, right, up)
      return [pos.x, pos.y + 1.45, pos.z]
    })

    // 3 cathedral-like volumetric light shafts descending onto the Data Center 7-GPU cluster
    const vaultBeams = [
      [0.0, 4.1, -114.2],
      [-4.2, 4.1, -119.5],
      [4.2, 4.1, -119.5],
    ]

    return { tunnelBeams, vaultBeams, coneGeo, wideConeGeo, tunnelMat, vaultMat }
  }, [pipelineCurve])

  useEffect(() => {
    return () => {
      coneGeo.dispose()
      wideConeGeo.dispose()
      tunnelMat.dispose()
      vaultMat.dispose()
    }
  }, [coneGeo, wideConeGeo, tunnelMat, vaultMat])

  useFrame((_, delta) => {
    if (!reducedMotion) {
      const dt = Math.min(delta, 0.05)
      tunnelMat.uniforms.uTime.value += dt
      vaultMat.uniforms.uTime.value += dt
    }
  })

  if (isMobile) return null

  return (
    <group>
      {tunnelBeams.map((p, i) => (
        <mesh key={`tb-${i}`} position={p} geometry={coneGeo} material={tunnelMat} />
      ))}
      {vaultBeams.map((p, i) => (
        <mesh key={`vb-${i}`} position={p} geometry={wideConeGeo} material={vaultMat} />
      ))}
    </group>
  )
}

/* ========================================================================== */
/* PHYSICAL PARTICLES: HANGAR DUST + JET SPRAY MIST + DATA CENTER MOTES       */
/* ========================================================================== */
function AtmosphericParticles({ jetWorldPosRef, smoothProgressRef, reducedMotion, isMobile }) {
  const dustRef = useRef(null)
  const sprayRef = useRef(null)
  const elapsedRef = useRef(1.4)

  const dustCount = isMobile ? 45 : 110
  const sprayCount = isMobile ? 28 : 68

  const dustData = useMemo(() => {
    const arr = []
    for (let i = 0; i < dustCount; i++) {
      const inVault = i >= dustCount * 0.45
      arr.push({
        x: inVault
          ? (((i * 73) % 100) / 100 - 0.5) * 20
          : -4 + (((i * 61) % 100) / 100) * 28,
        y: inVault
          ? -1.4 + (((i * 47) % 100) / 100) * 8.5
          : -1.6 + (((i * 37) % 100) / 100) * 6.5,
        z: inVault
          ? -106 - (((i * 89) % 100) / 100) * 24
          : 4 - (((i * 83) % 100) / 100) * 42,
        phase: (i * 0.37) % (Math.PI * 2),
        speed: 0.22 + ((i * 19) % 100) / 280,
        size: 0.022 + ((i * 29) % 100) / 3400,
      })
    }
    return arr
  }, [dustCount])

  const sprayData = useMemo(() => {
    return Array.from({ length: sprayCount }, (_, i) => ({
      offsetX: (((i * 53) % 100) / 100 - 0.5) * 3.8,
      offsetY: -0.35 - (((i * 41) % 100) / 100) * 1.15,
      phase: (i * 0.147) % 1,
      speed: 0.85 + ((i * 23) % 100) / 120,
    }))
  }, [sprayCount])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!reducedMotion) {
      elapsedRef.current += dt
    }
    const t = elapsedRef.current

    if (dustRef.current) {
      for (let i = 0; i < dustCount; i++) {
        const d = dustData[i]
        dummy.position.set(
          d.x + Math.sin(t * d.speed + d.phase) * 0.35,
          d.y + Math.cos(t * d.speed * 0.8 + d.phase) * 0.25,
          d.z
        )
        dummy.scale.setScalar(d.size)
        dummy.updateMatrix()
        dustRef.current.setMatrixAt(i, dummy.matrix)
      }
      dustRef.current.instanceMatrix.needsUpdate = true
    }

    // Subtle aerodynamic water-mist spray kicked up behind the jet while skimming through the pipeline!
    if (sprayRef.current) {
      const p = smoothProgressRef.current
      const inTunnel = p > 0.2 && p < 0.54
      sprayRef.current.visible = inTunnel
      if (inTunnel) {
        const jp = jetWorldPosRef.current
        for (let i = 0; i < sprayCount; i++) {
          const s = sprayData[i]
          const life = (s.phase + t * s.speed) % 1
          dummy.position.set(
            jp.x + s.offsetX * (0.45 + life * 1.4),
            jp.y + s.offsetY + Math.sin(life * Math.PI) * 0.45,
            jp.z + 2.2 + life * 7.5
          )
          const sc = Math.sin(life * Math.PI) * 0.045
          dummy.scale.set(sc, sc, sc * 3.8)
          dummy.updateMatrix()
          sprayRef.current.setMatrixAt(i, dummy.matrix)
        }
        sprayRef.current.instanceMatrix.needsUpdate = true
      }
    }
  })

  return (
    <group>
      {/* Ambient Hangar & Data Center Atmospheric Dust Motes */}
      <instancedMesh ref={dustRef} args={[null, null, dustCount]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial
          color="#b8cadf"
          transparent
          opacity={0.32}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Aerodynamic Pipeline Water-Spray Mist Wake */}
      <instancedMesh ref={sprayRef} args={[null, null, sprayCount]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial
          color="#d0dce8"
          transparent
          opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  )
}

/* ========================================================================== */
/* ACT I & II: PLANAR-REFLECTIVE RUNWAY + SOFT-SHADOWED STEALTH JET           */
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
  smoothProgressRef,
  reducedMotion,
  isMobile,
}) {
  const jetGroupRef = useRef(null)
  const vaporLeftRef = useRef(null)
  const vaporRightRef = useRef(null)
  const afterburnerLightRef = useRef(null)
  const sparksRef = useRef(null)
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

    const outerPetalGeo = createChamferedBoxGeo(0.175, 0.04, 0.8, 0.01)
    const innerPetalGeo = createChamferedBoxGeo(0.14, 0.024, 0.62, 0.006)
    const runwayPlaneGeo = ensureUv2(new THREE.PlaneGeometry(17.5, 48))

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
      runwayPlaneGeo,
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

  const sparkCount = isMobile ? 16 : 36
  const sparkMeta = useMemo(
    () =>
      Array.from({ length: sparkCount }, (_, i) => ({
        angle: (i / sparkCount) * Math.PI * 2 + (i % 5) * 0.4,
        radius: 0.06 + ((i * 37) % 100) / 420,
        phase: (i * 0.173) % 1,
        speed: 1.15 + ((i * 29) % 100) / 100,
      })),
    [sparkCount]
  )
  const sparkDummy = useMemo(() => new THREE.Object3D(), [])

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
    // Lock jet strictly to the same damped scalar spline progress as the camera -> zero jitter!
    const p = smoothProgressRef.current
    const splineU = mapScrollToSplineU(p)
    const flightU = THREE.MathUtils.clamp(splineU / 0.86, 0, 1)

    if (!reducedMotion && flightU < 0.995) {
      elapsedRef.current += dt
      shockMaterial.uniforms.uTime.value = elapsedRef.current
    }

    const throttle = 0.82 + THREE.MathUtils.smoothstep(p, 0.04, 0.24) * 0.36
    shockMaterial.uniforms.uThrottle.value = throttle

    if (afterburnerLightRef.current) {
      afterburnerLightRef.current.intensity = flightU < 0.995 ? 6.2 * throttle : 0
    }

    if (jetGroupRef.current) {
      const visible = flightU < 0.995
      jetGroupRef.current.visible = visible
      if (visible) {
        jetCurve.getPointAt(flightU, tmpPos)
        jetCurve.getPointAt(Math.min(1, flightU + 0.012), tmpAhead)

        if (!reducedMotion) {
          tmpPos.y += Math.sin(elapsedRef.current * 2.1) * 0.014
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
      }
    }

    // Subtle supersonic afterburner embers
    if (sparksRef.current && jetGroupRef.current?.visible) {
      const t = elapsedRef.current
      for (let i = 0; i < sparkCount; i++) {
        const s = sparkMeta[i]
        const cyc = (s.phase + t * s.speed) % 1
        const r = s.radius * (1 - cyc * 0.55)
        sparkDummy.position.set(Math.cos(s.angle) * r, Math.sin(s.angle) * r, 2.75 + cyc * 3.8)
        const sc = (1 - cyc) * 0.013
        sparkDummy.scale.set(sc, sc, sc * 8.5)
        sparkDummy.updateMatrix()
        sparksRef.current.setMatrixAt(i, sparkDummy.matrix)
      }
      sparksRef.current.instanceMatrix.needsUpdate = true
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
      {/* Expansive Seamless Dark Airfield Terrain Ground */}
      <mesh
        position={[10, -2.26, -24]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.terrainGround}
        receiveShadow
      >
        <planeGeometry args={[260, 220]} />
      </mesh>

      {/* Damp Weathered Asphalt Runway with Wet Puddle Specular Reflections & Soft Shadows */}
      <group position={[8.6, -2.23, -13.2]} rotation={[0, runwayAngle, 0]}>
        <mesh
          geometry={geometries.runwayPlaneGeo}
          material={materials.runwaySurface}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        />

        <instancedMesh ref={edgeLightRef} args={[null, null, edgeLightCount]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color={[1.08, 0.92, 0.72]} toneMapped={false} />
        </instancedMesh>
      </group>

      {/* ================================================================= */}
      {/* PHOTOREALISTIC LOFTED STEALTH AIRCRAFT (CASTS SOFT SHADOWS)       */}
      {/* ================================================================= */}
      <group ref={jetGroupRef} position={[1.1, -0.85, 0.6]}>
        <mesh geometry={geometries.airframe} material={materials.stealthAirframe} castShadow receiveShadow />

        <mesh position={[0.78, -0.09, -1.6]} rotation={[0, -0.18, 0]} material={materials.darkAnodized} castShadow>
          <boxGeometry args={[0.38, 0.2, 0.9]} />
        </mesh>
        <mesh position={[-0.78, -0.09, -1.6]} rotation={[0, 0.18, 0]} material={materials.darkAnodized} castShadow>
          <boxGeometry args={[0.38, 0.2, 0.9]} />
        </mesh>

        <mesh
          position={[0, 0.36, -2.15]}
          scale={[0.34, 0.22, 1.48]}
          material={materials.canopyGlass}
          castShadow
        >
          <sphereGeometry args={[1, 48, 32]} />
        </mesh>

        <mesh geometry={geometries.rightWing} material={materials.stealthAirframe} castShadow receiveShadow />
        <mesh geometry={geometries.leftWing} material={materials.stealthAirframe} castShadow receiveShadow />
        <mesh geometry={geometries.rightTail} material={materials.stealthAirframe} castShadow receiveShadow />
        <mesh geometry={geometries.leftTail} material={materials.stealthAirframe} castShadow receiveShadow />
        <mesh geometry={geometries.rightFin} material={materials.stealthAirframe} castShadow receiveShadow />
        <mesh geometry={geometries.leftFin} material={materials.stealthAirframe} castShadow receiveShadow />

        {/* Deep Hollow Titanium CD Afterburner Nozzle */}
        <group position={[0, 0, 2.38]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.titanium} castShadow>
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
            <meshBasicMaterial color={[1.48, 0.64, 0.14]} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -0.38]}>
            <torusGeometry args={[0.2, 0.018, 12, 32]} />
            <meshBasicMaterial color={[1.68, 0.88, 0.28]} toneMapped={false} />
          </mesh>

          {petals.map((petal, idx) => (
            <group key={idx} rotation={[0, 0, petal.angle]}>
              <mesh
                geometry={geometries.outerPetalGeo}
                position={[0, 0.56, 0.44]}
                rotation={[-0.14, 0, 0]}
                material={materials.heatBluedTitanium}
                castShadow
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

        {/* Fine Mach Afterburner Embers */}
        <instancedMesh ref={sparksRef} args={[null, null, sparkCount]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color={[1.6, 0.88, 0.28]}
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </instancedMesh>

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
/* ACT II: ENCLOSED STEEL PIPELINE + WATERTIGHT WATER WITH SUBSURFACE SCATTER */
/* ========================================================================== */
const REAL_WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWaveElev;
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
    float elev = (w1 + w2 + w3) * dampEdge;
    vWaveElev = elev;
    pos += normal * elev;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const REAL_WATER_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vWaveElev;
  uniform float uTime;
  uniform vec3 uJetPos;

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

    vec3 deepWater = vec3(0.011, 0.017, 0.025);
    vec3 steelSkyReflect = vec3(0.11, 0.148, 0.205);

    vec3 L_overhead = normalize(vec3(0.0, 1.0, -0.35));
    vec3 H_overhead = normalize(L_overhead + V);
    float specOverhead = pow(max(0.0, dot(N, H_overhead)), 108.0);
    float ceilingPool = 0.45 + 0.55 * pow(max(0.0, sin(vUv.y * 38.0)), 4.0);

    // Physical Subsurface Scattering (SSS) through elevated translucent wave crests!
    float crestThinness = clamp(vWaveElev * 7.5 + h0 * 0.42 + 0.35, 0.0, 1.0);
    float backScatter = pow(max(0.0, dot(V, normalize(-L_overhead + N * 0.45))), 2.6);
    vec3 cryoSss = vec3(0.14, 0.32, 0.48) * pow(crestThinness, 2.2) * (0.28 + backScatter * 0.85) * ceilingPool;

    // Dynamic jet afterburner reflection + warm thermal subsurface scatter through water crests!
    vec3 toJet = uJetPos - vWorldPos;
    float jetDist = length(toJet);
    vec3 L_jet = toJet / max(jetDist, 0.001);
    vec3 H_jet = normalize(L_jet + V);
    float jetAtten = 1.0 / (1.0 + jetDist * jetDist * 0.024);
    float specJet = pow(max(0.0, dot(N, H_jet)), 48.0) * jetAtten;
    float diffJet = max(0.0, dot(N, L_jet)) * jetAtten * 0.22;
    vec3 warmSss = vec3(0.85, 0.34, 0.09) * pow(crestThinness, 2.0) * jetAtten * 0.55;

    float vaultZone = smoothstep(0.78, 0.96, vUv.y);
    vec3 cryoReflect = vec3(0.32, 0.5, 0.74) * vaultZone * (0.3 + specOverhead * 0.85);

    vec3 col = mix(deepWater, steelSkyReflect, fresnel * 0.78);
    col += cryoSss + warmSss;
    col += vec3(0.68, 0.77, 0.88) * specOverhead * (0.62 + 0.58 * ceilingPool);
    col += cryoReflect;
    col += vec3(1.15, 0.56, 0.16) * (specJet * 1.3 + diffJet);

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
  smoothProgressRef,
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
    return ensureUv2(g)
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
    const intakeBell = ensureUv2(new THREE.LatheGeometry(bellPts, 64))
    intakeBell.rotateX(-Math.PI / 2)

    const segs = isMobile ? 48 : 76
    const fullSteelHull = buildCurvedTunnelShell(pipelineCurve, segs, isMobile ? 32 : 44, 5.35)

    const waterRibbon = buildWatertightChannelSurface(
      pipelineCurve,
      isMobile ? 64 : 120,
      isMobile ? 24 : 44,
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
      return ensureUv2(new THREE.TubeGeometry(c, isMobile ? 40 : 76, 0.16, 10, false))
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
    if (smoothProgressRef.current > 0.72) return
    const dt = Math.min(delta, 0.05)
    if (!reducedMotion) {
      elapsedRef.current += dt
      waterMat.uniforms.uTime.value = elapsedRef.current
    }
    waterMat.uniforms.uJetPos.value.copy(jetWorldPosRef.current)
  })

  return (
    <group>
      <group position={intakeTransform.pos} quaternion={intakeTransform.quat}>
        <mesh geometry={portalWallGeo} material={materials.portalConcrete} receiveShadow castShadow />
        <mesh geometry={curvedGeos.intakeBell} material={materials.brushedSteel} castShadow receiveShadow />

        <mesh position={[0, -2.52, 0.35]} material={materials.darkAnodized} receiveShadow>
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
          <torusGeometry args={[5.44, 0.032, 12, 64]} />
          <meshBasicMaterial color={[0.78, 0.88, 1.05]} toneMapped={false} />
        </mesh>
      </group>

      <mesh geometry={curvedGeos.fullSteelHull} material={materials.pipelineWall} receiveShadow />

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

      <pointLight position={[21.0, 3.6, -50]} color="#CFD9E6" intensity={18} distance={38} decay={2} />
      <pointLight position={[8.0, 3.6, -84]} color="#CFD9E6" intensity={18} distance={38} decay={2} />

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
    vec3 activeOptical = vec3(0.68, 0.86, 1.22);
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
      <mesh geometry={gpuGeos.base} position={[0, 0, 0]} material={materials.darkAnodized} castShadow receiveShadow />
      <mesh geometry={gpuGeos.rail} position={[-1.08, 0.18, 0]} material={materials.brushedSteel} />
      <mesh geometry={gpuGeos.rail} position={[1.08, 0.18, 0]} material={materials.brushedSteel} />
      <mesh geometry={gpuGeos.rearBar} position={[0, 0.18, -1.28]} material={materials.gunmetal} />

      {finPositions.map((fx, i) => (
        <mesh key={i} geometry={gpuGeos.fin} position={[fx, 0.24, -0.78]} material={materials.gunmetal} />
      ))}

      <mesh geometry={gpuGeos.interposer} position={[0, 0.14, 0.35]} material={materials.darkAnodized} />
      <mesh geometry={gpuGeos.die} position={[0, 0.19, 0.35]} material={materials.siliconDie} />
      <mesh position={[0, 0.185, -0.1]} material={materials.titanium}>
        <boxGeometry args={[0.84, 0.035, 0.05]} />
      </mesh>
      <mesh position={[0, 0.185, 0.8]} material={materials.titanium}>
        <boxGeometry args={[0.84, 0.035, 0.05]} />
      </mesh>

      {[
        [-0.54, 0.185, 0.12],
        [-0.54, 0.185, 0.58],
        [0.54, 0.185, 0.12],
        [0.54, 0.185, 0.58],
      ].map(([hx, hy, hz], i) => (
        <mesh key={i} geometry={gpuGeos.hbm} position={[hx, hy, hz]} material={materials.titanium} />
      ))}

      {/* Translucent Subsurface-Scattering Cryo Quick-Disconnect Fittings */}
      <mesh position={[-0.65, 0.25, -1.36]} rotation={[Math.PI / 2, 0, 0]} material={materials.cryoSubsurface}>
        <cylinderGeometry args={[0.085, 0.085, 0.28, 20]} />
      </mesh>
      <mesh position={[0.65, 0.25, -1.36]} rotation={[Math.PI / 2, 0, 0]} material={materials.cryoSubsurface}>
        <cylinderGeometry args={[0.085, 0.085, 0.28, 20]} />
      </mesh>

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
  smoothProgressRef,
  reducedMotion,
  isMobile,
  onHoverNode,
  onSelectNode,
}) {
  const activeFocusLightRef = useRef(null)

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
      material.customProgramCacheKey = () => 'exascale-optical-fiber-v1'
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
      return new THREE.TubeGeometry(curve, 22, 0.058, 10, false)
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
    if (smoothProgressRef.current < 0.42) return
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
      {/* Hyperscale Data Center Vault Floor (receives soft shadows from GPU blades) */}
      <mesh
        position={[0, -2.05, -118]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.hallFloor}
        receiveShadow
      >
        <planeGeometry args={[76, 68]} />
      </mesh>

      {[
        { z: -102.5, r: 8.6, y: 1.8 },
        { z: -106.5, r: 10.2, y: 2.3 },
        { z: -111.5, r: 11.8, y: 2.8 },
      ].map((arch, i) => (
        <mesh key={i} position={[0, arch.y, arch.z]} material={materials.brushedSteel}>
          <torusGeometry args={[arch.r, 0.24, 20, 72, Math.PI]} />
        </mesh>
      ))}

      {[-106, -116, -126].map((pz) => (
        <group key={pz}>
          <mesh position={[-11.8, 4.0, pz]} material={materials.darkAnodized} castShadow receiveShadow>
            <boxGeometry args={[0.75, 12.2, 0.9]} />
          </mesh>
          <mesh position={[11.8, 4.0, pz]} material={materials.darkAnodized} castShadow receiveShadow>
            <boxGeometry args={[0.75, 12.2, 0.9]} />
          </mesh>
          <mesh position={[0, 10.2, pz]} material={materials.gunmetal}>
            <boxGeometry args={[24.4, 0.5, 0.65]} />
          </mesh>
        </group>
      ))}

      <mesh geometry={gpuGeos.curb} position={[-1.35, -1.82, -106.0]} material={materials.brushedSteel} castShadow receiveShadow />
      <mesh geometry={gpuGeos.curb} position={[1.35, -1.82, -106.0]} material={materials.brushedSteel} castShadow receiveShadow />
      <mesh position={[0, -2.14, -106.0]} material={materials.darkAnodized}>
        <boxGeometry args={[3.0, 0.12, 12.4]} />
      </mesh>

      {/* Central Stainless Manifold Hub with Translucent Subsurface-Scattering Sight Collar */}
      <mesh position={[0, -1.65, -111.6]} material={materials.brushedSteel} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.25, 0.55, 44]} />
      </mesh>
      <mesh position={[0, -1.42, -111.6]} material={materials.cryoSubsurface}>
        <cylinderGeometry args={[1.08, 1.08, 0.16, 44]} />
      </mesh>
      <mesh position={[0, -1.33, -111.6]} rotation={[Math.PI / 2, 0, 0]}>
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
        intensity={8.5}
        distance={10}
        decay={2}
      />

      <pointLight position={[1.5, 8.2, -115]} color="#D2DFF0" intensity={18} distance={42} decay={2} />
    </group>
  )
}

/* ========================================================================== */
/* CONTINUOUS C² ARC-LENGTH CAMERA SPLINE + VELOCITY FEED FOR MOTION BLUR     */
/* ========================================================================== */
function CameraChoreographyRig({
  pipelineCurve,
  storyRef,
  smoothProgressRef,
  scrollVelocityRef,
  reducedMotion,
  isMobile,
}) {
  const { camera } = useThree()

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
        new THREE.Vector3(-4.4, 1.25, 5.5),
        new THREE.Vector3(6.2, 1.25, -7.8),
        new THREE.Vector3(16.2, 0.65, -26.5),
        new THREE.Vector3(pA.x + rA.x * 0.48, pA.y + 0.45, pA.z + rA.z * 0.48),
        new THREE.Vector3(pB.x + rB.x * 0.5, pB.y + 0.4, pB.z + rB.z * 0.5),
        new THREE.Vector3(pC.x + rC.x * 0.32, pC.y + 0.45, pC.z + rC.z * 0.32),
        new THREE.Vector3(0.0, 2.65, -105.0),
        new THREE.Vector3(0.0, 3.85, -106.8),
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

  const splinePos = useRef(new THREE.Vector3(-4.4, 1.25, 5.5))
  const splineLook = useRef(new THREE.Vector3(1.5, -0.45, -0.4))
  const focusOffsetPos = useRef(new THREE.Vector3(0, 0, 0))
  const focusOffsetLook = useRef(new THREE.Vector3(0, 0, 0))
  const prevCamPos = useRef(new THREE.Vector3(-4.4, 1.25, 5.5))

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const targetP = THREE.MathUtils.clamp(storyRef.current.progress, 0, 1)

    // Damp scalar progress ON the C² spline rail itself -> ZERO chord-cutting, ZERO lateral wobble!
    if (reducedMotion) {
      smoothProgressRef.current = targetP
    } else {
      smoothProgressRef.current = THREE.MathUtils.damp(
        smoothProgressRef.current,
        targetP,
        11,
        dt
      )
    }

    const p = smoothProgressRef.current
    const splineU = mapScrollToSplineU(p)

    posCurve.getPointAt(splineU, splinePos.current)
    lookCurve.getPointAt(splineU, splineLook.current)

    // Smoothly damp ONLY the interactive GPU node focus offset in Act III
    const inResearch =
      THREE.MathUtils.smoothstep(p, 0.56, 0.63) *
      (1 - THREE.MathUtils.smoothstep(p, 0.78, 0.86))

    let fx = 0
    let fy = 0
    let fz = 0
    let lx = 0
    let ly = 0
    let lz = 0

    if (inResearch > 0.005) {
      const idx =
        storyRef.current.hoveredPubIndex !== null
          ? storyRef.current.hoveredPubIndex
          : storyRef.current.activePubIndex
      const node = GPU_NODES[idx] || GPU_NODES[0]

      fx = node.pos[0] * 0.44 * inResearch
      fy = (isMobile ? 1.4 : 0.2) * inResearch
      fz = (node.pos[2] + 118.5) * 0.2 * inResearch

      lx = (node.pos[0] * 0.8 - splineLook.current.x) * inResearch
      ly = (node.pos[1] + 0.15 - splineLook.current.y) * inResearch
      lz = (node.pos[2] - splineLook.current.z) * inResearch
    }

    if (reducedMotion) {
      focusOffsetPos.current.set(fx, fy, fz)
      focusOffsetLook.current.set(lx, ly, lz)
      scrollVelocityRef.current = 0
    } else {
      const fDamp = 7.5
      focusOffsetPos.current.x = THREE.MathUtils.damp(focusOffsetPos.current.x, fx, fDamp, dt)
      focusOffsetPos.current.y = THREE.MathUtils.damp(focusOffsetPos.current.y, fy, fDamp, dt)
      focusOffsetPos.current.z = THREE.MathUtils.damp(focusOffsetPos.current.z, fz, fDamp, dt)

      focusOffsetLook.current.x = THREE.MathUtils.damp(focusOffsetLook.current.x, lx, fDamp, dt)
      focusOffsetLook.current.y = THREE.MathUtils.damp(focusOffsetLook.current.y, ly, fDamp, dt)
      focusOffsetLook.current.z = THREE.MathUtils.damp(focusOffsetLook.current.z, lz, fDamp, dt)
    }

    camera.position.copy(splinePos.current).add(focusOffsetPos.current)
    splineLook.current.add(focusOffsetLook.current)
    camera.lookAt(splineLook.current)

    if (!reducedMotion) {
      const speed = camera.position.distanceTo(prevCamPos.current) / Math.max(dt, 0.008)
      const blurStrength = Math.min(0.015, Math.max(0, (speed - 4.5) * 0.00048))
      scrollVelocityRef.current = THREE.MathUtils.damp(
        scrollVelocityRef.current,
        blurStrength,
        10,
        dt
      )
      prevCamPos.current.copy(camera.position)
    }
  })

  return null
}

function ShaderPrewarmer({ isMobile }) {
  const { gl, scene, camera } = useThree()
  const compiledRef = useRef(false)

  useFrame(() => {
    // Wait until <Environment frames={1}> has populated scene.environment PMREM
    // so gl.compile compiles the FINAL USE_ENVMAP shader permutations for all 5 acts!
    if (compiledRef.current || !scene.environment) return
    compiledRef.current = true

    const hiddenMeshes = []
    scene.traverse((obj) => {
      if (obj.isMesh && !obj.visible) {
        obj.visible = true
        hiddenMeshes.push(obj)
      }
    })
    // Match EffectComposer's linear (NoToneMapping) target on desktop so compiled programs are 100% cache-hit!
    const prevToneMapping = gl.toneMapping
    if (!isMobile) {
      gl.toneMapping = THREE.NoToneMapping
    }
    gl.compile(scene, camera)
    gl.toneMapping = prevToneMapping

    for (let i = 0; i < hiddenMeshes.length; i++) {
      hiddenMeshes[i].visible = false
    }
  })

  return null
}

function UnifiedKeyShadowLight({ smoothProgressRef, isMobile }) {
  const keyLightRef = useRef(null)
  const targetObj = useMemo(() => {
    const obj = new THREE.Object3D()
    obj.position.set(8, -1, -12)
    return obj
  }, [])

  // Single constant shadow-casting directional light: NEVER toggles castShadow (zero GLSL shader recompiles!)
  // Smoothly relocates its shadow frustum from the Runway to the GPU Vault as you travel through the pipeline.
  useFrame(() => {
    if (!keyLightRef.current) return
    const blend = THREE.MathUtils.smoothstep(smoothProgressRef.current, 0.36, 0.52)
    keyLightRef.current.position.set(
      THREE.MathUtils.lerp(14, 4, blend),
      THREE.MathUtils.lerp(20, 14, blend),
      THREE.MathUtils.lerp(12, -108, blend)
    )
    targetObj.position.set(
      THREE.MathUtils.lerp(8, 0, blend),
      THREE.MathUtils.lerp(-1, -1.6, blend),
      THREE.MathUtils.lerp(-12, -118, blend)
    )
    targetObj.updateMatrixWorld()
    keyLightRef.current.intensity = THREE.MathUtils.lerp(2.35, 1.45, blend)
  })

  return (
    <>
      <primitive object={targetObj} />
      <directionalLight
        ref={keyLightRef}
        position={[14, 20, 12]}
        target={targetObj}
        intensity={2.35}
        color="#f2f4f8"
        castShadow={!isMobile}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={20}
        shadow-camera-bottom={-22}
        shadow-camera-near={2}
        shadow-camera-far={72}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-radius={4}
      />
      <directionalLight
        position={[-12, 8, -16]}
        intensity={1.2}
        color="#92b4db"
      />
    </>
  )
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
  const smoothProgressRef = useRef(0)
  const scrollVelocityRef = useRef(0)

  useEffect(() => {
    return () => materials.dispose()
  }, [materials])

  return (
    <>
      <color attach="background" args={['#06070A']} />
      <fog attach="fog" args={['#06070A', 28, 108]} />

      {/* Camera rig mounts FIRST so smoothProgressRef updates before Jet, Tunnel & Vault read it -> ZERO 1-frame lag! */}
      <CameraChoreographyRig
        pipelineCurve={pipelineCurve}
        storyRef={storyRef}
        smoothProgressRef={smoothProgressRef}
        scrollVelocityRef={scrollVelocityRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      {/* Procedural Twilight HDRI Atmospheric Sky Dome */}
      <ProceduralHdriSky reducedMotion={reducedMotion} />

      {/* Multi-Temperature HDRI Studio Environment Reflections (Warm Key / Cool Rim / Dusk Horizon) */}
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
          intensity={1.85}
          color="#92b6e0"
          position={[16, 5, -8]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[20, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#e5d4c0"
          position={[-14, 4, 4]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[16, 6, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.25}
          color="#b8c9de"
          position={[10, 2, -26]}
          rotation={[0, 0, 0]}
          scale={20}
        />
        <Lightformer
          form="ring"
          intensity={1.0}
          color="#cad3df"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={18}
        />
      </Environment>

      {/* Single Constant Soft Shadow Key Light (ZERO mid-scroll shader recompilation) */}
      <ambientLight intensity={0.2} color="#cfd5df" />
      <UnifiedKeyShadowLight
        smoothProgressRef={smoothProgressRef}
        isMobile={isMobile}
      />
      <ShaderPrewarmer isMobile={isMobile} />

      <SupersonicJetFlight
        materials={materials}
        jetCurve={jetCurve}
        jetWorldPosRef={jetWorldPosRef}
        smoothProgressRef={smoothProgressRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      <PipelineTunnelActII
        materials={materials}
        pipelineCurve={pipelineCurve}
        jetWorldPosRef={jetWorldPosRef}
        smoothProgressRef={smoothProgressRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      <GpuFabricActIII
        materials={materials}
        storyRef={storyRef}
        smoothProgressRef={smoothProgressRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
        onHoverNode={onHoverNode}
        onSelectNode={onSelectNode}
      />

      <VolumetricLightBeams
        pipelineCurve={pipelineCurve}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      <AtmosphericParticles
        jetWorldPosRef={jetWorldPosRef}
        smoothProgressRef={smoothProgressRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      {/* Lean 60fps Fused Cinema Stack: Halation Bloom + Shutter Motion Blur + Vignette + AgX */}
      {!isMobile && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={0.4}
            luminanceThreshold={1.08}
            luminanceSmoothing={0.28}
            mipmapBlur
          />
          <ScrollMotionBlur
            velocityRef={scrollVelocityRef}
            reducedMotion={reducedMotion}
          />
          <Vignette eskil={false} offset={0.24} darkness={0.5} />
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
          className="fixed inset-0 z-0 bg-[radial-gradient(circle_at_72%_38%,rgba(122,162,212,0.12),#06070A_68%)]"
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
      className="fixed inset-0 z-0 bg-[#06070A]"
    >
      <WebGLErrorBoundary>
        <Canvas
          shadows="percentage"
          dpr={isMobile ? [1, 1.25] : [1, 1.5]}
          camera={{ position: [-4.4, 1.25, 5.5], fov: isMobile ? 54 : 44, near: 0.1, far: 240 }}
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
