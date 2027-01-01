/**
 * Custom GLSL shaders for Precision's 5-scene GPU particle universe.
 * Palette: Velvet Wine-Plum, Electric Plum-Magenta, Molten Amber-Gold & Champagne Ivory.
 * Refined pass:
 *   - Coherent laminar ribbon trajectories during morphs (eliminates chaotic mid-transition snow)
 *   - Optical shallow depth-of-field bokeh (uFocusDist) for crisp foreground/mid/background layering
 *   - Subtle directional champagne rim sheen on elevated crests & active crystal facets
 *   - Restrained subsampled Deep-Glow aura without frame washout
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

  // x = base point size, y = deterministic seed [0..1), z = layer (0.0 hero, 0.5 mid, 1.0 dust)
  attribute vec3 aMeta;

  uniform float uTime;
  uniform float uM01;
  uniform float uM12;
  uniform float uM23;
  uniform float uM34;
  uniform float uM45;
  uniform float uPixelRatio;
  uniform float uPointScale;
  uniform float uAmbientDim;
  uniform float uBloomPass;
  uniform float uFocusDist;
  uniform float uIsCompact;
  uniform float uS3CardFade;
  uniform float uS5OverlayLock;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vBlur;

  float sweepMorph(float m, float spatialKey, float seed, float spread) {
    float delay = clamp(spatialKey * 0.82 + seed * 0.18, 0.0, 1.0) * spread;
    float span = max(0.24, 1.0 - spread);
    float t = clamp((m - delay) / span, 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  // Coherent laminar ribbon arc: nearby particles share trajectory bands instead of scattering randomly
  vec3 laminarArc(vec3 fromPos, vec3 toPos, float t, float layer, float strength) {
    float bell = sin(3.14159265 * t);
    vec3 dir = toPos - fromPos;
    float d = length(dir);
    vec3 nDir = d > 0.001 ? dir / d : vec3(0.0, 1.0, 0.0);
    vec3 upRef = abs(nDir.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 side = normalize(cross(nDir, upRef));
    vec3 ortho = normalize(cross(side, nDir));

    // Coherent stream angle determined smoothly by spatial band & layer (zero per-dot jitter!)
    float streamPhase = atan(fromPos.y + 0.05, fromPos.x + 0.05) * 0.85 + layer * 1.45;
    float angle = streamPhase + t * 1.65;
    float swirlAmp = strength * (0.28 + min(0.85, d * 0.09)) * bell;
    return (side * cos(angle) + ortho * sin(angle)) * swirlAmp + vec3(0.0, bell * strength * 0.24, 0.0);
  }

  vec3 flowField(vec3 p, float time, float amp) {
    return vec3(
      sin(p.y * 0.42 + time * 0.5) * cos(p.z * 0.31 - time * 0.34),
      cos(p.x * 0.38 - time * 0.4) * sin(p.z * 0.28 + time * 0.3),
      sin(p.x * 0.27 + time * 0.32) * cos(p.y * 0.35 - time * 0.28)
    ) * amp;
  }

  void main() {
    float aSize = aMeta.x;
    float aSeed = aMeta.y;
    float aLayer = aMeta.z;

    // Subsample bloom pass (~7% of hero/mid particles emit a restrained velvet halo)
    if (uBloomPass > 0.5 && (aLayer > 0.72 || fract(aSeed * 73.13) > 0.07)) {
      vAlpha = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    if (uM45 > 0.999 && aLayer < 0.72) {
      vAlpha = 0.0;
      gl_PointSize = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float key01 = clamp((length(position.xz) / 14.0) * 0.65 + (position.x + 12.0) / 24.0 * 0.35, 0.0, 1.0);
    float key12 = clamp(1.0 - length(aPos1.xy) / 11.0, 0.0, 1.0);
    float key23 = clamp(length(aPos2.xyz) / 9.5, 0.0, 1.0);
    float key34 = clamp(1.0 - length(aPos3.xy) / 12.0, 0.0, 1.0);
    float key45 = clamp((aPos4.y + 3.0) / 7.5, 0.0, 1.0);

    float t01 = sweepMorph(uM01, key01, aSeed, 0.32);
    float t12 = sweepMorph(uM12, key12, fract(aSeed * 1.73), 0.30);
    float t23 = sweepMorph(uM23, key23, fract(aSeed * 2.31), 0.30);
    float t34 = sweepMorph(uM34, key34, fract(aSeed * 3.17), 0.30);
    float t45 = sweepMorph(uM45, key45, fract(aSeed * 4.09), 0.28);

    vec3 p = position;
    vec3 arcDisp = vec3(0.0);

    if (t01 > 0.0) {
      p = mix(position, aPos1, t01);
      arcDisp += laminarArc(position, aPos1, t01, aLayer, 0.68 + aLayer * 0.22);
    }
    if (t12 > 0.0) {
      p = mix(p, aPos2, t12);
      arcDisp += laminarArc(aPos1, aPos2, t12, aLayer, 0.72 + aLayer * 0.22);
    }
    if (t23 > 0.0) {
      p = mix(p, aPos3, t23);
      arcDisp += laminarArc(aPos2, aPos3, t23, aLayer, 0.64);
    }
    if (t34 > 0.0) {
      p = mix(p, aPos4, t34);
      arcDisp += laminarArc(aPos3, aPos4, t34, aLayer, 0.76);
    }
    if (t45 > 0.0) {
      p = mix(p, aPos5, t45);
      arcDisp += laminarArc(aPos4, aPos5, t45, aLayer, 0.34);
    }

    p += arcDisp;

    float w0 = 1.0 - t01;
    float w1 = t01 * (1.0 - t12);
    float w2 = t12 * (1.0 - t23);
    float w3 = t23 * (1.0 - t34);
    float w4 = t34 * (1.0 - t45);
    float w5 = t45;

    if (w0 > 0.001) {
      p += flowField(p, uTime * 0.78, 0.095 * w0 * (aLayer > 0.35 ? 1.0 : 0.4));
      p.y += sin(p.x * 0.34 + uTime * 0.5 + p.z * 0.22) * 0.095 * w0;
    }
    if (w1 > 0.001) {
      p += flowField(p, uTime * 0.65, 0.06 * w1 * (aLayer > 0.25 ? 1.0 : 0.2));
      p.y += sin(uTime * 0.76 + aSeed * 18.8) * 0.032 * w1;
    }
    if (w2 > 0.001) {
      p += flowField(p, uTime * 0.72, 0.032 * w2 * (aLayer > 0.25 ? 1.0 : 0.12));
      if (aLayer < 0.25 && length(p.xz) < 0.88 && abs(p.y - 0.12) < 0.96) {
        // Internal double-helix spins smoothly inside the crystal cavity
        float hAng = uTime * 0.42;
        float hca = cos(hAng);
        float hsa = sin(hAng);
        vec2 helixXZ = vec2(p.x * hca - p.z * hsa, p.x * hsa + p.z * hca);
        p.xz = mix(p.xz, helixXZ, w2);
      } else if (aLayer < 0.25 && length(p.xz) < 2.4 && abs(p.x) < 2.4) {
        // Outer crystal shell sways gracefully so stream attachments remain aligned
        float cAng = sin(uTime * 0.28) * 0.09;
        float ca = cos(cAng);
        float sa = sin(cAng);
        p.xz = mix(p.xz, vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca), w2);
      } else if (aLayer > 0.35 && aLayer < 0.9) {
        float ang = uTime * 0.04;
        float ca = cos(ang);
        float sa = sin(ang);
        vec2 rotXZ = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca);
        p.xz = mix(p.xz, rotXZ, w2 * 0.26);
      }
    }
    if (w3 > 0.001) {
      p.y += sin(uTime * 0.6 + p.x * 0.44 + aSeed * 12.0) * 0.018 * w3;
    }
    if (w4 > 0.001) {
      p.y += sin(p.x * 0.4 + uTime * 0.54 + p.z * 0.22) * 0.085 * w4 * (aLayer > 0.35 ? 1.0 : 0.16);
      p += flowField(p, uTime * 0.38, 0.022 * w4);
    }
    if (w5 > 0.001) {
      p += flowField(p, uTime * 0.32, 0.09 * w5);
    }

    vec3 c = mix(aCol0, aCol1, t01);
    c = mix(c, aCol2, t12);
    c = mix(c, aCol3, t23);
    c = mix(c, aCol4, t34);
    c = mix(c, mix(vec3(1.0, 0.74, 0.38), vec3(0.84, 0.2, 0.66), aSeed), t45 * 0.5);

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    float dist = max(1.0, -mvPos.z);

    // Optical shallow depth-of-field bokeh relative to the active scene's focal plane
    float focalDelta = abs(dist - uFocusDist);
    float blur = clamp((focalDelta - 0.75) / 7.0, 0.0, 1.0);
    vBlur = blur;

    float twinkle = 0.87 + 0.13 * sin(uTime * (1.85 + aSeed * 2.2) + aSeed * 37.0);

    // Negative-space protection for overlays
    float panelFade = 1.0;
    if (uS3CardFade > 0.01) {
      if (uIsCompact > 0.5 && abs(p.y) > 1.85) {
        panelFade *= mix(1.0, 0.22, uS3CardFade);
      } else if (uIsCompact < 0.5 && aLayer < 0.25 && abs(p.x) > 2.95) {
        panelFade *= mix(1.0, 0.26, uS3CardFade);
      }
    }
    if (uS5OverlayLock > 0.01 && aLayer < 0.25 && abs(p.x) < 2.25 && p.y > -0.3) {
      panelFade *= mix(1.0, 0.44, uS5OverlayLock);
    }

    float landingFade = 1.0 - smoothstep(0.15, 0.94, uM45) * (aLayer < 0.72 ? 1.0 : 0.88);
    float kinetic = min(1.0, length(arcDisp) * 0.48);

    if (uBloomPass > 0.5) {
      float bloomPx = aSize * 7.4 * (410.0 / dist) * uPixelRatio * uPointScale;
      gl_PointSize = clamp(bloomPx, 16.0 * uPixelRatio, 50.0 * uPixelRatio);
      float coreBloomRestraint =
        w2 > 0.001 && aLayer < 0.25 && length(p.xz) < 0.45 && abs(p.y - 0.12) < 0.45
          ? mix(1.0, 0.26, w2)
          : 1.0;
      vAlpha = (aLayer > 0.35 ? 0.028 : 0.042) * coreBloomRestraint * panelFade * landingFade * uAmbientDim;
      vColor = mix(c, vec3(1.0, 0.84, 0.52), 0.18) * 1.1;
    } else {
      float bokehExpand = 1.0 + blur * 0.44;
      float px = aSize * (1.0 + kinetic * 0.18) * bokehExpand * (440.0 / dist) * uPixelRatio * uPointScale;
      gl_PointSize = clamp(px, 2.0 * uPixelRatio, 10.5 * uPixelRatio);
      float layerAlpha = aLayer > 0.72 ? 0.64 : (aLayer > 0.35 ? 0.88 : 0.99);
      float depthFocusAlpha = mix(1.0, 0.48, blur);
      vAlpha =
        layerAlpha *
        depthFocusAlpha *
        panelFade *
        landingFade *
        twinkle *
        (1.0 - smoothstep(18.5, 31.5, dist)) *
        uAmbientDim;
      vec3 keySheen = mix(c, vec3(1.0, 0.9, 0.66), kinetic * 0.22);
      vColor = keySheen * (1.14 + kinetic * 0.14 + (1.0 - blur) * 0.22);
    }

    gl_Position = projectionMatrix * mvPos;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uBloomPass;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vBlur;

  void main() {
    if (vAlpha < 0.002) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    if (uBloomPass > 0.5) {
      float aura = exp(-d * d * 8.2);
      gl_FragColor = vec4(vColor * aura, aura * vAlpha);
      return;
    }

    // Crisp jewel star-grain in focal plane, velvet bokeh circle out of focus
    float sharpness = mix(16.5, 5.0, vBlur);
    float core = exp(-d * d * sharpness);
    float halo = smoothstep(0.5, 0.05, d) * mix(0.46, 0.26, vBlur);
    float intensity = core * 1.16 + halo;

    vec3 finalCol = mix(vColor, vec3(1.0, 0.92, 0.72), core * (1.0 - vBlur) * 0.26);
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
    float pulseA = pow(max(0.0, 1.0 - abs(fract(vProgress - uTime * uSpeed) - 0.5) * 4.6), 2.3);
    float edgeFade = smoothstep(0.0, 0.08, vProgress) * smoothstep(1.0, 0.92, vProgress);

    float brightness = 0.26 + pulseA * 0.95;
    vec3 col = mix(uColor, vec3(1.0, 0.94, 0.76), pulseA * 0.56);

    gl_FragColor = vec4(col * brightness, uOpacity * headFade * edgeFade * brightness);
  }
`;
