"use client";
import React from "react";

interface RadarChartProps {
  stats: { label: string; value: number; fullLabel?: string }[];
  size?: number;
  color?: string;
  fillColor?: string;
  textColor?: string;
  gridColor?: string;
  /** Value that reaches the outer ring. Default 100 (ratings in %). */
  max?: number;
  fontSize?: number;
}

/** Splits a long label into lines of roughly maxChars, on word boundaries. */
const wrapLabel = (text: string, maxChars = 12): string[] => {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (last + " " + word).length <= maxChars) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return lines;
};

const RadarChart = ({
  stats,
  size = 200,
  color = "#38bdf8",
  fillColor = "rgba(56, 189, 248, 0.4)",
  textColor = "#9ca3af",
  gridColor = "rgba(255,255,255,0.08)",
  max = 100,
  fontSize = 9,
}: RadarChartProps) => {
  const center = size / 2;
  const r = size * 0.35; // Maximum radius
  const count = Math.max(stats.length, 1);

  // Calculate coordinates for 6 points
  const points = stats.map((stat, i) => {
    const angle = (i * 2 * Math.PI) / count - Math.PI / 2; // Start from top
    const safeMax = max > 0 ? max : 100;
    const valueRatio = Math.max(0.1, Math.min(1, stat.value / safeMax));
    const x = center + r * valueRatio * Math.cos(angle);
    const y = center + r * valueRatio * Math.sin(angle);
    return { x, y, label: stat.label, fullLabel: stat.fullLabel, value: stat.value, angle };
  });

  const polygonPath = points.map((p) => `${p.x},${p.y}`).join(" ");

  // Grid levels (20%, 40%, 60%, 80%, 100%)
  const gridLevels = [0.2, 0.4, 0.6, 0.8, 1.0];

  return (
    <div className="flex flex-col items-center justify-center">
      <svg width={size} height={size} className="overflow-visible">
        {/* Draw background grids (hexagons) */}
        {gridLevels.map((level, idx) => {
          const gridPoints = stats.map((_, i) => {
            const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
            const x = center + r * level * Math.cos(angle);
            const y = center + r * level * Math.sin(angle);
            return `${x},${y}`;
          });
          return (
            <polygon
              key={idx}
              points={gridPoints.join(" ")}
              fill="none"
              stroke={gridColor}
              strokeWidth="1"
            />
          );
        })}

        {/* Draw axes lines */}
        {stats.map((_, i) => {
          const angle = (i * 2 * Math.PI) / count - Math.PI / 2;
          const x = center + r * Math.cos(angle);
          const y = center + r * Math.sin(angle);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x}
              y2={y}
              stroke={gridColor}
              strokeWidth="1"
            />
          );
        })}

        {/* Draw filled player stats polygon */}
        <polygon
          points={polygonPath}
          fill={fillColor}
          stroke={color}
          strokeWidth="2"
          className="transition-all duration-300"
        />

        {/* Draw markers and labels */}
        {points.map((p, i) => {
          // Push labels slightly outwards from vertices
          const labelDist = r * 1.25;
          const lx = center + labelDist * Math.cos(p.angle);
          const ly = center + labelDist * Math.sin(p.angle);
          const lines = wrapLabel(`${p.label} (${p.value})`);
          const cos = Math.cos(p.angle);
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          const lineHeight = fontSize * 1.15;

          return (
            <g key={i}>
              <title>{`${p.fullLabel || p.label}: ${p.value}`}</title>
              {/* Vertex dot */}
              <circle cx={p.x} cy={p.y} r="3" fill={color} />
              
              {/* Label */}
              <text
                x={lx}
                y={ly}
                fill={textColor}
                fontSize={fontSize}
                fontWeight="bold"
                textAnchor={lines.length > 1 ? anchor : "middle"}
                dominantBaseline="middle"
                className="font-orbitron"
              >
                {lines.map((line, li) => (
                  <tspan key={li} x={lx} y={ly + (li - (lines.length - 1) / 2) * lineHeight}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default RadarChart;
