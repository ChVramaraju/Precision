/**
 * Custom GLSL shaders for Precision's full-world morphing GPU particle universe.
 * Unified Screenshot 04 palette: Velvet Wine-Plum, Electric Plum-Magenta,
 * Molten Amber-Gold & Champagne Ivory — with a dual-pass optical bloom mode
 * (pass 0 = crisp jewel-fine grains, pass 1 = soft additive Deep-Glow aura).
 */

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aPos1;
  attribute vec3 aPos2;
  attribute vec3 aPos3;
  attribute vec3 aPos4;
  attribute vec3 aPos5;

  attribute vec3 aCol0;
  attribute vec3 aCol1;
  attribute vec3 aCol2;
  attribute vec3 aCol3;
  attribute vec3 aCol4;

  attribute float aSize;
  attribute float aSeed;
  attribute float aLayer;

  uniform float uTime;
  uniform float uM01;
  uniform float uM12;
  uniform float uM23;
  uniform float uM34;
  uniform float uM45;
  uniform float uPixelRatio;
  uniform float uAmbientDim;
  uniform float uBloomPass;
  uniform float uS3CardFade;
  uniform float uS5OverlayLock;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoftness;

  float sweepMorph(float m, float spatialKey, float seed, float spread) {
    float delay = clamp(spatialKey * 0.72 + seed * 0.28, 0.0, 1.0) * spread;
    float span = max(0.24, 1.0 - spread);
    float t = clamp((m - delay) / span, 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  vec3 curvedArc(vec3 fromPos, vec3 toPos, float t, float seed, float strength) {
    float bell = sin(3.14159265 * t);
    vec3 dir = toPos - fromPos;
    float d = length(dir);
    vec3 nDir = d > 0.001 ? dir / d : vec3(0.0, 1.0, 0.0);
    vec3 upRef = abs(nDir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 side = normalize(cross(nDir, upRef));
    vec3 ortho = normalize(cross(side, nDir));
    float bandAngle = atan(fromPos.y + 0.01, fromPos.x + 0.01) * 1.15 + fromPos.z * 0.34;
    float angle = bandAngle + t * 2.4 + (seed - 0.5) * 0.42;
    float swirlAmp = strength * (0.45 + min(1.25, d * 0.14)) * bell;
    return (side * cos(angle) + ortho * sin(angle)) * swirlAmp + vec3(0.0, bell * strength * 0.36, 0.0);
  }

  vec3 flowField(vec3 p, float time, float amp) {
    return vec3(
      sin(p.y * 0.42 + time * 0.55) * cos(p.z * 0.31 - time * 0.37),
      cos(p.x * 0.38 - time * 0.44) * sin(p.z * 0.28 + time * 0.31),
      sin(p.x * 0.27 + time * 0.33) * cos(p.y * 0.35 - time * 0.29)
    ) * amp;
  }

  void main() {
    // Subsample bloom pass (every ~12th particle emits a broad velvet halo — 60fps & zero washout!)
    if (uBloomPass > 0.5 && fract(aSeed * 73.13) > 0.095) {
      vAlpha = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    if (uM45 > 0.995 && aLayer < 0.72) {
      vAlpha = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float key01 = clamp((length(position.xz) / 14.0) * 0.65 + (position.x + 12.0) / 24.0 * 0.35, 0.0, 1.0);
    float key12 = clamp(1.0 - length(aPos1.xy) / 11.0, 0.0, 1.0);
    float key23 = clamp(length(aPos2.xyz) / 9.5, 0.0, 1.0);
    float key34 = clamp(1.0 - length(aPos3.xy) / 12.0, 0.0, 1.0);
    float key45 = clamp(length(aPos4.xy) / 9.0, 0.0, 1.0);

    float t01 = sweepMorph(uM01, key01, aSeed, 0.38);
    float t12 = sweepMorph(uM12, key12, fract(aSeed * 1.73), 0.36);
    float t23 = sweepMorph(uM23, key23, fract(aSeed * 2.31), 0.36);
    float t34 = sweepMorph(uM34, key34, fract(aSeed * 3.17), 0.36);
    float t45 = sweepMorph(uM45, key45, fract(aSeed * 4.09), 0.34);

    vec3 p = position;
    vec3 arcDisp = vec3(0.0);

    if (t01 > 0.0) {
      p = mix(position, aPos1, t01);
      arcDisp += curvedArc(position, aPos1, t01, aSeed, 1.3 + aLayer * 0.5);
    }
    if (t12 > 0.0) {
      p = mix(p, aPos2, t12);
      arcDisp += curvedArc(aPos1, aPos2, t12, fract(aSeed + 0.31), 1.4 + aLayer * 0.4);
    }
    if (t23 > 0.0) {
      p = mix(p, aPos3, t23);
      arcDisp += curvedArc(aPos2, aPos3, t23, fract(aSeed + 0.62), 1.1);
    }
    if (t34 > 0.0) {
      p = mix(p, aPos4, t34);
      arcDisp += curvedArc(aPos3, aPos4, t34, fract(aSeed + 0.87), 1.25);
    }
    if (t45 > 0.0) {
      p = mix(p, aPos5, t45);
      arcDisp += curvedArc(aPos4, aPos5, t45, fract(aSeed + 0.19), 0.55);
    }

    p += arcDisp;

    float w0 = 1.0 - t01;
    float w1 = t01 * (1.0 - t12);
    float w2 = t12 * (1.0 - t23);
    float w3 = t23 * (1.0 - t34);
    float w4 = t34 * (1.0 - t45);
    float w5 = t45;

    if (w0 > 0.001) {
      p += flowField(p, uTime * 0.88, 0.13 * w0);
      p.y += sin(p.x * 0.36 + uTime * 0.54 + p.z * 0.24) * 0.12 * w0;
    }
    if (w1 > 0.001) {
      p += flowField(p, uTime * 0.72, 0.08 * w1);
      p.y += sin(uTime * 0.85 + aSeed * 18.8) * 0.045 * w1;
    }
    if (w2 > 0.001) {
      p += flowField(p, uTime * 0.9, 0.05 * w2);
      if (aLayer > 0.4) {
        float ang = uTime * 0.07;
        float ca = cos(ang);
        float sa = sin(ang);
        vec2 rotXZ = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca);
        p.xz = mix(p.xz, rotXZ, w2 * 0.35);
      }
    }
    if (w3 > 0.001) {
      p.y += sin(uTime * 0.65 + p.x * 0.48 + aSeed * 12.0) * 0.024 * w3;
    }
    if (w4 > 0.001) {
      // Gentle living wave swell across Screenshot 04's molten mountain horizon
      p.y += sin(p.x * 0.42 + uTime * 0.58 + p.z * 0.22) * 0.095 * w4 * (aLayer > 0.35 ? 1.0 : 0.16);
      p += flowField(p, uTime * 0.42, 0.028 * w4);
    }
    if (w5 > 0.001) {
      p += flowField(p, uTime * 0.32, 0.12 * w5);
    }

    vec3 c = mix(aCol0, aCol1, t01);
    c = mix(c, aCol2, t12);
    c = mix(c, aCol3, t23);
    c = mix(c, aCol4, t34);
    c = mix(c, mix(vec3(1.0, 0.72, 0.34), vec3(0.84, 0.18, 0.66), aSeed), t45 * 0.55);

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    float dist = max(1.0, -mvPos.z);

    float focalDist = abs(dist - 10.6);
    float softness = clamp(focalDist / 9.0, 0.0, 0.6);
    vSoftness = softness;

    float twinkle = 0.85 + 0.15 * sin(uTime * (2.0 + aSeed * 2.4) + aSeed * 37.0);

    float panelFade = 1.0;
    if (uS3CardFade > 0.01 && aLayer < 0.25 && abs(p.x) > 2.75) {
      panelFade *= mix(1.0, 0.22, uS3CardFade);
    }
    if (uS5OverlayLock > 0.01 && aLayer < 0.25 && p.y > -0.35) {
      // Softly cradle the crisp vector emblem & P monogram without messy double-wireframe lines
      panelFade *= mix(1.0, 0.42, uS5OverlayLock);
    }
    float landingFade = 1.0 - smoothstep(0.68, 1.0, uM45) * (aLayer < 0.72 ? 1.0 : 0.45);

    float kinetic = min(1.0, length(arcDisp) * 0.35);

    if (uBloomPass > 0.5) {
      // Soft wide optical Deep-Glow aura pass
      float bloomPx = aSize * 9.5 * (420.0 / dist) * uPixelRatio;
      gl_PointSize = clamp(bloomPx, 24.0 * uPixelRatio, 84.0 * uPixelRatio);
      vAlpha = (aLayer > 0.72 ? 0.036 : 0.052) * panelFade * landingFade * uAmbientDim;
      vColor = c * 1.18;
    } else {
      // Sharp jewel-fine star-grain pass
      float px = aSize * (1.0 + kinetic * 0.2) * (440.0 / dist) * uPixelRatio;
      gl_PointSize = clamp(px, 2.2 * uPixelRatio, 10.5 * uPixelRatio);
      float layerAlpha = aLayer > 0.72 ? 0.72 : (aLayer > 0.35 ? 0.88 : 0.96);
      vAlpha =
        layerAlpha *
        panelFade *
        landingFade *
        twinkle *
        (1.0 - smoothstep(18.0, 29.0, dist)) *
        uAmbientDim;
      vColor = c * (1.16 + kinetic * 0.14 + (1.0 - softness) * 0.18);
    }

    gl_Position = projectionMatrix * mvPos;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uBloomPass;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    if (vAlpha < 0.002) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    if (uBloomPass > 0.5) {
      float aura = exp(-d * d * 7.5);
      gl_FragColor = vec4(vColor * aura, aura * vAlpha);
      return;
    }

    // Incandescent amber-gold/magenta grain core — zero dry chalky dots!
    float core = exp(-d * d * 12.5);
    float halo = smoothstep(0.5, 0.06, d) * mix(0.54, 0.38, vSoftness);
    float intensity = core * 1.18 + halo;

    vec3 finalCol = mix(vColor, vec3(1.0, 0.9, 0.68), core * (1.0 - vSoftness) * 0.24);
    gl_FragColor = vec4(finalCol * intensity, intensity * vAlpha);
  }
`;

export const FILAMENT_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  varying float vProgress;

  void main() {
    vProgress = aProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FILAMENT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uDrawProgress;
  uniform vec3 uColor;
  uniform float uSpeed;

  varying float vProgress;

  void main() {
    if (vProgress > uDrawProgress) discard;

    float headFade = smoothstep(uDrawProgress, max(0.0, uDrawProgress - 0.14), vProgress);
    float pulseA = pow(max(0.0, 1.0 - abs(fract(vProgress - uTime * uSpeed) - 0.5) * 4.4), 2.2);
    float edgeFade = smoothstep(0.0, 0.08, vProgress) * smoothstep(1.0, 0.92, vProgress);

    float brightness = 0.28 + pulseA * 0.96;
    vec3 col = mix(uColor, vec3(1.0, 0.93, 0.74), pulseA * 0.52);

    gl_FragColor = vec4(col * brightness, uOpacity * headFade * edgeFade * brightness);
  }
`;
