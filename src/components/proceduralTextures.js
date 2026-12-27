import * as THREE from 'three'

/* ========================================================================== */
/* DETERMINISTIC PROCEDURAL 2D GRADIENT NOISE & MULTI-OCTAVE FBM              */
/* ========================================================================== */
function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

/**
 * Tileable 2D value/gradient noise on [0..period) for seamless RepeatWrapping textures.
 */
export function tileableNoise2D(x, y, period, seed) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi

  const x0 = ((xi % period) + period) % period
  const y0 = ((yi % period) + period) % period
  const x1 = (x0 + 1) % period
  const y1 = (y0 + 1) % period

  const u = fade(xf)
  const v = fade(yf)

  const a = hash2(x0, y0, seed)
  const b = hash2(x1, y0, seed)
  const c = hash2(x0, y1, seed)
  const d = hash2(x1, y1, seed)

  return lerp(lerp(a, b, u), lerp(c, d, u), v)
}

export function tileableFbm2D(u, v, baseFreq, octaves, seed) {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let freq = baseFreq
  for (let o = 0; o < octaves; o++) {
    sum += tileableNoise2D(u * freq, v * freq, freq, seed + o * 97) * amp
    norm += amp
    amp *= 0.5
    freq *= 2
  }
  return sum / norm
}

/* ========================================================================== */
/* SOBEL HEIGHTFIELD -> TRUE TANGENT-SPACE RGB NORMAL MAP + BAKED AO MAP      */
/* ========================================================================== */
function buildNormalAndAoFromHeight(heightField, size, normalStrength, aoStrength) {
  const normalData = new Uint8Array(size * size * 4)
  const aoData = new Uint8Array(size * size * 4)

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size
    const wy = ((y % size) + size) % size
    return heightField[wy * size + wx]
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1)
      const t = sample(x, y - 1)
      const tr = sample(x + 1, y - 1)
      const l = sample(x - 1, y)
      const c = sample(x, y)
      const r = sample(x + 1, y)
      const bl = sample(x - 1, y + 1)
      const b = sample(x, y + 1)
      const br = sample(x + 1, y + 1)

      // 3x3 Sobel gradient for crisp tangent-space normal
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength
      const dz = 1.0
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz)

      const nx = (-dx * invLen) * 0.5 + 0.5
      const ny = (-dy * invLen) * 0.5 + 0.5
      const nz = (dz * invLen) * 0.5 + 0.5

      const idx = (y * size + x) * 4
      normalData[idx] = Math.round(nx * 255)
      normalData[idx + 1] = Math.round(ny * 255)
      normalData[idx + 2] = Math.round(nz * 255)
      normalData[idx + 3] = 255

      // Local cavity Ambient Occlusion (recessed seams, weld grooves, rivets darken naturally)
      const avgNeighbor = (tl + t + tr + l + r + bl + b + br) * 0.125
      const cavity = Math.max(0, avgNeighbor - c)
      const aoVal = Math.max(0.22, Math.min(1.0, 1.0 - cavity * aoStrength))
      const aoByte = Math.round(aoVal * 255)
      aoData[idx] = aoByte
      aoData[idx + 1] = aoByte
      aoData[idx + 2] = aoByte
      aoData[idx + 3] = 255
    }
  }

  const normalMap = new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat)
  normalMap.colorSpace = THREE.NoColorSpace
  normalMap.wrapS = THREE.RepeatWrapping
  normalMap.wrapT = THREE.RepeatWrapping
  normalMap.generateMipmaps = true
  normalMap.minFilter = THREE.LinearMipmapLinearFilter
  normalMap.needsUpdate = true

  const aoMap = new THREE.DataTexture(aoData, size, size, THREE.RGBAFormat)
  aoMap.colorSpace = THREE.NoColorSpace
  aoMap.wrapS = THREE.RepeatWrapping
  aoMap.wrapT = THREE.RepeatWrapping
  aoMap.generateMipmaps = true
  aoMap.minFilter = THREE.LinearMipmapLinearFilter
  aoMap.needsUpdate = true

  return { normalMap, aoMap }
}

function makeCanvasTex(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

/* ========================================================================== */
/* 1. AEROSPACE STEALTH TITANIUM SKIN PBR (FBM + PANELS + NORMAL + ROUGH + AO)*/
/* ========================================================================== */
export function createAerospacePBR() {
  const size = 512
  const height = new Float32Array(size * size)

  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const aCtx = albedoCanvas.getContext('2d')
  const aImg = aCtx.createImageData(size, size)

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')
  const rImg = rCtx.createImageData(size, size)

  const panels = 6
  const cell = size / panels

  for (let y = 0; y < size; y++) {
    const v = y / size
    const py = Math.floor(y / cell)
    const ly = y - py * cell
    for (let x = 0; x < size; x++) {
      const u = x / size
      const px = Math.floor(x / cell)
      const lx = x - px * cell

      const panelSeed = hash2(px, py, 711)
      // Multi-octave FBM micro-grain + directional brushed streak
      const fbm = tileableFbm2D(u, v, 8, 4, 101)
      const brush = tileableNoise2D(u * 64, v * 8, 64, 303) * 0.14

      // Recessed maintenance panel seams
      const seamDist = Math.min(lx, cell - lx, ly, cell - ly)
      const isSeam = seamDist < 1.8

      // Micro flush-rivet dimples near panel perimeter
      const nearEdge = seamDist >= 4.0 && seamDist <= 6.2
      const rivetSpacing = 14
      const rx = (lx % rivetSpacing) - rivetSpacing * 0.5
      const ry = (ly % rivetSpacing) - rivetSpacing * 0.5
      const isRivet = nearEdge && rx * rx + ry * ry < 1.9

      let h = 0.72 + (fbm - 0.5) * 0.08 + brush * 0.06 + (panelSeed - 0.5) * 0.05
      if (isSeam) h -= 0.42
      if (isRivet) h -= 0.22
      height[y * size + x] = h

      // Radar-absorbent charcoal-titanium albedo with subtle panel-to-panel tone shift
      let base = 29 + panelSeed * 15 + (fbm - 0.5) * 10
      if (isSeam) base *= 0.42
      if (isRivet) base *= 0.76
      const idx = (y * size + x) * 4
      aImg.data[idx] = Math.round(base)
      aImg.data[idx + 1] = Math.round(base + 2.5)
      aImg.data[idx + 2] = Math.round(base + 6.0)
      aImg.data[idx + 3] = 255

      // Satin-matte composite roughness map (seams rougher, center panels smoother)
      let rough = 0.42 + (panelSeed - 0.5) * 0.14 + (fbm - 0.5) * 0.12 - brush * 0.08
      if (isSeam) rough = 0.86
      const rByte = Math.round(Math.max(0.18, Math.min(0.95, rough)) * 255)
      rImg.data[idx] = rByte
      rImg.data[idx + 1] = rByte
      rImg.data[idx + 2] = rByte
      rImg.data[idx + 3] = 255
    }
  }

  aCtx.putImageData(aImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)

  const map = makeCanvasTex(albedoCanvas, true)
  const roughnessMap = makeCanvasTex(roughCanvas, false)
  const { normalMap, aoMap } = buildNormalAndAoFromHeight(height, size, 2.2, 3.6)

  return {
    map,
    normalMap,
    roughnessMap,
    aoMap,
    dispose() {
      map.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
      aoMap.dispose()
    },
  }
}

/* ========================================================================== */
/* 2. WEATHERED DAMP ASPHALT RUNWAY PBR (FBM + PUDDLE ROUGHNESS + NORMAL + AO)*/
/* ========================================================================== */
export function createRunwayPBR() {
  const size = 512
  const height = new Float32Array(size * size)

  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const aCtx = albedoCanvas.getContext('2d')
  const aImg = aCtx.createImageData(size, size)

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')
  const rImg = rCtx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      // Multi-octave FBM asphalt aggregate + macro rainwater puddle mask
      const aggregate = tileableFbm2D(u, v, 32, 4, 409)
      const puddleNoise = tileableFbm2D(u, v, 4, 3, 821)
      const wetness = Math.max(0, Math.min(1, (puddleNoise - 0.46) * 3.8))

      // Concrete slab expansion joints
      const jointY = y % 128 < 2
      const jointX = x % 256 < 2
      const isJoint = jointY || jointX

      // Subtle weathered rubber touchdown skid bands flanking runway center
      const distCenter = Math.abs(u - 0.5)
      const tireBand = Math.exp(-Math.pow((distCenter - 0.11) / 0.055, 2)) * (0.4 + 0.6 * tileableFbm2D(u * 2, v, 6, 2, 555))

      // Muted painted shoulder stripes & dashed centerline
      const isShoulder = Math.abs(u - 0.14) < 0.008 || Math.abs(u - 0.86) < 0.008
      const isCenterDash = distCenter < 0.006 && (y % 128) > 22 && (y % 128) < 92

      // Soft lateral shoulder fade into terrain ground #06070A
      const edgeFade = Math.min(1, Math.min(u / 0.11, (1 - u) / 0.11))

      // Heightfield: damp puddles flatten aggregate roughness slightly
      let h = 0.55 + (aggregate - 0.5) * 0.24 * (1 - wetness * 0.72)
      if (isJoint) h -= 0.36
      height[y * size + x] = h

      // Albedo
      let lum = (12 + aggregate * 10) * (1 - wetness * 0.34) * (1 - tireBand * 0.38)
      if (isJoint) lum *= 0.4
      if (isShoulder) lum = lerp(lum, 108, 0.42)
      if (isCenterDash) lum = lerp(lum, 134, 0.52)

      // Blend cleanly to obsidian ground at edges
      const r = lerp(6, lum, edgeFade)
      const g = lerp(7, lum + 1.0, edgeFade)
      const b = lerp(10, lum + 2.5, edgeFade)

      const idx = (y * size + x) * 4
      aImg.data[idx] = Math.round(r)
      aImg.data[idx + 1] = Math.round(g)
      aImg.data[idx + 2] = Math.round(b)
      aImg.data[idx + 3] = 255

      // Roughness: dry asphalt ~0.82, damp rainwater sheen patches ~0.16 for realistic specular & planar reflection variation!
      let rough = lerp(0.82 - aggregate * 0.12, 0.15, wetness)
      if (isJoint) rough = 0.94
      const rByte = Math.round(Math.max(0.1, Math.min(0.96, rough)) * 255)
      rImg.data[idx] = rByte
      rImg.data[idx + 1] = rByte
      rImg.data[idx + 2] = rByte
      rImg.data[idx + 3] = 255
    }
  }

  aCtx.putImageData(aImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)

  const map = makeCanvasTex(albedoCanvas, true)
  map.wrapS = THREE.ClampToEdgeWrapping
  map.repeat.set(1, 3.2)

  const roughnessMap = makeCanvasTex(roughCanvas, false)
  roughnessMap.repeat.set(1, 3.2)

  const { normalMap, aoMap } = buildNormalAndAoFromHeight(height, size, 2.8, 3.2)
  normalMap.repeat.set(1, 3.2)
  aoMap.repeat.set(1, 3.2)

  return {
    map,
    normalMap,
    roughnessMap,
    aoMap,
    dispose() {
      map.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
      aoMap.dispose()
    },
  }
}

/* ========================================================================== */
/* 3. INDUSTRIAL WELDED BRUSHED STEEL PIPELINE PBR (NORMAL + ROUGHNESS + AO)  */
/* ========================================================================== */
export function createIndustrialSteelPBR() {
  const size = 512
  const height = new Float32Array(size * size)

  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = size
  albedoCanvas.height = size
  const aCtx = albedoCanvas.getContext('2d')
  const aImg = aCtx.createImageData(size, size)

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = size
  roughCanvas.height = size
  const rCtx = roughCanvas.getContext('2d')
  const rImg = rCtx.createImageData(size, size)

  const plates = 4
  const cell = size / plates

  for (let y = 0; y < size; y++) {
    const v = y / size
    const py = Math.floor(y / cell)
    const ly = y - py * cell
    for (let x = 0; x < size; x++) {
      const u = x / size
      const px = Math.floor(x / cell)
      const lx = x - px * cell

      const plateSeed = hash2(px, py, 991)
      const fbm = tileableFbm2D(u, v, 8, 4, 613)
      // Anisotropic lathe-brushed stainless steel streaks
      const brushed = tileableNoise2D(u * 48, v * 6, 48, 733)

      const seamDist = Math.min(lx, cell - lx, ly, cell - ly)
      const isWeld = seamDist < 2.4

      let h = 0.65 + (fbm - 0.5) * 0.1 + (brushed - 0.5) * 0.14 + (plateSeed - 0.5) * 0.06
      if (isWeld) h -= 0.46
      height[y * size + x] = h

      let lum = 44 + plateSeed * 18 + (fbm - 0.5) * 14 + (brushed - 0.5) * 8
      if (isWeld) lum *= 0.45
      const idx = (y * size + x) * 4
      aImg.data[idx] = Math.round(lum)
      aImg.data[idx + 1] = Math.round(lum + 2.5)
      aImg.data[idx + 2] = Math.round(lum + 5.5)
      aImg.data[idx + 3] = 255

      let rough = 0.3 + (plateSeed - 0.5) * 0.12 + (fbm - 0.5) * 0.14 - (brushed - 0.5) * 0.08
      if (isWeld) rough = 0.84
      const rByte = Math.round(Math.max(0.14, Math.min(0.92, rough)) * 255)
      rImg.data[idx] = rByte
      rImg.data[idx + 1] = rByte
      rImg.data[idx + 2] = rByte
      rImg.data[idx + 3] = 255
    }
  }

  aCtx.putImageData(aImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)

  const map = makeCanvasTex(albedoCanvas, true)
  const roughnessMap = makeCanvasTex(roughCanvas, false)
  const { normalMap, aoMap } = buildNormalAndAoFromHeight(height, size, 2.6, 3.8)

  return {
    map,
    normalMap,
    roughnessMap,
    aoMap,
    dispose() {
      map.dispose()
      normalMap.dispose()
      roughnessMap.dispose()
      aoMap.dispose()
    },
  }
}

/**
 * Utility: copy uv -> uv2 on any BufferGeometry so Three.js aoMap binds properly.
 */
export function ensureUv2(geo) {
  const uv = geo.attributes.uv
  if (uv && !geo.attributes.uv2) {
    geo.setAttribute('uv2', new THREE.BufferAttribute(uv.array, 2))
  }
  return geo
}
