"use client";

import React, { useEffect, useRef, useState } from "react";
import { shouldSkipHeavyWebGL } from "@/lib/perfTier";

interface HeroOilyFluidCanvasProps {
  layer?: "backdrop" | "veil" | "preloader";
}

// Shared primary WebGL canvas & frame listeners so the foreground "veil" layer
// hardware-blits in 0.1ms instead of running a duplicate WebGL context & Navier-Stokes solver
let sharedBackdropCanvas: HTMLCanvasElement | null = null;
const veilSubscribers = new Set<(isDark: boolean, isLite: boolean) => void>();

const QUAD_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const HEAD_FS = `
precision highp float;
varying vec2 vUv;
uniform vec2 uTexel;
`;

const SPLAT_FS = `${HEAD_FS}
uniform sampler2D uTarget;
uniform float uAspect;
uniform float uRadius;
uniform vec2 uPoint;
uniform vec3 uColor;
void main() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  vec3 base = texture2D(uTarget, vUv).xyz;
  float g = exp(-dot(p, p) / uRadius);
  gl_FragColor = vec4(base + g * uColor, 1.0);
}
`;

const CURL_FS = `${HEAD_FS}
uniform sampler2D uVelocity;
void main() {
  float L = texture2D(uVelocity, vUv - vec2(uTexel.x, 0.0)).y;
  float R = texture2D(uVelocity, vUv + vec2(uTexel.x, 0.0)).y;
  float T = texture2D(uVelocity, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture2D(uVelocity, vUv - vec2(0.0, uTexel.y)).x;
  gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}
`;

const VORT_FS = `${HEAD_FS}
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform float uStrength;
uniform float uDt;
void main() {
  float L = texture2D(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture2D(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture2D(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture2D(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float C = texture2D(uCurl, vUv).x;
  vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f = f / (length(f) + 1e-4) * uStrength * C;
  vec3 vel = texture2D(uVelocity, vUv).xyz;
  gl_FragColor = vec4(vel.xy + f * uDt, vel.z, 1.0);
}
`;

const DIV_FS = `${HEAD_FS}
uniform sampler2D uVelocity;
void main() {
  float L = texture2D(uVelocity, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture2D(uVelocity, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture2D(uVelocity, vUv + vec2(0.0, uTexel.y)).y;
  float B = texture2D(uVelocity, vUv - vec2(0.0, uTexel.y)).y;
  gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}
`;

const PRESS_FS = `${HEAD_FS}
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
void main() {
  float L = texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float div = texture2D(uDivergence, vUv).x;
  gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
}
`;

const GRAD_FS = `${HEAD_FS}
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
void main() {
  float L = texture2D(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture2D(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture2D(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture2D(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  vec3 vel = texture2D(uVelocity, vUv).xyz;
  gl_FragColor = vec4(vel.xy - vec2(R - L, T - B) * 0.5, vel.z, 1.0);
}
`;

const ADVECT_FS = `${HEAD_FS}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform float uDt;
uniform float uDiss;
void main() {
  vec2 coord = vUv - uDt * texture2D(uVelocity, vUv).xy * uTexel;
  gl_FragColor = uDiss * texture2D(uSource, coord);
}
`;

const DISP_FS = `${HEAD_FS}
uniform sampler2D uVelocity;
uniform sampler2D uDisp;
uniform float uDt;
uniform float uRelax;
uniform float uWakeRelax;
uniform float uGain;
void main() {
  vec3 v = texture2D(uVelocity, vUv).xyz;
  vec3 d = texture2D(uDisp, vUv - uDt * v.xy * uTexel).xyz;
  vec2 nextDisp = (d.xy + v.xy * uTexel * uDt * uGain) * uRelax;
  float speed = length(v.xy);
  float nextWake = clamp(d.z * uWakeRelax + speed * 0.0065 + v.z * 0.10, 0.0, 1.0);
  gl_FragColor = vec4(nextDisp, nextWake, 1.0);
}
`;

const DISPLAY_FS = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uDisp;
uniform float uTime;
uniform float uAspect;
uniform float uDark;
uniform float uVeil;
uniform float uSeed;
uniform float uDrift;
uniform vec2 uGridTexel;
uniform vec2 uPtr;
uniform float uHover;
uniform vec2 uParallax;

float h(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float n(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
    mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// Smooth 5-octave FBM tuned for velvety blurry oil-mist clouds (zero harsh grit)
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.55;
  for (int i = 0; i < 5; i++) {
    s += a * n(p);
    p = p * 2.01 + 17.1;
    a *= 0.42;
  }
  return s;
}

// Wide 9-tap Gaussian-weighted smoothing of the 128x128 fluid field so zero grid facets ever show
vec3 sampleDispSmooth(vec2 uv) {
  vec2 o1 = uGridTexel * 1.5;
  vec2 o2 = uGridTexel * 3.0;
  vec3 c  = texture2D(uDisp, uv).xyz * 0.28;
  vec3 n1 = (
    texture2D(uDisp, uv + vec2(o1.x, 0.0)).xyz +
    texture2D(uDisp, uv - vec2(o1.x, 0.0)).xyz +
    texture2D(uDisp, uv + vec2(0.0, o1.y)).xyz +
    texture2D(uDisp, uv - vec2(0.0, o1.y)).xyz
  ) * 0.12;
  vec3 n2 = (
    texture2D(uDisp, uv + vec2(o2.x, o2.y)).xyz +
    texture2D(uDisp, uv + vec2(-o2.x, o2.y)).xyz +
    texture2D(uDisp, uv + vec2(o2.x, -o2.y)).xyz +
    texture2D(uDisp, uv + vec2(-o2.x, -o2.y)).xyz
  ) * 0.06;
  return c + n1 + n2;
}

void main() {
  // 1. Smoothly saturated Navier-Stokes displacement (C-infinity smooth, zero contour kinks!)
  vec3 samp = sampleDispSmooth(vUv);
  vec2 D = samp.xy;
  float wake = clamp(samp.z, 0.0, 1.0);

  float dl = length(D);
  float cap = 0.056;
  D *= cap / sqrt(dl * dl + cap * cap);
  float moved = length(D);

  // 2. Soft mouse-pointer hover presence (diffuse oily pool & gentle rotational drift)
  vec2 toPtr = vUv - uPtr;
  toPtr.x *= uAspect;
  float ptrR2 = dot(toPtr, toPtr);
  float hoverPool = exp(-ptrR2 / 0.026) * uHover;
  float hoverWide = exp(-ptrR2 / 0.075) * uHover;

  float swirlAng = sin(uTime * 0.85) * 0.55 + 0.45;
  vec2 orthoPtr = vec2(-toPtr.y, toPtr.x);
  vec2 hoverWarp = (toPtr * 0.024 + orthoPtr * 0.022 * swirlAng) * hoverPool;

  vec2 totalD = D + hoverWarp;
  float activity = clamp(moved * 18.0 + wake * 0.72 + hoverPool * 0.65, 0.0, 1.0);

  // 3. Domain-warped FBM billows (exact sponge.com.ua FOG_FRAG architecture + damped parallax)
  vec2 sc = vec2(1.52 * uAspect, 1.52);
  vec2 parallaxShift = uParallax * mix(0.13, 0.23, uVeil);
  vec2 p = vUv * sc + uSeed + parallaxShift - totalD * sc * 2.75;

  float t = uTime * uDrift;
  vec2 q = vec2(
    fbm(p + vec2(t * 0.60, t * 0.15)),
    fbm(p + vec2(-t * 0.45, 3.1 + t * 0.20))
  );
  float d = fbm(p + 1.95 * q + vec2(t * 1.25, -t * 0.25));
  // Softly offset companion FBM for oily sheen folds along the pointer wake
  float d2 = fbm(p + 1.95 * q + vec2(t * 1.25, -t * 0.25) + totalD * sc * 1.10 + vec2(0.09, -0.06) * hoverPool);

  float billowBack = smoothstep(0.25, 0.62, d);
  float billowVeil = smoothstep(0.29, 0.63, d) * mix(0.96, 0.70, smoothstep(0.30, 0.96, vUv.y));
  float billow = mix(billowBack, billowVeil, uVeil);

  // Smooth oily fold iridescence (sculpted curling wisps, zero harsh contour lines)
  float foldCrest = smoothstep(0.34, 0.62, d2);
  float sheenBlend = foldCrest * activity;
  float oilTint = 0.5 + 0.5 * sin(d * 3.8 + d2 * 2.8 - uTime * 0.16);

  float glowGrad = clamp(
    smoothstep(0.14, 1.05, vUv.x * 0.65 + vUv.y * 0.50) * d * 1.32 + hoverWide * 0.38,
    0.0,
    1.0
  );

  // Light Mode Palette: rich translucent sapphire, glacial cyan, periwinkle & seafoam oil folds
  vec3 lightShadow = vec3(0.17, 0.36, 0.74);   // Deep institutional sapphire
  vec3 lightLit    = vec3(0.34, 0.66, 0.88);   // Luminous cerulean-cyan
  vec3 lightOily   = mix(
    vec3(0.33, 0.32, 0.82),                    // Iridescent periwinkle-indigo
    vec3(0.11, 0.58, 0.63),                    // Iridescent Bengal seafoam-teal
    oilTint
  );
  vec3 lightFold   = vec3(0.76, 0.90, 0.99);   // Soft pearlescent oil fold sheen

  // Dark Mode Palette: balanced deep sapphire & slate-cyan oil sheen (visible without neon glow)
  vec3 darkShadow  = vec3(0.05, 0.10, 0.23);   // Deep abyssal slate-navy
  vec3 darkLit     = vec3(0.14, 0.31, 0.55);   // Balanced midnight royal-blue
  vec3 darkOily    = mix(
    vec3(0.20, 0.41, 0.62),                    // Balanced steel-cyan sheen
    vec3(0.17, 0.24, 0.56),                    // Deep royal-indigo
    oilTint
  );
  vec3 darkFold    = vec3(0.29, 0.50, 0.68);   // Soft dark-oil fold crest

  vec3 baseShadow = mix(lightShadow, darkShadow, uDark);
  vec3 baseLit    = mix(lightLit, darkLit, uDark);
  vec3 oilyCol    = mix(lightOily, darkOily, uDark);
  vec3 foldCol    = mix(lightFold, darkFold, uDark);

  vec3 col = mix(baseShadow, baseLit, glowGrad);
  col = mix(col, oilyCol, clamp(sheenBlend * 0.88 + hoverPool * 0.52, 0.0, 0.88));
  col = mix(col, foldCol, clamp(pow(foldCrest, 2.2) * activity * mix(0.48, 0.38, uDark), 0.0, mix(0.55, 0.44, uDark)));

  // Sponge's parting wake: pointer strokes part existing fog while curling oily folds around the wake
  float partFactor = 1.0 - min(0.28, moved * 2.4);

  // Sponge's .first::before editorial text readability toning
  float textZone = (1.0 - smoothstep(0.04, 0.54, vUv.x)) *
                   smoothstep(0.18, 0.36, vUv.y) *
                   (1.0 - smoothstep(0.68, 0.88, vUv.y));
  float readabilityGuard = 1.0 - textZone * mix(0.20, 0.30, uDark);

  float ambientStrength = mix(
    mix(0.31, 0.37, uDark),   // Backdrop layer: sculpted atmospheric oil billows
    mix(0.14, 0.16, uDark),   // Veil layer: translucent oil wisps gliding over hero content
    uVeil
  );

  float pointerStrength = mix(
    mix(0.28, 0.29, uDark),   // Backdrop pointer wake + hover pool
    mix(0.23, 0.23, uDark),   // Veil pointer wake + hover pool right over hero & cursor
    uVeil
  );

  float texturedWake = (wake * 0.64 + hoverPool * 0.58 + hoverWide * 0.22) *
                       mix(0.42, 1.18, smoothstep(0.24, 0.63, d2));

  // Edge feathering only for the hero foreground veil; full-viewport backdrop fills edge-to-edge
  float vFeather = mix(1.0, smoothstep(0.02, 0.20, vUv.y) * smoothstep(0.98, 0.80, vUv.y), uVeil);
  float hFeather = mix(1.0, smoothstep(0.01, 0.11, vUv.x) * smoothstep(0.99, 0.89, vUv.x), uVeil);

  float rawAlpha = (billow * ambientStrength * partFactor + texturedWake * pointerStrength) * readabilityGuard;
  float maxAlpha = mix(mix(0.44, 0.45, uDark), mix(0.28, 0.28, uDark), uVeil);
  float alpha = clamp(rawAlpha * vFeather * hFeather, 0.0, maxAlpha);

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

interface FboPair {
  a: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  b: { fbo: WebGLFramebuffer; tex: WebGLTexture };
  swap: () => void;
}

interface SingleFbo {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
}

interface SpringState {
  x: number;
  v: number;
}

function stepSpring(state: SpringState, target: number, omega: number, dt: number): number {
  const x = state.x - target;
  const v = state.v;
  const e = Math.exp(-omega * dt);
  state.x = target + (x + (v + omega * x) * dt) * e;
  state.v = (v - omega * (v + omega * x) * dt) * e;
  return state.x;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  src: string
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(
  gl: WebGLRenderingContext,
  vsSrc: string,
  fsSrc: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export default function HeroOilyFluidCanvas({ layer = "backdrop" }: HeroOilyFluidCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [supported, setSupported] = useState(true);
  const [ready, setReady] = useState(false);
  const isVeil = layer === "veil";
  const isPreloader = layer === "preloader";
  const isBackdrop = layer === "backdrop";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    if (shouldSkipHeavyWebGL()) {
      setSupported(false);
      return;
    }

    // Foreground veil layer: zero-WebGL lightweight 2D hardware blit from the primary backdrop canvas
    if (isVeil) {
      const ctx2d = canvas.getContext("2d", { alpha: true });
      if (!ctx2d) {
        setSupported(false);
        return;
      }

      let cssW = 1;
      let cssH = 1;

      const syncVeilSize = () => {
        const rect = canvas.getBoundingClientRect();
        cssW = Math.max(1, rect.width);
        cssH = Math.max(1, rect.height);
        const isLite =
          document.documentElement.dataset.perfTier === "lite" ||
          window.innerWidth < 768;
        const scale = isLite ? 0.28 : 0.38;
        const w = Math.max(2, Math.round(cssW * scale));
        const h = Math.max(2, Math.round(cssH * scale));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      };
      syncVeilSize();

      const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncVeilSize) : null;
      ro?.observe(canvas);
      window.addEventListener("resize", syncVeilSize, { passive: true });

      const onBackdropFrame = (isDark: boolean, isLite: boolean) => {
        const src = sharedBackdropCanvas;
        if (!src || src.width < 2 || src.height < 2) return;
        const w = canvas.width;
        const h = canvas.height;
        ctx2d.clearRect(0, 0, w, h);
        ctx2d.globalAlpha = isLite ? (isDark ? 0.34 : 0.30) : isDark ? 0.50 : 0.44;
        // Slight offset crop gives independent foreground veil depth over hero content
        const insetX = src.width * 0.035;
        const insetY = src.height * 0.035;
        ctx2d.drawImage(
          src,
          insetX,
          insetY,
          src.width - insetX * 2,
          src.height - insetY * 2,
          0,
          0,
          w,
          h
        );
      };

      veilSubscribers.add(onBackdropFrame);
      if (sharedBackdropCanvas) {
        const initialDark = document.documentElement.classList.contains("dark");
        const initialLite =
          document.documentElement.dataset.perfTier === "lite" || window.innerWidth < 768;
        onBackdropFrame(initialDark, initialLite);
      }
      setReady(true);

      return () => {
        veilSubscribers.delete(onBackdropFrame);
        ro?.disconnect();
        window.removeEventListener("resize", syncVeilSize);
      };
    }

    // Defer WebGL shader compilation until after first paint so initial page load stays instant on low-end devices
    let disposed = false;
    let teardownWebGL: (() => void) | null = null;
    let idleHandle: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const bootWebGL = () => {
      if (disposed || !canvasRef.current) return;

      const reducedMotion =
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
      let isLite =
        document.documentElement.dataset.perfTier === "lite" ||
        window.innerWidth < 768;

      const gridSize = isLite ? 64 : 112;
      let pressIters = isLite ? 8 : 14;

      const ctxOpts: WebGLContextAttributes = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: isLite ? "default" : "high-performance",
      };

      const gl2 = canvas.getContext("webgl2", ctxOpts) as WebGL2RenderingContext | null;
      const gl = (gl2 ||
        canvas.getContext("webgl", ctxOpts) ||
        canvas.getContext("experimental-webgl", ctxOpts)) as WebGLRenderingContext | null;

      if (!gl) {
        setSupported(false);
        return;
      }

    const candidates: { internalFormat: number; format: number; type: number; filter: number }[] = [];
    if (gl2) {
      const extFloat = gl2.getExtension("EXT_color_buffer_float");
      const extHalf = gl2.getExtension("EXT_color_buffer_half_float");
      const extFloatLin = gl2.getExtension("OES_texture_float_linear");
      if (extHalf || extFloat) {
        candidates.push({
          internalFormat: gl2.RGBA16F,
          format: gl2.RGBA,
          type: gl2.HALF_FLOAT,
          filter: gl2.LINEAR,
        });
      }
      if (extFloat) {
        candidates.push({
          internalFormat: gl2.RGBA32F,
          format: gl2.RGBA,
          type: gl2.FLOAT,
          filter: extFloatLin ? gl2.LINEAR : gl2.NEAREST,
        });
      }
    } else {
      gl.getExtension("EXT_color_buffer_half_float");
      gl.getExtension("WEBGL_color_buffer_float");
      const extHalf = gl.getExtension("OES_texture_half_float");
      const extHalfLin = gl.getExtension("OES_texture_half_float_linear");
      if (extHalf) {
        candidates.push({
          internalFormat: gl.RGBA,
          format: gl.RGBA,
          type: extHalf.HALF_FLOAT_OES,
          filter: extHalfLin ? gl.LINEAR : gl.NEAREST,
        });
      }
      const extFloat = gl.getExtension("OES_texture_float");
      const extFloatLin = gl.getExtension("OES_texture_float_linear");
      if (extFloat) {
        candidates.push({
          internalFormat: gl.RGBA,
          format: gl.RGBA,
          type: gl.FLOAT,
          filter: extFloatLin ? gl.LINEAR : gl.NEAREST,
        });
      }
    }

    let chosenFormat: { internalFormat: number; format: number; type: number; filter: number } | null =
      null;

    for (const cand of candidates) {
      const testTex = gl.createTexture();
      const testFbo = gl.createFramebuffer();
      if (!testTex || !testFbo) continue;
      gl.bindTexture(gl.TEXTURE_2D, testTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, cand.filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, cand.filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        cand.internalFormat,
        16,
        16,
        0,
        cand.format,
        cand.type,
        null
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, testFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, testTex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(testFbo);
      gl.deleteTexture(testTex);
      if (ok) {
        chosenFormat = cand;
        break;
      }
    }

    if (!chosenFormat) {
      setSupported(false);
      return;
    }

    const rtFmt = chosenFormat;

    const clearRT = (rt: SingleFbo) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      gl.viewport(0, 0, gridSize, gridSize);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };

    const createRT = (): SingleFbo | null => {
      const tex = gl.createTexture();
      const fbo = gl.createFramebuffer();
      if (!tex || !fbo) return null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, rtFmt.filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, rtFmt.filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        rtFmt.internalFormat,
        gridSize,
        gridSize,
        0,
        rtFmt.format,
        rtFmt.type,
        null
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(tex);
        return null;
      }
      const rt = { fbo, tex };
      clearRT(rt);
      return rt;
    };

    const createPair = (): FboPair | null => {
      const a = createRT();
      const b = createRT();
      if (!a || !b) {
        if (a) {
          gl.deleteFramebuffer(a.fbo);
          gl.deleteTexture(a.tex);
        }
        if (b) {
          gl.deleteFramebuffer(b.fbo);
          gl.deleteTexture(b.tex);
        }
        return null;
      }
      return {
        a,
        b,
        swap() {
          const tmp = this.a;
          this.a = this.b;
          this.b = tmp;
        },
      };
    };

    const vel = createPair();
    const press = createPair();
    const disp = createPair();
    const curlRT = createRT();
    const divRT = createRT();

    if (!vel || !press || !disp || !curlRT || !divRT) {
      setSupported(false);
      return;
    }

    const progSplat = createProgram(gl, QUAD_VS, SPLAT_FS);
    const progCurl = createProgram(gl, QUAD_VS, CURL_FS);
    const progVort = createProgram(gl, QUAD_VS, VORT_FS);
    const progDiv = createProgram(gl, QUAD_VS, DIV_FS);
    const progPress = createProgram(gl, QUAD_VS, PRESS_FS);
    const progGrad = createProgram(gl, QUAD_VS, GRAD_FS);
    const progAdvect = createProgram(gl, QUAD_VS, ADVECT_FS);
    const progDisp = createProgram(gl, QUAD_VS, DISP_FS);
    const progDisplay = createProgram(gl, QUAD_VS, DISPLAY_FS);

    if (
      !progSplat ||
      !progCurl ||
      !progVort ||
      !progDiv ||
      !progPress ||
      !progGrad ||
      !progAdvect ||
      !progDisp ||
      !progDisplay
    ) {
      setSupported(false);
      return;
    }

    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const drawQuad = (prog: WebGLProgram) => {
      gl.useProgram(prog);
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const texel = 1 / gridSize;
    const FORCE = 2900;
    const SPLAT_RADIUS = 0.0044; // Plush brush for curling viscous oil folds

    const splatQueue: { x: number; y: number; fx: number; fy: number; wake: number }[] = [];
    let fx = -1;
    let fy = -1;
    let quietTime = 0;

    let ptrTargetX = 0.5;
    let ptrTargetY = 0.5;
    let hoverTarget = 0;
    let lastPointerAt = 0;

    const ptrSpringX: SpringState = { x: 0.5, v: 0 };
    const ptrSpringY: SpringState = { x: 0.5, v: 0 };
    const hoverSpring: SpringState = { x: 0, v: 0 };
    const parSpringX: SpringState = { x: 0, v: 0 };
    const parSpringY: SpringState = { x: 0, v: 0 };

    let targetDark = document.documentElement.classList.contains("dark") ? 1 : 0;
    let currentDark = targetDark;

    const syncSizeAndDraw = () => {
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(1, rect.width || (isPreloader ? window.innerWidth : 1));
      cssH = Math.max(1, rect.height || (isPreloader ? window.innerHeight : 1));
      const dprScale = isLite
        ? 0.36
        : Math.min(window.devicePixelRatio || 1, 1.4) * 0.50;
      const w = Math.max(2, Math.round(cssW * dprScale));
      const h = Math.max(2, Math.round(cssH * dprScale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      renderDisplay(elapsedTime);
    };

    const themeObserver = new MutationObserver(() => {
      const root = document.documentElement;
      targetDark = root.classList.contains("dark") ? 1 : 0;
      const nextLite = root.dataset.perfTier === "lite" || window.innerWidth < 768;
      if (nextLite !== isLite) {
        isLite = nextLite;
        pressIters = isLite ? 8 : 14;
        syncSizeAndDraw();
      }
      // Snap immediately during atomic View Transition so old & new root snapshots match cleanly
      if (root.classList.contains("theme-instant")) {
        currentDark = targetDark;
        renderDisplay(elapsedTime);
        if (isBackdrop) {
          veilSubscribers.forEach((fn) => fn(currentDark > 0.5, isLite));
        }
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-perf-tier"],
    });

    let isOffscreen = false;
    let isTabHidden = document.hidden;

    const onVisibility = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener("visibilitychange", onVisibility);

    let io: IntersectionObserver | null = null;
    if (!isPreloader && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          isOffscreen = !(entries[0]?.isIntersecting ?? true);
        },
        { rootMargin: "120px 0px" }
      );
      io.observe(canvas);
    }

    let cssW = 1;
    let cssH = 1;
    let elapsedTime = 0;

    const renderDisplay = (timeSec: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.BLEND);

      gl.useProgram(progDisplay);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, disp.a.tex);
      gl.uniform1i(gl.getUniformLocation(progDisplay, "uDisp"), 0);
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uTime"), reducedMotion ? 0 : timeSec);
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uAspect"), cssW / Math.max(1, cssH));
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uDark"), currentDark);
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uVeil"), 0.0);
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uSeed"), 3.7);
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uDrift"), 0.078);
      gl.uniform2f(gl.getUniformLocation(progDisplay, "uGridTexel"), texel, texel);
      gl.uniform2f(gl.getUniformLocation(progDisplay, "uPtr"), ptrSpringX.x, ptrSpringY.x);
      gl.uniform1f(gl.getUniformLocation(progDisplay, "uHover"), hoverSpring.x);
      gl.uniform2f(gl.getUniformLocation(progDisplay, "uParallax"), parSpringX.x, parSpringY.x);
      drawQuad(progDisplay);
    };

    if (isBackdrop) {
      sharedBackdropCanvas = canvas;
    }
    syncSizeAndDraw();
    if (isBackdrop) {
      veilSubscribers.forEach((fn) => fn(currentDark > 0.5, isLite));
    }
    setReady(true);

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncSizeAndDraw) : null;
    ro?.observe(canvas);
    window.addEventListener("resize", syncSizeAndDraw, { passive: true });

    const handlePointer = (clientX: number, clientY: number, target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (el?.closest?.("header, .duds-pill-nav, .glass-tab-bar, .wpa-side, .wpa-drawer")) {
        fx = -1;
        fy = -1;
        hoverTarget = 0;
        return;
      }

      const rect = canvas.getBoundingClientRect();
      if (
        rect.width <= 1 ||
        rect.height <= 1 ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        fx = -1;
        fy = -1;
        hoverTarget = 0;
        return;
      }

      const x = (clientX - rect.left) / rect.width;
      const y = 1.0 - (clientY - rect.top) / rect.height;

      ptrTargetX = x;
      ptrTargetY = y;
      hoverTarget = 1;
      lastPointerAt = performance.now();

      if (fx < 0 || fy < 0) {
        fx = x;
        fy = y;
        ptrSpringX.x = x;
        ptrSpringY.x = y;
        splatQueue.push({ x, y, fx: 0, fy: 0, wake: 0.38 });
        quietTime = 0;
        return;
      }

      const dx = x - fx;
      const dy = y - fy;
      fx = x;
      fy = y;

      if (dx === 0 && dy === 0) return;

      const dist = Math.hypot(dx, dy);
      const steps = Math.min(4, Math.max(1, Math.ceil(dist / 0.025)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const stepDx = dx / steps;
        const stepDy = dy / steps;
        splatQueue.push({
          x: x - dx * (1 - t),
          y: y - dy * (1 - t),
          fx: Math.max(-320, Math.min(320, stepDx * FORCE)),
          fy: Math.max(-320, Math.min(320, stepDy * FORCE)),
          wake: Math.min(0.95, Math.hypot(stepDx, stepDy) * 28.0 + 0.08),
        });
      }

      if (splatQueue.length > 32) {
        splatQueue.splice(0, splatQueue.length - 32);
      }
      quietTime = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      handlePointer(e.clientX, e.clientY, e.target);
    };

    const onPointerDown = (e: PointerEvent) => {
      handlePointer(e.clientX, e.clientY, e.target);
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("header, .duds-pill-nav, .glass-tab-bar, .wpa-side, .wpa-drawer")) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (
        rect.width <= 1 ||
        rect.height <= 1 ||
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        return;
      }
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1.0 - (e.clientY - rect.top) / rect.height;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const rx = Math.cos(ang);
        const ry = Math.sin(ang);
        splatQueue.push({
          x: Math.max(0.01, Math.min(0.99, x + rx * 0.012)),
          y: Math.max(0.01, Math.min(0.99, y + ry * 0.012)),
          fx: (rx - ry * 0.45) * 68,
          fy: (ry + rx * 0.45) * 68,
          wake: 0.42,
        });
      }
      if (splatQueue.length > 32) {
        splatQueue.splice(0, splatQueue.length - 32);
      }
      quietTime = 0;
    };

    const onPointerLeave = () => {
      fx = -1;
      fy = -1;
      hoverTarget = 0;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("blur", onPointerLeave);

    splatQueue.push({ x: 0.35, y: 0.54, fx: 24, fy: 14, wake: 0.25 });
    splatQueue.push({ x: 0.65, y: 0.46, fx: -22, fy: 16, wake: 0.25 });

    const stepFluid = (dt: number) => {
      const aspect = cssW / Math.max(1, cssH);
      const k = dt * 60;

      gl.viewport(0, 0, gridSize, gridSize);
      gl.disable(gl.BLEND);

      if (splatQueue.length > 0) {
        gl.useProgram(progSplat);
        gl.uniform2f(gl.getUniformLocation(progSplat, "uTexel"), texel, texel);
        gl.uniform1f(gl.getUniformLocation(progSplat, "uAspect"), aspect);
        gl.uniform1f(gl.getUniformLocation(progSplat, "uRadius"), SPLAT_RADIUS);
        gl.uniform1i(gl.getUniformLocation(progSplat, "uTarget"), 0);

        for (let i = 0; i < splatQueue.length; i++) {
          const s = splatQueue[i];
          gl.bindFramebuffer(gl.FRAMEBUFFER, vel.b.fbo);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
          gl.uniform2f(gl.getUniformLocation(progSplat, "uPoint"), s.x, s.y);
          gl.uniform3f(gl.getUniformLocation(progSplat, "uColor"), s.fx, s.fy, s.wake);
          drawQuad(progSplat);
          vel.swap();
        }
        splatQueue.length = 0;
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, curlRT.fbo);
      gl.useProgram(progCurl);
      gl.uniform2f(gl.getUniformLocation(progCurl, "uTexel"), texel, texel);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
      gl.uniform1i(gl.getUniformLocation(progCurl, "uVelocity"), 0);
      drawQuad(progCurl);

      gl.bindFramebuffer(gl.FRAMEBUFFER, vel.b.fbo);
      gl.useProgram(progVort);
      gl.uniform2f(gl.getUniformLocation(progVort, "uTexel"), texel, texel);
      gl.uniform1f(gl.getUniformLocation(progVort, "uStrength"), 5.0);
      gl.uniform1f(gl.getUniformLocation(progVort, "uDt"), dt);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
      gl.uniform1i(gl.getUniformLocation(progVort, "uVelocity"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, curlRT.tex);
      gl.uniform1i(gl.getUniformLocation(progVort, "uCurl"), 1);
      drawQuad(progVort);
      vel.swap();

      gl.bindFramebuffer(gl.FRAMEBUFFER, divRT.fbo);
      gl.useProgram(progDiv);
      gl.uniform2f(gl.getUniformLocation(progDiv, "uTexel"), texel, texel);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
      gl.uniform1i(gl.getUniformLocation(progDiv, "uVelocity"), 0);
      drawQuad(progDiv);

      gl.bindFramebuffer(gl.FRAMEBUFFER, press.a.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(progPress);
      gl.uniform2f(gl.getUniformLocation(progPress, "uTexel"), texel, texel);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, divRT.tex);
      gl.uniform1i(gl.getUniformLocation(progPress, "uDivergence"), 1);
      gl.uniform1i(gl.getUniformLocation(progPress, "uPressure"), 0);
      for (let i = 0; i < pressIters; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, press.b.fbo);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, press.a.tex);
        drawQuad(progPress);
        press.swap();
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, vel.b.fbo);
      gl.useProgram(progGrad);
      gl.uniform2f(gl.getUniformLocation(progGrad, "uTexel"), texel, texel);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, press.a.tex);
      gl.uniform1i(gl.getUniformLocation(progGrad, "uPressure"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
      gl.uniform1i(gl.getUniformLocation(progGrad, "uVelocity"), 1);
      drawQuad(progGrad);
      vel.swap();

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);

      gl.bindFramebuffer(gl.FRAMEBUFFER, vel.b.fbo);
      gl.useProgram(progAdvect);
      gl.uniform2f(gl.getUniformLocation(progAdvect, "uTexel"), texel, texel);
      gl.uniform1f(gl.getUniformLocation(progAdvect, "uDt"), dt);
      gl.uniform1f(gl.getUniformLocation(progAdvect, "uDiss"), Math.pow(0.975, k));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
      gl.uniform1i(gl.getUniformLocation(progAdvect, "uVelocity"), 0);
      gl.uniform1i(gl.getUniformLocation(progAdvect, "uSource"), 0);
      drawQuad(progAdvect);
      vel.swap();

      gl.bindFramebuffer(gl.FRAMEBUFFER, disp.b.fbo);
      gl.useProgram(progDisp);
      gl.uniform2f(gl.getUniformLocation(progDisp, "uTexel"), texel, texel);
      gl.uniform1f(gl.getUniformLocation(progDisp, "uDt"), dt);
      gl.uniform1f(gl.getUniformLocation(progDisp, "uRelax"), Math.pow(0.982, k));
      gl.uniform1f(gl.getUniformLocation(progDisp, "uWakeRelax"), Math.pow(0.966, k));
      gl.uniform1f(gl.getUniformLocation(progDisp, "uGain"), 1.42);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, vel.a.tex);
      gl.uniform1i(gl.getUniformLocation(progDisp, "uVelocity"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, disp.a.tex);
      gl.uniform1i(gl.getUniformLocation(progDisp, "uDisp"), 1);
      drawQuad(progDisp);
      disp.swap();

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
    };

    if (isPreloader) {
      stepFluid(0.016);
      stepFluid(0.016);
      renderDisplay(0.35);
    } else {
      renderDisplay(0);
    }

    let rafId = 0;
    const startTime = performance.now();
    let lastTime = startTime;
    let lastLiteRender = 0;

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (isOffscreen || isTabHidden) {
        lastTime = now;
        return;
      }

      // On lite tier or after settled idle drift, throttle ambient frames to save GPU/CPU fill-rate
      const pointerActive = hoverTarget > 0.05 || splatQueue.length > 0 || quietTime < 2.2;
      if (!pointerActive && (isLite || quietTime > 6.5)) {
        const minIdleMs = isLite ? 32 : 55;
        if (now - lastLiteRender < minIdleMs) {
          return;
        }
      }
      lastLiteRender = now;

      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      elapsedTime = (now - startTime) * 0.001;

      if (document.documentElement.classList.contains("theme-instant")) {
        currentDark = targetDark;
      } else {
        currentDark += (targetDark - currentDark) * Math.min(1, dt * 8);
      }

      stepSpring(ptrSpringX, ptrTargetX, 7.0, dt);
      stepSpring(ptrSpringY, ptrTargetY, 7.0, dt);
      stepSpring(hoverSpring, hoverTarget, 4.0, dt);

      const idlePointer = now - lastPointerAt > 4000;
      const tx = idlePointer
        ? Math.sin(elapsedTime * 0.12) * 0.55 + 0.12
        : (ptrTargetX - 0.5) * 2.0;
      const ty = idlePointer
        ? Math.sin(elapsedTime * 0.075 + 1.3) * 0.35
        : (ptrTargetY - 0.5) * 2.0;

      stepSpring(parSpringX, reducedMotion ? 0 : tx * 0.10, 1.2, dt);
      stepSpring(parSpringY, reducedMotion ? 0 : ty * 0.06, 1.2, dt);

      if (hoverTarget > 0.5 && splatQueue.length === 0) {
        const microAng = elapsedTime * 1.5;
        splatQueue.push({
          x: ptrSpringX.x,
          y: ptrSpringY.x,
          fx: Math.cos(microAng) * 4.8,
          fy: Math.sin(microAng) * 4.8,
          wake: 0.045,
        });
        quietTime = 0;
      }

      quietTime += dt;
      if (quietTime <= 6.0 || splatQueue.length > 0) {
        stepFluid(dt);
      }

      renderDisplay(elapsedTime);
      if (isBackdrop) {
        veilSubscribers.forEach((fn) => fn(currentDark > 0.5, isLite));
      }
    };

    rafId = requestAnimationFrame(loop);

    teardownWebGL = () => {
      cancelAnimationFrame(rafId);
      if (isBackdrop && sharedBackdropCanvas === canvas) {
        sharedBackdropCanvas = null;
      }
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      io?.disconnect();
      ro?.disconnect();
      window.removeEventListener("resize", syncSizeAndDraw);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);

      [vel.a, vel.b, press.a, press.b, disp.a, disp.b, curlRT, divRT].forEach((rt) => {
        gl.deleteFramebuffer(rt.fbo);
        gl.deleteTexture(rt.tex);
      });
      if (quadBuf) gl.deleteBuffer(quadBuf);
      [
        progSplat,
        progCurl,
        progVort,
        progDiv,
        progPress,
        progGrad,
        progAdvect,
        progDisp,
        progDisplay,
      ].forEach((p) => gl.deleteProgram(p));
      if (isPreloader) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
    }; // end bootWebGL

    let bootFrameId = 0;
    let bootDelayTimer: ReturnType<typeof setTimeout> | null = null;
    let loadHandler: (() => void) | null = null;

    const scheduleIdleBoot = () => {
      if (disposed) return;
      bootDelayTimer = setTimeout(() => {
        if (disposed) return;
        const winIdle = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (id: number) => void;
        };
        if (typeof winIdle.requestIdleCallback === "function") {
          idleHandle = winIdle.requestIdleCallback(() => bootWebGL(), { timeout: 1800 });
        } else {
          bootFrameId = requestAnimationFrame(bootWebGL);
        }
      }, 900);
    };

    if (isPreloader) {
      bootWebGL();
    } else if (document.readyState === "complete") {
      scheduleIdleBoot();
    } else {
      loadHandler = () => {
        scheduleIdleBoot();
      };
      window.addEventListener("load", loadHandler, { once: true });
    }

    return () => {
      disposed = true;
      if (loadHandler) window.removeEventListener("load", loadHandler);
      if (bootDelayTimer) clearTimeout(bootDelayTimer);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (idleHandle !== null) {
        const winIdle = window as Window & { cancelIdleCallback?: (id: number) => void };
        winIdle.cancelIdleCallback?.(idleHandle);
      }
      if (bootFrameId) cancelAnimationFrame(bootFrameId);
      teardownWebGL?.();
    };
  }, [isVeil, isBackdrop, isPreloader]);

  if (!supported) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`absolute inset-0 w-full h-full pointer-events-none select-none ${
        isPreloader
          ? "opacity-100"
          : `transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`
      } ${
        isVeil
          ? "z-20 blur-[3px] sm:blur-[5px]"
          : "z-[2] blur-[4px] sm:blur-[6px]"
      }`}
    />
  );
}
