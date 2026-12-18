"use client";

import React, { useState } from "react";

import { useBangladeshDivisions, type Division } from "@/lib/bangladeshDivisionsData";
export type { Division };

interface BangladeshDivisionalMapProps {
  className?: string;
  interactive?: boolean;
  activeDivision?: string | null;
  onSelectDivision?: (id: string | null) => void;
  showLabels?: boolean;
  opacity?: number;
}

export default function BangladeshDivisionalMap({
  className = "w-full h-auto",
  interactive = false,
  activeDivision = null,
  onSelectDivision,
  showLabels = false,
  opacity,
}: BangladeshDivisionalMapProps) {
  const divisions = useBangladeshDivisions();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const currentActive = activeDivision || hoveredId;

  return (
    <svg
      viewBox="0 0 1550.242 2149.604"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ opacity }}
      aria-label="Accurate Cartographic Map of Bangladesh with 8 Administrative Divisions"
    >
      <g id="bangladesh-divisions">
        {divisions.map((div) => {
          const isSelected = currentActive === div.id;
          return (
            <path
              key={div.id}
              id={div.id}
              d={div.d}
              stroke="currentColor"
              strokeWidth={isSelected ? 3.5 : 1.4}
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="currentColor"
              fillOpacity={isSelected ? 0.28 : 0.08}
              className={`transition-all duration-300 ${
                interactive ? "cursor-pointer hover:fill-opacity-30" : ""
              }`}
              onMouseEnter={() => {
                if (interactive) {
                  setHoveredId(div.id);
                  onSelectDivision?.(div.id);
                }
              }}
              onMouseLeave={() => {
                if (interactive) {
                  setHoveredId(null);
                  onSelectDivision?.(null);
                }
              }}
            />
          );
        })}
      </g>
    </svg>
  );
}
