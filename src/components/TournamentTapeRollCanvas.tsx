"use client";

import React, { useEffect, useRef, useState } from "react";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";
import { isSoftwareOrLowTierRenderer, shouldSkipHeavyWebGL } from "@/lib/perfTier";

export interface TapeRollItem {
  id: string;
  title: string;
  imageUrl?: string;
}

export interface OilyTrailNode {
  x: number;
  y: number;
  strength: number;
  radius: number;
}

interface TournamentTapeRollCanvasProps {
  items: TapeRollItem[];
  cardW: number;
  cardH: number;
  stageW: number;
  stageH: number;
  offsetRef: React.MutableRefObject<number>;
  velocityRef: React.MutableRefObject<number>;
  pullRef: React.MutableRefObject<number>;
  orbitXRef: React.MutableRefObject<number>;
  orbitYRef: React.MutableRefObject<number>;
  filterBlur: number;
  sideCurveMode?: "flare" | "shrink";
  preserveAspect?: boolean;
  oilyTrailRef?: React.MutableRefObject<OilyTrailNode[]>;
  onFallbackNeeded?: () => void;
  onReady?: () => void;
}

interface CachedPosterEntry {
  source: HTMLImageElement | HTMLCanvasElement;
  aspect: number;
  version: number;
  loading: boolean;
}

const posterCache = new Map<string, CachedPosterEntry>();
const posterLoadListeners = new Set<() => void>();

function resolveSameOriginImageUrl(rawUrl?: string, stageW = 640): string {
  const url = (rawUrl || "/images/bds-default-cover.jpg").trim();
  if (!url) return "/images/bds-default-cover.jpg";
  if (canOptimizeWithNextImage(url)) {
    const targetW = stageW < 640 ? 640 : 1024;
    return `/_next/image?url=${encodeURIComponent(url)}&w=${targetW}&q=75`;
  }
  return url;
}

function createPlaceholderCanvas(title: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 400;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const grad = ctx.createLinearGradient(0, 0, 640, 400);
  grad.addColorStop(0, "#0B2545");
  grad.addColorStop(0.55, "#19376D");
  grad.addColorStop(1, "#293581");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 400);

  const glow = ctx.createRadialGradient(500, 90, 10, 500, 90, 260);
  glow.addColorStop(0, "rgba(150, 204, 222, 0.28)");
  glow.addColorStop(1, "rgba(150, 204, 222, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 640, 400);

  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.font = "bold 26px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = (title || "Bangladesh Debaters Society").slice(0, 42);
  ctx.fillText(label, 320, 200, 560);

  return c;
}

function getOrLoadPoster(rawUrl: string | undefined, title: string, stageW = 640): CachedPosterEntry {
  const resolvedUrl = resolveSameOriginImageUrl(rawUrl, stageW);
  const key = `${resolvedUrl}::${title}`;
  const existing = posterCache.get(key);
  if (existing) return existing;

  const placeholder = createPlaceholderCanvas(title);
  const entry: CachedPosterEntry = {
    source: placeholder,
    aspect: 640 / 400,
    version: 1,
    loading: true,
  };
  posterCache.set(key, entry);

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.onload = () => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      entry.source = img;
      entry.aspect = img.naturalWidth / img.naturalHeight;
      entry.version += 1;
      entry.loading = false;
      posterLoadListeners.forEach((fn) => fn());
    }
  };
  img.onerror = () => {
    if (rawUrl && rawUrl !== "/images/bds-default-cover.jpg") {
      const fallbackImg = new Image();
      fallbackImg.crossOrigin = "anonymous";
      fallbackImg.onload = () => {
        if (fallbackImg.naturalWidth > 0 && fallbackImg.naturalHeight > 0) {
          entry.source = fallbackImg;
          entry.aspect = fallbackImg.naturalWidth / fallbackImg.naturalHeight;
          entry.version += 1;
          posterLoadListeners.forEach((fn) => fn());
        }
        entry.loading = false;
      };
      fallbackImg.onerror = () => {
        entry.loading = false;
      };
      fallbackImg.src = "/images/bds-default-cover.jpg";
    } else {
      entry.loading = false;
    }
  };
  img.src = resolvedUrl;

  return entry;
}

const PASS1_VS = `
attribute vec2 aUv;
uniform float uRel;
uniform float uAbsRel;
uniform float uStepX;
uniform float uCardW;
uniform float uCardH;
uniform float uStageW;
uniform float uStageH;
uniform float uCamDist;
uniform float uDrumRadius;
uniform float uPullZ;
uniform float uSqueeze;
uniform float uYaw;
uniform float uPitch;
uniform float uCurveDir;

varying vec2 vUv;
varying float vTheta;

void main() {
  vUv = aUv;
  float linearX = uRel * uStepX + (aUv.x - 0.5) * uCardW;
  float linearY = (aUv.y - 0.5) * uCardH * (1.0 - uSqueeze * 0.6);

  // Keep the focused center card 100% flat across mobile, tablet, and desktop;
  // smoothly wrap neighboring cards onto the concave or convex film-tape cylinder
  float flatHalf = uCardW * 0.50;
  float wrapDist = max(0.0, abs(linearX) - flatHalf);
  float theta = sign(linearX) * clamp(wrapDist / uDrumRadius, 0.0, 1.24);
  vTheta = theta;

  float bend = 1.0 - cos(theta);
  float vx = clamp(linearX, -flatHalf, flatHalf) + uDrumRadius * sin(theta);
  float vz = uCurveDir >= 0.0
    ? uDrumRadius * bend * 0.44 - uPullZ
    : -uDrumRadius * bend * 1.18 - uPullZ;
  float vy = linearY * (1.0 - max(0.0, -uCurveDir) * pow(bend, 0.90) * 0.50);

  // Apply 3D hover/gyro orbit gently, strongest on center hero
  float orbitWeight = 1.0 - smoothstep(0.0, 0.9, abs(theta));
  float yaw = uYaw * (0.35 + 0.65 * orbitWeight);
  float pitch = uPitch * (0.35 + 0.65 * orbitWeight);

  float cy = cos(yaw);
  float sy = sin(yaw);
  float rx = vx * cy + vz * sy;
  float rz1 = -vx * sy + vz * cy;

  float cp = cos(pitch);
  float sp = sin(pitch);
  float ry = vy * cp - rz1 * sp;
  float rz = vy * sp + rz1 * cp;

  // Subtle coupled corner-to-corner roll when tilting diagonally
  float roll = yaw * pitch * 1.15;
  float cr = cos(roll);
  float sr = sin(roll);
  float fx = rx * cr - ry * sr;
  float fy = rx * sr + ry * cr;

  float perspDist = uCamDist * (uCurveDir < 0.0 ? 0.86 : 1.0);
  float depth = max(120.0, perspDist - rz);
  float ndcX = (fx * perspDist / depth) / (uStageW * 0.5);
  float ndcY = (fy * perspDist / depth) / (uStageH * 0.5);

  gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
}
`;

const PASS1_FS = `
precision highp float;

varying vec2 vUv;
varying float vTheta;

uniform sampler2D uTex;
uniform float uTexAspect;
uniform float uCardAspect;
uniform float uCardW;
uniform float uCardH;
uniform float uRadiusPx;
uniform float uAbsRel;
uniform float uNoCenterZoom;
uniform float uSheenEnabled;
uniform float uTiltMag;
uniform float uSheenYaw;

void main() {
  vec2 coverUv = vUv;
  if (uTexAspect > uCardAspect) {
    float s = uCardAspect / uTexAspect;
    coverUv.x = (vUv.x - 0.5) * s + 0.5;
  } else {
    float s = uTexAspect / uCardAspect;
    coverUv.y = (vUv.y - 0.5) * s + 0.5;
  }

  float absT = abs(vTheta);
  float zoom = (uNoCenterZoom > 0.5 ? 1.0 : 1.015) + absT * 0.04;
  coverUv = (coverUv - 0.5) / zoom + 0.5;

  vec2 halfSize = vec2(uCardW, uCardH) * 0.5;
  vec2 p = (vUv - 0.5) * vec2(uCardW, uCardH);
  vec2 q = abs(p) - (halfSize - vec2(uRadiusPx));
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadiusPx;

  // Soften outer card perimeter progressively so blurred flanking cards dissolve into background
  float edgeSoft = 0.9 + smoothstep(0.25, 1.4, uAbsRel) * 3.5;
  float mask = 1.0 - smoothstep(-edgeSoft, edgeSoft * 0.65, dist);
  if (mask <= 0.002) discard;

  vec4 tex = texture2D(uTex, clamp(coverUv, 0.002, 0.998));
  vec3 col = tex.rgb;

  // Curved film-tape specular sheen along the cylindrical bend
  float foldSheen = pow(max(0.0, cos(vTheta * 1.9 - 0.5)), 5.0) * smoothstep(0.08, 0.78, absT) * 0.16;
  col += vec3(0.86, 0.93, 1.0) * foldSheen;

  // Crisp 1px inner border on focused center card, fading out on blurred side cards
  float centerWeight = 1.0 - smoothstep(0.15, 0.85, uAbsRel);
  float rim = smoothstep(-2.0, -0.6, dist) * (1.0 - smoothstep(-0.6, 0.7, dist)) * centerWeight;
  col = mix(col, vec3(0.90, 0.95, 1.0), rim * 0.24);

  if (uSheenEnabled > 0.5 && uTiltMag > 0.04) {
    float tiltWeight = smoothstep(0.06, 0.35, uTiltMag);
    float diagBand = abs((vUv.x * 0.78 + vUv.y * 0.62) - (0.72 - uSheenYaw * 1.6));
    float diagSheen = smoothstep(0.38, 0.0, diagBand) * 0.22 * centerWeight * tiltWeight;
    col += vec3(0.96, 0.98, 1.0) * diagSheen;
  }

  float slotFade = 1.0 - smoothstep(1.9, 3.1, uAbsRel);
  float thetaFade = 1.0 - smoothstep(1.02, 1.24, absT);
  float a = mask * tex.a * slotFade * thetaFade;
  gl_FragColor = vec4(col * a, a);
}
`;

const PASS2_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const PASS2_FS = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uScene;
uniform vec2 uResolution;
uniform float uTime;
uniform float uVelocity;
uniform float uOffset;
uniform float uFilterBlur;
uniform float uCenterFlatNorm;
uniform float uMaxFlare;
uniform float uCurveDir;
uniform vec4 uTrail0;
uniform vec4 uTrail1;
uniform vec4 uTrail2;
uniform vec4 uTrail3;
uniform vec4 uTrail4;
uniform vec4 uTrail5;
uniform float uTrailAny;
uniform float uStageAspect;

float smokeHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float smokeNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(smokeHash(i + vec2(0.0, 0.0)), smokeHash(i + vec2(1.0, 0.0)), u.x),
    mix(smokeHash(i + vec2(0.0, 1.0)), smokeHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float smokeFbm(vec2 p) {
  float v = 0.0;
  float a = 0.6;
  for (int i = 0; i < 2; i++) {
    v += a * smokeNoise(p);
    p = p * 2.04 + vec2(1.7, 9.2);
    a *= 0.4;
  }
  return v;
}

bool inOilBound(vec2 uv, vec4 node, float aspect) {
  if (node.z <= 0.005) return false;
  vec2 tp = uv - node.xy;
  tp.x *= max(0.5, aspect);
  float bound = node.w * 1.48;
  return dot(tp, tp) <= bound * bound;
}

float evalOilNode(vec2 uv, vec4 node, float aspect, vec2 warp, float edgeNoise) {
  if (node.z <= 0.005) return 0.0;
  vec2 tp = uv - node.xy;
  tp.x *= max(0.5, aspect);
  float bound = node.w * 1.48;
  if (dot(tp, tp) > bound * bound) return 0.0;
  vec2 warped = tp + warp * (node.w * 0.88);
  float dist = length(warped) + (edgeNoise - 0.5) * (node.w * 0.48);
  return smoothstep(node.w, node.w * 0.18, dist) * clamp(node.z, 0.0, 1.0);
}

vec4 sampleScene(vec2 uv) {
  if (uv.x <= 0.001 || uv.x >= 0.999 || uv.y <= 0.001 || uv.y >= 0.999) {
    return vec4(0.0);
  }
  return texture2D(uScene, uv);
}

void main() {
  vec2 d = vUv - vec2(0.5);
  float ax = abs(d.x) * 2.0;

  // Center card region (uCenterFlatNorm) stays 100% flat & sharp on mobile, tablet, and PC.
  // Flanking left & right regions curve outward (flare) or inward (shrink) and pick up progressive optical blur + water shimmer.
  float sideT = clamp((ax - uCenterFlatNorm) / max(0.16, 1.0 - uCenterFlatNorm), 0.0, 1.0);
  float e = pow(sideT, 1.65);
  float m = uCurveDir >= 0.0
    ? (1.0 + uMaxFlare * e)
    : (1.0 / (1.0 + uMaxFlare * 1.15 * e));

  float motion = min(abs(uVelocity) * 0.35, 1.0);

  // Liquid water-reflection ripples along curved left & right folds
  float w1 = sin(vUv.y * 26.0 - uTime * 2.2 + d.x * 14.0);
  float w2 = cos(vUv.y * 50.0 + uTime * 3.0 - uOffset * 4.2);
  float waterX = (w1 * 0.65 + w2 * 0.35) * e * (0.0062 + motion * 0.005);
  float waterY = (cos(vUv.y * 22.0 + uTime * 1.9) * 0.6 + sin(vUv.y * 44.0 - uTime * 2.6) * 0.4) * e * (0.0085 + motion * 0.0055);

  float oilField = 0.0;
  float oilRim = 0.0;
  float oilWisp = 0.0;
  vec2 swirlVec = vec2(0.0);
  if (uTrailAny > 0.5) {
    bool nearTrail =
      inOilBound(vUv, uTrail0, uStageAspect) ||
      inOilBound(vUv, uTrail1, uStageAspect) ||
      inOilBound(vUv, uTrail2, uStageAspect) ||
      inOilBound(vUv, uTrail3, uStageAspect) ||
      inOilBound(vUv, uTrail4, uStageAspect) ||
      inOilBound(vUv, uTrail5, uStageAspect);

    if (nearTrail) {
      vec2 sp = vUv * vec2(max(0.5, uStageAspect), 1.0);
      float w1 = smokeFbm(sp * 5.2 + vec2(uTime * 0.35, -uTime * 0.28));
      float w2 = smokeFbm(sp * 8.2 - vec2(uTime * 0.25, uTime * 0.44) + vec2(w1 * 1.3));
      float edgeNoise = smokeFbm(sp * 11.5 - vec2(uTime * 0.18, uTime * 0.25));
      vec2 warp = vec2(w1 - 0.5, w2 - 0.5);
      oilWisp = w1;
      float f0 = evalOilNode(vUv, uTrail0, uStageAspect, warp, edgeNoise);
      float f1 = evalOilNode(vUv, uTrail1, uStageAspect, warp, edgeNoise);
      float f2 = evalOilNode(vUv, uTrail2, uStageAspect, warp, edgeNoise);
      float f3 = evalOilNode(vUv, uTrail3, uStageAspect, warp, edgeNoise);
      float f4 = evalOilNode(vUv, uTrail4, uStageAspect, warp, edgeNoise);
      float f5 = evalOilNode(vUv, uTrail5, uStageAspect, warp, edgeNoise);
      float maxF = max(max(f0, f1), max(max(f2, f3), max(f4, f5)));
      float sumF = f0 + f1 + f2 + f3 + f4 + f5;
      oilField = clamp(maxF + (sumF - maxF) * 0.25, 0.0, 1.0);
      oilRim = oilField * (1.0 - oilField) * 4.0;
      vec2 tp0 = (vUv - uTrail0.xy) * vec2(max(0.5, uStageAspect), 1.0);
      swirlVec = vec2(-tp0.y, tp0.x) * (w2 - 0.45);
    }
  }

  vec2 wd = d + vec2(waterX, waterY) + swirlVec * oilRim * 0.016;

  // Vibrant RGB chromatic dispersion along curved tape edges
  float ca = e * (0.032 + motion * 0.015) + oilRim * 0.014;
  vec2 uvR = vec2(0.5 + wd.x * (1.0 - ca * 0.52), 0.5 + wd.y / (m * (1.0 + ca)));
  vec2 uvG = vec2(0.5 + wd.x,                     0.5 + wd.y / m);
  vec2 uvB = vec2(0.5 + wd.x * (1.0 + ca * 0.52), 0.5 + wd.y / (m * (1.0 - ca)));

  // Immediate gentle depth-of-field blur on the left & right flanking slides;
  // water-drop B&W interior stays crystal clear with blur only on its outer rim
  float neighborBlur = smoothstep(0.0, 0.12, sideT) * 2.8;
  float rollBlur = pow(sideT, 1.35) * 9.5 + sideT * motion * 4.5;
  float blurPx = neighborBlur + rollBlur + uFilterBlur * 6.5 + oilRim * 2.8;

  // Smooth multi-directional feather so blur dissolves seamlessly into page background with zero frame cut-off
  float vFeather = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
  float hFeather = mix(1.0, smoothstep(0.0, 0.09, vUv.x) * smoothstep(1.0, 0.91, vUv.x), 0.92);
  float stageFeather = vFeather * hFeather;

  if (blurPx < 0.22 && ca < 0.0008 && oilField <= 0.005) {
    vec4 c = sampleScene(uvG);
    gl_FragColor = c * stageFeather;
    return;
  }

  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec2 rad = texel * blurPx * vec2(1.0 + motion * 0.4, 1.0);

  vec4 accR = vec4(0.0);
  vec4 accG = vec4(0.0);
  vec4 accB = vec4(0.0);

  // 8-tap Golden-Angle Vogel Disk on G + 4-tap on R/B (16 fetches/px vs 48)
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 8.0);
    float ang = fi * 2.39996323;
    vec2 off = vec2(cos(ang), sin(ang)) * r * rad;
    accG += sampleScene(uvG + off);
    if (i < 4) {
      float r4 = sqrt((fi + 0.5) / 4.0);
      vec2 off4 = vec2(cos(ang), sin(ang)) * r4 * rad;
      accR += sampleScene(uvR + off4);
      accB += sampleScene(uvB + off4);
    }
  }
  accR /= 4.0;
  accG /= 8.0;
  accB /= 4.0;

  vec3 premul = vec3(accR.r, accG.g, accB.b);
  float outA = max(max(accR.a, accG.a), accB.a);
  if (outA <= 0.001 || stageFeather <= 0.001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 straight = clamp(premul / outA, 0.0, 1.0);

  // Vibrant color saturation boost on curved left & right film folds
  float luma = dot(straight, vec3(0.299, 0.587, 0.114));
  straight = clamp(mix(vec3(luma), straight, 1.0 + 0.48 * e), 0.0, 1.0);

  // Water caustic reflection glint across curved outer fold
  float causticWave = sin(vUv.y * 24.0 - uTime * 2.4 + ax * 11.0) * 0.5 + 0.5;
  float caustic = pow(causticWave, 5.0) * e * 0.18;
  straight = clamp(straight + vec3(0.76, 0.90, 1.0) * caustic, 0.0, 1.0);

  // Subtle fine film grain strictly inside curved posters
  float grain = (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 97.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.055 * e;
  straight = clamp(straight + grain, 0.0, 1.0);

  // Continuous water-drop clear B&W discoloration trail (sharp interior, glossy rim reflection)
  if (oilField > 0.005) {
    float bwLuma = dot(straight, vec3(0.299, 0.587, 0.114));
    float bw = clamp((bwLuma - 0.5) * 1.12 + 0.5, 0.0, 1.0);
    vec3 bwCol = vec3(bw);
    float oilWave = sin(vUv.x * 22.0 + vUv.y * 16.0 - uTime * 3.2 + oilWisp * 5.0) * 0.5 + 0.5;
    float oilRefl = oilRim * 0.28 + pow(oilWave, 5.0) * oilField * 0.14;
    vec3 oilySurface = clamp(bwCol + vec3(0.88, 0.94, 1.0) * oilRefl, 0.0, 1.0);
    straight = mix(straight, oilySurface, smoothstep(0.08, 0.65, oilField));
  }

  float featheredA = clamp(outA * stageFeather, 0.0, 1.0);
  vec3 finalPremul = straight * featheredA;
  featheredA = max(featheredA, max(finalPremul.r, max(finalPremul.g, finalPremul.b)));
  gl_FragColor = vec4(finalPremul, clamp(featheredA, 0.0, 1.0));
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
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

function buildSubdividedGrid(segX: number, segY: number): Float32Array {
  const verts: number[] = [];
  for (let y = 0; y < segY; y++) {
    const v0 = y / segY;
    const v1 = (y + 1) / segY;
    for (let x = 0; x < segX; x++) {
      const u0 = x / segX;
      const u1 = (x + 1) / segX;
      verts.push(u0, v0, u1, v0, u0, v1);
      verts.push(u0, v1, u1, v0, u1, v1);
    }
  }
  return new Float32Array(verts);
}

const TAPE_SLOTS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

export default function TournamentTapeRollCanvas({
  items,
  cardW,
  cardH,
  stageW,
  stageH,
  offsetRef,
  velocityRef,
  pullRef,
  orbitXRef,
  orbitYRef,
  filterBlur,
  sideCurveMode = "flare",
  preserveAspect = false,
  oilyTrailRef,
  onFallbackNeeded,
  onReady,
}: TournamentTapeRollCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const propsRef = useRef({
    items,
    cardW,
    cardH,
    stageW,
    stageH,
    filterBlur,
    sideCurveMode,
    preserveAspect,
  });
  propsRef.current = {
    items,
    cardW,
    cardH,
    stageW,
    stageH,
    filterBlur,
    sideCurveMode,
    preserveAspect,
  };

  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    if (shouldSkipHeavyWebGL()) return;
    for (const item of items.slice(0, 5)) {
      getOrLoadPoster(item.imageUrl, item.title, stageW);
    }
  }, [items, stageW]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (shouldSkipHeavyWebGL()) {
      setWebglFailed(true);
      onFallbackNeeded?.();
      return;
    }

    let disposed = false;
    let bootRafId = 0;
    let teardownWebGL: (() => void) | null = null;
    let inView = false;
    let hasBooted = false;
    let startLoop: (() => void) | null = null;
    let stopLoop: (() => void) | null = null;

    const bootWebGL = () => {
      if (disposed || hasBooted) return;
      hasBooted = true;

    if (shouldSkipHeavyWebGL()) {
      setWebglFailed(true);
      onFallbackNeeded?.();
      return;
    }

    const gl = (canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      powerPreference: "high-performance",
    }) ||
      canvas.getContext("experimental-webgl", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
      })) as WebGLRenderingContext | null;

    if (!gl) {
      setWebglFailed(true);
      onFallbackNeeded?.();
      return;
    }

    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      const renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
      if (isSoftwareOrLowTierRenderer(renderer)) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        setWebglFailed(true);
        onFallbackNeeded?.();
        return;
      }
    }

    const prog1 = createProgram(gl, PASS1_VS, PASS1_FS);
    const prog2 = createProgram(gl, PASS2_VS, PASS2_FS);
    if (!prog1 || !prog2) {
      setWebglFailed(true);
      onFallbackNeeded?.();
      return;
    }

    const gridData = buildSubdividedGrid(24, 2);
    const gridVertexCount = gridData.length / 2;
    const gridBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
    gl.bufferData(gl.ARRAY_BUFFER, gridData, gl.STATIC_DRAW);

    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const p1Loc = {
      aUv: gl.getAttribLocation(prog1, "aUv"),
      uRel: gl.getUniformLocation(prog1, "uRel"),
      uAbsRel: gl.getUniformLocation(prog1, "uAbsRel"),
      uStepX: gl.getUniformLocation(prog1, "uStepX"),
      uCardW: gl.getUniformLocation(prog1, "uCardW"),
      uCardH: gl.getUniformLocation(prog1, "uCardH"),
      uStageW: gl.getUniformLocation(prog1, "uStageW"),
      uStageH: gl.getUniformLocation(prog1, "uStageH"),
      uCamDist: gl.getUniformLocation(prog1, "uCamDist"),
      uDrumRadius: gl.getUniformLocation(prog1, "uDrumRadius"),
      uPullZ: gl.getUniformLocation(prog1, "uPullZ"),
      uSqueeze: gl.getUniformLocation(prog1, "uSqueeze"),
      uYaw: gl.getUniformLocation(prog1, "uYaw"),
      uPitch: gl.getUniformLocation(prog1, "uPitch"),
      uCurveDir: gl.getUniformLocation(prog1, "uCurveDir"),
      uTex: gl.getUniformLocation(prog1, "uTex"),
      uTexAspect: gl.getUniformLocation(prog1, "uTexAspect"),
      uCardAspect: gl.getUniformLocation(prog1, "uCardAspect"),
      uRadiusPx: gl.getUniformLocation(prog1, "uRadiusPx"),
      uNoCenterZoom: gl.getUniformLocation(prog1, "uNoCenterZoom"),
      uSheenEnabled: gl.getUniformLocation(prog1, "uSheenEnabled"),
      uTiltMag: gl.getUniformLocation(prog1, "uTiltMag"),
      uSheenYaw: gl.getUniformLocation(prog1, "uSheenYaw"),
    };

    const p2Loc = {
      aPos: gl.getAttribLocation(prog2, "aPos"),
      uScene: gl.getUniformLocation(prog2, "uScene"),
      uResolution: gl.getUniformLocation(prog2, "uResolution"),
      uTime: gl.getUniformLocation(prog2, "uTime"),
      uVelocity: gl.getUniformLocation(prog2, "uVelocity"),
      uOffset: gl.getUniformLocation(prog2, "uOffset"),
      uFilterBlur: gl.getUniformLocation(prog2, "uFilterBlur"),
      uCenterFlatNorm: gl.getUniformLocation(prog2, "uCenterFlatNorm"),
      uMaxFlare: gl.getUniformLocation(prog2, "uMaxFlare"),
      uCurveDir: gl.getUniformLocation(prog2, "uCurveDir"),
      uTrail0: gl.getUniformLocation(prog2, "uTrail0"),
      uTrail1: gl.getUniformLocation(prog2, "uTrail1"),
      uTrail2: gl.getUniformLocation(prog2, "uTrail2"),
      uTrail3: gl.getUniformLocation(prog2, "uTrail3"),
      uTrail4: gl.getUniformLocation(prog2, "uTrail4"),
      uTrail5: gl.getUniformLocation(prog2, "uTrail5"),
      uTrailAny: gl.getUniformLocation(prog2, "uTrailAny"),
      uStageAspect: gl.getUniformLocation(prog2, "uStageAspect"),
    };

    const glTexMap = new Map<string, { tex: WebGLTexture; version: number; aspect: number }>();

    const getCardGlTexture = (item: TapeRollItem, targetStageW: number) => {
      const resolvedUrl = resolveSameOriginImageUrl(item.imageUrl, targetStageW);
      const key = `${resolvedUrl}::${item.title}`;
      const poster = getOrLoadPoster(item.imageUrl, item.title, targetStageW);
      let gpu = glTexMap.get(key);
      if (!gpu) {
        const tex = gl.createTexture();
        if (!tex) return null;
        gpu = { tex, version: -1, aspect: poster.aspect };
        glTexMap.set(key, gpu);
      }
      if (gpu.version !== poster.version) {
        gl.bindTexture(gl.TEXTURE_2D, gpu.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, poster.source);
        } catch {
          const fallbackCanvas = createPlaceholderCanvas(item.title);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fallbackCanvas);
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gpu.version = poster.version;
        gpu.aspect = poster.aspect;
      }
      return gpu;
    };

    let fbo: WebGLFramebuffer | null = null;
    let fboTex: WebGLTexture | null = null;
    let fboW = 0;
    let fboH = 0;

    const ensureFbo = (w: number, h: number) => {
      if (fbo && fboTex && fboW === w && fboH === h) return;
      if (fbo) gl.deleteFramebuffer(fbo);
      if (fboTex) gl.deleteTexture(fboTex);

      fboTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      fboW = w;
      fboH = h;
    };

    let rafId = 0;
    let readySignaled = false;
    const startTime = performance.now();
    let idleFrames = 0;
    let prevOffset = Number.NaN;
    let prevVel = Number.NaN;
    let prevPull = Number.NaN;
    let prevOrbitX = Number.NaN;
    let prevOrbitY = Number.NaN;
    let prevFilterBlur = Number.NaN;
    let prevBufW = 0;
    let prevBufH = 0;
    let prevAnyTrail = 0;
    let prevTexVerSum = -1;

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed || !inView || document.hidden) return;

      const {
        items: curItems,
        cardW: cW,
        cardH: cH,
        stageW: sW,
        stageH: sH,
        filterBlur: fBlur,
        sideCurveMode = "flare",
        preserveAspect = false,
      } = propsRef.current;
      const curveDir = sideCurveMode === "shrink" ? -1.0 : 1.0;

      const count = curItems.length;
      let shouldScheduleNext = false;
      if (count > 0 && sW > 0 && sH > 0) {
        const isLite = document.documentElement.dataset.perfTier === "lite";
        const dpr = isLite
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : Math.min(window.devicePixelRatio || 1, 1.85);
        const bufW = Math.max(2, Math.round(sW * dpr));
        const bufH = Math.max(2, Math.round(sH * dpr));

        const offset = offsetRef.current;
        const vel = velocityRef.current;
        const pull = pullRef.current;
        const orbitX = orbitXRef.current;
        const orbitY = orbitYRef.current;
        const baseIdx = Math.round(offset);
        const relSlots = count >= 3 ? TAPE_SLOTS : count === 2 ? [0, 1] : [0];

        const trail = oilyTrailRef?.current;
        let anyTrail = 0.0;
        if (trail) {
          for (let i = 0; i < 6; i++) {
            const tn = trail[i];
            if (tn && tn.strength > 0.005) {
              anyTrail = 1.0;
              break;
            }
          }
        }

        let texVerSum = 0;
        for (const sOff of relSlots) {
          const slotIdx = count >= 3 ? baseIdx + sOff : sOff;
          const itemIdx =
            count >= 3
              ? ((slotIdx % count) + count) % count
              : Math.max(0, Math.min(count - 1, slotIdx));
          const item = curItems[itemIdx];
          if (!item) continue;
          texVerSum += getOrLoadPoster(item.imageUrl, item.title, sW).version;
        }

        const dirty =
          idleFrames === 0 ||
          bufW !== prevBufW ||
          bufH !== prevBufH ||
          Math.abs(offset - prevOffset) > 1e-4 ||
          Math.abs(vel) > 0.001 ||
          Math.abs(vel - prevVel) > 1e-4 ||
          pull > 0.001 ||
          Math.abs(pull - prevPull) > 1e-4 ||
          Math.abs(orbitX - prevOrbitX) > 1e-4 ||
          Math.abs(orbitY - prevOrbitY) > 1e-4 ||
          Math.abs(fBlur - prevFilterBlur) > 1e-4 ||
          anyTrail > 0 ||
          anyTrail !== prevAnyTrail ||
          texVerSum !== prevTexVerSum;

        if (dirty || !readySignaled) {
          idleFrames = dirty ? 1 : idleFrames + 1;
          prevOffset = offset;
          prevVel = vel;
          prevPull = pull;
          prevOrbitX = orbitX;
          prevOrbitY = orbitY;
          prevFilterBlur = fBlur;
          prevBufW = bufW;
          prevBufH = bufH;
          prevAnyTrail = anyTrail;
          prevTexVerSum = texVerSum;

          if (canvas.width !== bufW || canvas.height !== bufH) {
            canvas.width = bufW;
            canvas.height = bufH;
          }
          ensureFbo(bufW, bufH);

          const camDist = sH * 1.12;
          const gap =
            sideCurveMode === "shrink"
              ? sW >= 1024
                ? 26
                : sW >= 640
                ? 22
                : 18
              : sW >= 1024
              ? 26
              : sW >= 640
              ? 18
              : 14;
          const stepX = cW + gap;
          const drumRadius = Math.max(sW * 0.54, cW * 1.65);
          const pullZ = pull * camDist * 0.34;
          const squeeze = Math.min(0.055, Math.abs(vel) * 0.016);
          const yaw = orbitX * (sideCurveMode === "shrink" ? 0.52 : 0.095);
          const pitch = orbitY * (sideCurveMode === "shrink" ? -0.44 : -0.06);
          const tiltMag = Math.min(1, Math.hypot(orbitX, orbitY));

          // PASS 1: Render flat center hero + curved cylindrical flanking strip into transparent FBO
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          gl.viewport(0, 0, bufW, bufH);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

          gl.useProgram(prog1);
          gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
          gl.enableVertexAttribArray(p1Loc.aUv);
          gl.vertexAttribPointer(p1Loc.aUv, 2, gl.FLOAT, false, 0, 0);

          gl.uniform1f(p1Loc.uStepX, stepX);
          gl.uniform1f(p1Loc.uCardW, cW);
          gl.uniform1f(p1Loc.uCardH, cH);
          gl.uniform1f(p1Loc.uStageW, sW);
          gl.uniform1f(p1Loc.uStageH, sH);
          gl.uniform1f(p1Loc.uCamDist, camDist);
          gl.uniform1f(p1Loc.uDrumRadius, drumRadius);
          gl.uniform1f(p1Loc.uPullZ, pullZ);
          gl.uniform1f(p1Loc.uSqueeze, squeeze);
          gl.uniform1f(p1Loc.uYaw, yaw);
          gl.uniform1f(p1Loc.uPitch, pitch);
          gl.uniform1f(p1Loc.uCurveDir, curveDir);
          gl.uniform1f(p1Loc.uCardAspect, cW / Math.max(1, cH));
          gl.uniform1f(p1Loc.uRadiusPx, sW < 640 ? 12.0 : 15.0);
          gl.uniform1f(p1Loc.uNoCenterZoom, preserveAspect ? 1.0 : 0.0);
          gl.uniform1f(p1Loc.uSheenEnabled, sideCurveMode === "shrink" ? 1.0 : 0.0);
          gl.uniform1f(p1Loc.uTiltMag, tiltMag);
          gl.uniform1f(p1Loc.uSheenYaw, yaw);
          gl.uniform1i(p1Loc.uTex, 0);

          const orderedSlots = [...relSlots].sort((a, b) => {
            const slotA = count >= 3 ? baseIdx + a : a;
            const slotB = count >= 3 ? baseIdx + b : b;
            return Math.abs(slotB - offset) - Math.abs(slotA - offset);
          });

          for (const sOff of orderedSlots) {
            const slotIdx = count >= 3 ? baseIdx + sOff : sOff;
            const itemIdx =
              count >= 3
                ? ((slotIdx % count) + count) % count
                : Math.max(0, Math.min(count - 1, slotIdx));
            const item = curItems[itemIdx];
            if (!item) continue;

            const gpu = getCardGlTexture(item, sW);
            if (!gpu) continue;

            const rel = slotIdx - offset;
            let itemW = cW;
            let itemH = cH;
            if (preserveAspect && gpu.aspect > 0) {
              if (gpu.aspect >= cW / Math.max(1, cH)) {
                itemW = cW;
                itemH = Math.round(cW / gpu.aspect);
              } else {
                itemH = cH;
                itemW = Math.round(cH * gpu.aspect);
              }
            }
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, gpu.tex);
            gl.uniform1f(p1Loc.uCardW, itemW);
            gl.uniform1f(p1Loc.uCardH, itemH);
            gl.uniform1f(p1Loc.uCardAspect, itemW / Math.max(1, itemH));
            gl.uniform1f(p1Loc.uRel, rel);
            gl.uniform1f(p1Loc.uAbsRel, Math.abs(rel));
            gl.uniform1f(p1Loc.uTexAspect, gpu.aspect);
            gl.drawArrays(gl.TRIANGLES, 0, gridVertexCount);
          }

          // PASS 2: Barrel-lens flare + progressive side blur + water ripples + seamless feathered blend
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, bufW, bufH);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.disable(gl.BLEND);

          gl.useProgram(prog2);
          gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
          gl.enableVertexAttribArray(p2Loc.aPos);
          gl.vertexAttribPointer(p2Loc.aPos, 2, gl.FLOAT, false, 0, 0);

          const centerFlatNorm = Math.min(
            0.84,
            Math.max(0.30, (cW / Math.max(1, sW)) * (sideCurveMode === "shrink" ? 1.12 : 1.03))
          );
          const maxFlare = sW < 640 ? 0.34 : sW < 1024 ? 0.42 : 0.48;

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, fboTex);
          gl.uniform1i(p2Loc.uScene, 0);
          gl.uniform2f(p2Loc.uResolution, bufW, bufH);
          gl.uniform1f(p2Loc.uTime, (now - startTime) * 0.001);
          gl.uniform1f(p2Loc.uVelocity, vel);
          gl.uniform1f(p2Loc.uOffset, offset);
          gl.uniform1f(p2Loc.uFilterBlur, fBlur);
          gl.uniform1f(p2Loc.uCenterFlatNorm, centerFlatNorm);
          gl.uniform1f(p2Loc.uMaxFlare, maxFlare);
          gl.uniform1f(p2Loc.uCurveDir, curveDir);
          const tLocs = [p2Loc.uTrail0, p2Loc.uTrail1, p2Loc.uTrail2, p2Loc.uTrail3, p2Loc.uTrail4, p2Loc.uTrail5];
          for (let i = 0; i < 6; i++) {
            const n = trail?.[i];
            gl.uniform4f(tLocs[i], n ? n.x : 0.5, n ? n.y : 0.5, n ? n.strength : 0.0, n ? n.radius : 0.24);
          }
          gl.uniform1f(p2Loc.uTrailAny, anyTrail);
          gl.uniform1f(p2Loc.uStageAspect, sW / Math.max(1, sH));

          gl.drawArrays(gl.TRIANGLES, 0, 6);

          if (!readySignaled) {
            readySignaled = true;
            setIsReady(true);
            onReadyRef.current?.();
          }
          shouldScheduleNext = true;
        } else {
          idleFrames += 1;
          shouldScheduleNext = idleFrames < 6;
        }
      }

      if (!disposed && inView && !document.hidden && shouldScheduleNext) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    startLoop = () => {
      idleFrames = 1;
      if (!disposed && inView && !document.hidden && !rafId) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };
    stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const wakeTarget = canvas.parentElement || window;
    const onWake = () => {
      startLoop?.();
    };
    wakeTarget.addEventListener("pointerdown", onWake, { passive: true });
    wakeTarget.addEventListener("pointermove", onWake, { passive: true });
    wakeTarget.addEventListener("touchstart", onWake, { passive: true });
    wakeTarget.addEventListener("touchmove", onWake, { passive: true });
    wakeTarget.addEventListener("wheel", onWake, { passive: true });
    window.addEventListener("resize", onWake, { passive: true });
    window.addEventListener("bds:tape-wake", onWake);
    posterLoadListeners.add(onWake);

    startLoop();

    teardownWebGL = () => {
      stopLoop?.();
      wakeTarget.removeEventListener("pointerdown", onWake);
      wakeTarget.removeEventListener("pointermove", onWake);
      wakeTarget.removeEventListener("touchstart", onWake);
      wakeTarget.removeEventListener("touchmove", onWake);
      wakeTarget.removeEventListener("wheel", onWake);
      window.removeEventListener("resize", onWake);
      window.removeEventListener("bds:tape-wake", onWake);
      posterLoadListeners.delete(onWake);
      if (fbo) gl.deleteFramebuffer(fbo);
      if (fboTex) gl.deleteTexture(fboTex);
      if (gridBuf) gl.deleteBuffer(gridBuf);
      if (quadBuf) gl.deleteBuffer(quadBuf);
      for (const entry of glTexMap.values()) {
        gl.deleteTexture(entry.tex);
      }
      glTexMap.clear();
      gl.deleteProgram(prog1);
      gl.deleteProgram(prog2);
    };
    }; // end bootWebGL

    const scheduleBoot = () => {
      if (disposed || hasBooted || bootRafId) return;
      bootRafId = requestAnimationFrame(() => {
        bootRafId = 0;
        bootWebGL();
      });
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop?.();
      else if (inView) startLoop?.();
    };
    document.addEventListener("visibilitychange", onVisibility);

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          inView = Boolean(entries[0]?.isIntersecting);
          if (inView) {
            if (!hasBooted) scheduleBoot();
            else startLoop?.();
          } else {
            stopLoop?.();
          }
        },
        { rootMargin: "320px 0px" }
      );
      io.observe(canvas);
    } else {
      inView = true;
      scheduleBoot();
    }

    return () => {
      disposed = true;
      if (bootRafId) cancelAnimationFrame(bootRafId);
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      teardownWebGL?.();
    };
  }, [offsetRef, velocityRef, pullRef, orbitXRef, orbitYRef, onFallbackNeeded]);

  if (webglFailed) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: `${stageW}px`,
        height: `${stageH}px`,
        maskImage:
          "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.65) 7%, #000 16%, #000 84%, rgba(0,0,0,0.65) 93%, transparent 100%)",
        WebkitMaskImage:
          "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.65) 7%, #000 16%, #000 84%, rgba(0,0,0,0.65) 93%, transparent 100%)",
      }}
      className={`relative z-10 block w-full h-full pointer-events-none select-none transition-opacity duration-500 ${
        isReady ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}
