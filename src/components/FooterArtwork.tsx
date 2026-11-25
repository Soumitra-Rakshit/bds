"use client";

import React from "react";

/**
 * Footer artwork: illustration + hand-drawn Bangladeshi riverbank overlay
 * (hills, coconut/betel palms, bamboo, nouka boats) that sits exactly over the
 * skyline of the illustration so the horizon reads as natural Bangladesh
 * countryside. The overlay lives in the same aspect-ratio box as the image so
 * it stays aligned on every breakpoint (object-cover / bottom-anchored).
 */
function Palm({ x, y, s = 1, lean = 0 }: { x: number; y: number; s?: number; lean?: number }) {
  const h = 78 * s;
  const topX = x + lean * s;
  const topY = y - h;
  return (
    <g>
      <path
        d={`M ${x} ${y} Q ${x + lean * 0.2 * s} ${y - h * 0.5} ${topX} ${topY}`}
        stroke="currentColor"
        strokeWidth={3.2 * s}
        strokeLinecap="round"
        fill="none"
      />
      {[-70, -40, -12, 14, 42, 72].map((rot, i) => (
        <path
          key={i}
          d={`M ${topX} ${topY} q ${22 * s} ${-6 * s} ${34 * s} ${12 * s} q ${-18 * s} ${-2 * s} ${-34 * s} ${-12 * s}`}
          fill="currentColor"
          transform={`rotate(${rot} ${topX} ${topY})`}
        />
      ))}
    </g>
  );
}

function Bamboo({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g stroke="currentColor" strokeLinecap="round" fill="none">
      {[-9, -3, 4, 11].map((dx, i) => (
        <path
          key={i}
          d={`M ${x + dx * s} ${y} Q ${x + (dx * 1.8 + (i % 2 ? 6 : -6)) * s} ${y - 40 * s} ${x + (dx * 3 + (i % 2 ? 12 : -10)) * s} ${y - (70 + i * 7) * s}`}
          strokeWidth={2 * s}
        />
      ))}
      {[-9, -3, 4, 11].map((dx, i) => (
        <path
          key={`l${i}`}
          d={`M ${x + (dx * 3 + (i % 2 ? 12 : -10)) * s} ${y - (70 + i * 7) * s} l ${(i % 2 ? 10 : -10) * s} ${-8 * s}`}
          strokeWidth={3 * s}
        />
      ))}
    </g>
  );
}

function Nouka({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="currentColor">
      <path d="M -26 0 Q 0 10 26 0 L 20 -5 L -20 -5 Z" />
      <path d="M -2 -5 L -2 -26 L 13 -9 Z" opacity="0.85" />
    </g>
  );
}

export default function FooterArtwork() {
  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      style={{ containerType: "size" }}
      aria-hidden="true"
    >
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2"
        style={{ width: "max(100cqw, 179.2cqh)", aspectRatio: "1376 / 768" }}
      >
        {/* LIGHT */}
        <div className="absolute inset-0 dark:hidden">
          <img src="/images/footer-bangladesh-light.jpg" alt="" className="absolute inset-0 w-full h-full" draggable={false} />
          <svg viewBox="0 0 1376 768" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
            <defs>
              <linearGradient id="bdHillL" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#B9A6CF" />
                <stop offset="100%" stopColor="#9AA6D2" />
              </linearGradient>
              <linearGradient id="bdBankL" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7F93A8" />
                <stop offset="100%" stopColor="#7E86B8" />
              </linearGradient>
            </defs>
            {/* Misty far hills */}
            <path d="M232 530 C300 478 400 440 500 418 C550 408 585 420 604 436 L604 530 Z" fill="url(#bdHillL)" />
            <path d="M752 530 L752 444 C800 412 860 404 925 414 C1010 428 1070 478 1130 530 Z" fill="url(#bdHillL)" />
            {/* Near green riverbank */}
            <path d="M232 530 C320 500 430 488 530 484 C570 484 592 492 604 500 L604 530 Z" fill="url(#bdBankL)" />
            <path d="M752 530 L752 502 C790 490 850 486 920 490 C1010 496 1080 510 1130 530 Z" fill="url(#bdBankL)" />
            {/* Trees */}
            <g className="text-[#5F7399]">
              <Palm x={330} y={500} s={0.95} lean={10} />
              <Palm x={372} y={498} s={0.8} lean={-8} />
              <Palm x={470} y={490} s={1.05} lean={12} />
              <Palm x={555} y={488} s={0.9} lean={-10} />
              <Palm x={812} y={498} s={0.95} lean={-10} />
              <Palm x={900} y={492} s={1.1} lean={8} />
              <Palm x={985} y={496} s={0.85} lean={12} />
              <Palm x={1058} y={508} s={0.75} lean={-6} />
              <Bamboo x={425} y={494} s={0.95} />
              <Bamboo x={862} y={494} s={0.9} />
              <Bamboo x={1020} y={504} s={0.8} />
            </g>
            {/* Nouka boats on the water */}
            <g className="text-[#6B78AA]">
              <Nouka x={300} y={548} s={0.9} />
              <Nouka x={1180} y={552} s={0.8} />
              <Nouka x={1010} y={546} s={0.55} />
            </g>
          </svg>
        </div>

        {/* DARK */}
        <div className="absolute inset-0 hidden dark:block">
          <img src="/images/footer-bangladesh-dark.jpg" alt="" className="absolute inset-0 w-full h-full" draggable={false} />
          <svg viewBox="0 0 1376 768" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
            <defs>
              <linearGradient id="bdHillD" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#223566" />
                <stop offset="100%" stopColor="#16244B" />
              </linearGradient>
              <linearGradient id="bdBankD" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14213F" />
                <stop offset="100%" stopColor="#101B38" />
              </linearGradient>
            </defs>
            <path d="M230 534 C300 482 400 438 500 410 C545 394 585 392 603 410 L603 534 Z" fill="url(#bdHillD)" />
            <path d="M765 534 L765 440 C805 412 865 408 925 418 C1010 432 1070 480 1130 534 Z" fill="url(#bdHillD)" />
            <path d="M230 534 C320 504 430 492 530 488 C570 488 592 494 603 502 L603 534 Z" fill="url(#bdBankD)" />
            <path d="M765 534 L765 504 C800 492 855 488 920 492 C1010 498 1080 512 1130 534 Z" fill="url(#bdBankD)" />
            <g className="text-[#0C1630]">
              <Palm x={330} y={504} s={0.95} lean={10} />
              <Palm x={372} y={502} s={0.8} lean={-8} />
              <Palm x={470} y={494} s={1.05} lean={12} />
              <Palm x={555} y={492} s={0.9} lean={-10} />
              <Palm x={820} y={502} s={0.95} lean={-10} />
              <Palm x={905} y={496} s={1.1} lean={8} />
              <Palm x={988} y={500} s={0.85} lean={12} />
              <Palm x={1060} y={512} s={0.75} lean={-6} />
              <Bamboo x={425} y={498} s={0.95} />
              <Bamboo x={868} y={498} s={0.9} />
              <Bamboo x={1024} y={508} s={0.8} />
            </g>
            <g className="text-[#0A1228]">
              <Nouka x={300} y={552} s={0.9} />
              <Nouka x={1180} y={556} s={0.8} />
              <Nouka x={1010} y={550} s={0.55} />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
