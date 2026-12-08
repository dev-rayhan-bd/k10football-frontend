"use client";

import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Goal and pitch diagrams shared by the Match Statistics input, the report
 * preview and the PDF export. Marker coordinates are percentages of the
 * diagram box, and the box always shows exactly the same part of the image at
 * the same aspect ratio, so a marker lands on the same spot everywhere.
 *
 * Don't crop these images with object-cover or CSS transforms where they are
 * rendered: change the constants below instead, or saved markers will move.
 */

export type GoalMarker = { x: number; y: number };
export type PitchLine = { x1: number; y1: number; x2: number; y2: number };

const GOAL_IMAGE = { src: "/goal-bar.png", width: 2800, height: 1860 };
/** Visible part of the goal image, as fractions of it (the goal, without the empty sky). */
const GOAL_CROP = { x: 0.1, y: 0.18, w: 0.8, h: 0.8 };
const GOAL_ASPECT = `${GOAL_IMAGE.width * GOAL_CROP.w} / ${GOAL_IMAGE.height * GOAL_CROP.h}`;

const PITCH_IMAGE = { src: "/field.png", width: 1432, height: 2024 };
const PITCH_ASPECT = `${PITCH_IMAGE.width} / ${PITCH_IMAGE.height}`;

/** Turns a pointer position into 0–100 coordinates within the diagram box. */
export const pointerToPercent = (
  e: { clientX: number; clientY: number; currentTarget: Element },
  round = true
) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const x = clamp(((e.clientX - rect.left) / rect.width) * 100);
  const y = clamp(((e.clientY - rect.top) / rect.height) * 100);
  return round ? { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } : { x, y };
};

/** Marker box (px) and the glyph drawn inside it. */
const MARKER_SIZES = {
  sm: { box: 20, glyph: 14 },
  md: { box: 24, glyph: 18 },
  lg: { box: 32, glyph: 24 },
} as const;

type MarkerSize = keyof typeof MARKER_SIZES;

/*
 * Markers are drawn as images, not emoji text: html2canvas draws emoji text
 * with the wrong baseline, which put every marker a few pixels low in the PDF.
 * An <img> is drawn exactly in its box, so the PDF matches the screen.
 * The emoji is rendered once into a PNG with its ink centred in the canvas.
 */
const emojiImageCache = new Map<string, string>();
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Segoe UI Symbol",sans-serif';

const renderEmojiImage = (emoji: string): string | null => {
  const cached = emojiImageCache.get(emoji);
  if (cached) return cached;
  if (typeof document === "undefined") return null;
  const S = 128;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.font = `100px ${EMOJI_FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const m = ctx.measureText(emoji);
  const left = m.actualBoundingBoxLeft ?? 0;
  const right = m.actualBoundingBoxRight ?? m.width;
  const ascent = m.actualBoundingBoxAscent ?? 80;
  const descent = m.actualBoundingBoxDescent ?? 20;
  // Centre the glyph's actual ink (x-left … x+right, y-ascent … y+descent),
  // whatever the font's metrics are.
  const x = S / 2 - (right - left) / 2;
  const y = S / 2 + (ascent - descent) / 2;
  ctx.fillText(emoji, x, y);
  const url = canvas.toDataURL("image/png");
  emojiImageCache.set(emoji, url);
  return url;
};

const noopSubscribe = () => () => {};
const useEmojiImage = (emoji: string) =>
  React.useSyncExternalStore(
    noopSubscribe,
    () => renderEmojiImage(emoji),
    () => null
  );

/** A marker centred on (x, y) %. Negative margins rather than transforms, for html2canvas. */
const PointMarker = ({
  x,
  y,
  size,
  emoji,
  className,
  ...rest
}: { x: number; y: number; size: MarkerSize; emoji: string } & React.HTMLAttributes<HTMLDivElement>) => {
  const s = MARKER_SIZES[size];
  const src = useEmojiImage(emoji);
  return (
    <div
      className={cn("absolute flex items-center justify-center", className)}
      style={{ left: `${x}%`, top: `${y}%`, width: s.box, height: s.box, marginLeft: -s.box / 2, marginTop: -s.box / 2 }}
      {...rest}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL, drawn by html2canvas
        <img
          src={src}
          alt=""
          draggable={false}
          className="block max-w-none select-none pointer-events-none"
          style={{ width: s.glyph, height: s.glyph }}
        />
      ) : (
        <span className="leading-none select-none pointer-events-none" style={{ fontSize: s.glyph }}>
          {emoji}
        </span>
      )}
    </div>
  );
};

type GoalDiagramProps = {
  markers: GoalMarker[];
  isGK?: boolean;
  markerSize?: MarkerSize;
  onMarkerClick?: (index: number, e: React.MouseEvent) => void;
  children?: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "children">;

export const GoalDiagram = ({
  markers,
  isGK = false,
  markerSize = "md",
  onMarkerClick,
  className,
  style,
  children,
  ...rest
}: GoalDiagramProps) => (
  <div
    className={cn("relative overflow-hidden bg-black", className)}
    style={{ aspectRatio: GOAL_ASPECT, ...style }}
    {...rest}
  >
    <Image
      src={GOAL_IMAGE.src}
      alt="Goal"
      width={GOAL_IMAGE.width}
      height={GOAL_IMAGE.height}
      draggable={false}
      unoptimized
      className="absolute block max-w-none pointer-events-none select-none"
      style={{
        width: `${100 / GOAL_CROP.w}%`,
        height: `${100 / GOAL_CROP.h}%`,
        left: `${(-GOAL_CROP.x / GOAL_CROP.w) * 100}%`,
        top: `${(-GOAL_CROP.y / GOAL_CROP.h) * 100}%`,
      }}
    />
    {children}
    {markers.map((m, idx) => (
      <PointMarker
        key={idx}
        x={m.x}
        y={m.y}
        size={markerSize}
        emoji={isGK ? "🧤" : "⚽"}
        className={onMarkerClick ? "cursor-pointer transition-transform hover:scale-125" : undefined}
        onClick={onMarkerClick ? (e) => onMarkerClick(idx, e) : undefined}
        title={onMarkerClick ? "Click to remove" : undefined}
      />
    ))}
  </div>
);

type PitchDiagramProps = {
  lines: PitchLine[];
  /** The arrow being drawn right now (input only). */
  currentLine?: PitchLine | null;
  idPrefix?: string;
  markerSize?: MarkerSize;
  strokeWidth?: number;
  onMarkerRemove?: (index: number, e: React.PointerEvent) => void;
  children?: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "children">;

const lineLength = (l: PitchLine) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);

export const PitchDiagram = ({
  lines,
  currentLine,
  idPrefix = "pitch",
  markerSize = "md",
  strokeWidth = 3.5,
  onMarkerRemove,
  className,
  style,
  children,
  ...rest
}: PitchDiagramProps) => {
  const arrowId = `arrowhead-${idPrefix}`;
  const shadowId = `shadow-${idPrefix}`;
  const renderLine = (l: PitchLine, key: React.Key, opacity?: number) =>
    lineLength(l) < 1 ? null : (
      <line
        key={key}
        x1={`${l.x1}%`}
        y1={`${l.y1}%`}
        x2={`${l.x2}%`}
        y2={`${l.y2}%`}
        stroke="black"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        markerEnd={`url(#${arrowId})`}
        filter={`url(#${shadowId})`}
        opacity={opacity}
      />
    );

  return (
    <div
      className={cn("relative overflow-hidden bg-[#092b15]", className)}
      style={{ aspectRatio: PITCH_ASPECT, ...style }}
      {...rest}
    >
      <Image
        src={PITCH_IMAGE.src}
        alt="Football Pitch"
        width={PITCH_IMAGE.width}
        height={PITCH_IMAGE.height}
        draggable={false}
        unoptimized
        className="absolute inset-0 block size-full max-w-none pointer-events-none select-none"
      />
      {children}
      <svg className="absolute inset-0 size-full pointer-events-none overflow-visible">
        <defs>
          <marker id={arrowId} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
            <polygon points="0 0, 5 2.5, 0 5" fill="black" />
          </marker>
          <filter id={shadowId} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="1" floodColor="rgba(255,255,255,0.7)" />
          </filter>
        </defs>
        {lines.map((l, idx) => renderLine(l, idx))}
        {currentLine && renderLine(currentLine, "current", 0.8)}
      </svg>
      {lines.map((l, idx) => (
        <PointMarker
          key={idx}
          x={l.x1}
          y={l.y1}
          size={markerSize}
          emoji="⚽"
          className={onMarkerRemove ? "cursor-pointer transition-transform hover:scale-125" : undefined}
          onPointerDown={
            onMarkerRemove
              ? (e) => {
                  e.stopPropagation();
                  onMarkerRemove(idx, e);
                }
              : undefined
          }
          title={onMarkerRemove ? "Click to remove" : undefined}
        />
      ))}
      {currentLine && (
        <PointMarker x={currentLine.x1} y={currentLine.y1} size={markerSize} emoji="⚽" className="opacity-70 pointer-events-none" />
      )}
    </div>
  );
};
