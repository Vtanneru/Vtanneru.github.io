import { forwardRef, useMemo } from 'react'
import { Uniform } from 'three'
import { Effect } from 'postprocessing'

const MOTION_BLUR_FRAGMENT = /* glsl */ `
  uniform float uVelocity;

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    float strength = clamp(uVelocity, 0.0, 0.022);
    if (strength < 0.0004) {
      outputColor = inputColor;
      return;
    }

    // Radial camera-forward shutter blur (zero center smudge, silky peripheral motion streak)
    vec2 dir = uv - vec2(0.5);
    float radial = length(dir);
    vec2 stepVec = dir * strength * (0.45 + radial * 1.15);

    vec4 accum = inputColor * 0.28;
    accum += texture2D(inputBuffer, uv - stepVec * 0.25) * 0.20;
    accum += texture2D(inputBuffer, uv - stepVec * 0.55) * 0.16;
    accum += texture2D(inputBuffer, uv - stepVec * 0.90) * 0.12;
    accum += texture2D(inputBuffer, uv + stepVec * 0.25) * 0.12;
    accum += texture2D(inputBuffer, uv + stepVec * 0.60) * 0.08;
    accum += texture2D(inputBuffer, uv + stepVec * 1.00) * 0.04;

    outputColor = accum;
  }
`

class ScrollMotionBlurImpl extends Effect {
  constructor(velocityRef, reducedMotion) {
    super('ScrollMotionBlurEffect', MOTION_BLUR_FRAGMENT, {
      uniforms: new Map([['uVelocity', new Uniform(0)]]),
    })
    this.velocityRef = velocityRef
    this.reducedMotion = reducedMotion
  }

  update() {
    const target = this.reducedMotion ? 0 : (this.velocityRef?.current ?? 0)
    const u = this.uniforms.get('uVelocity')
    if (u) {
      u.value += (target - u.value) * 0.22
    }
  }
}

export const ScrollMotionBlur = forwardRef(function ScrollMotionBlur(
  { velocityRef, reducedMotion },
  ref
) {
  const effect = useMemo(
    () => new ScrollMotionBlurImpl(velocityRef, reducedMotion),
    [velocityRef, reducedMotion]
  )
  return <primitive ref={ref} object={effect} dispose={null} />
})
