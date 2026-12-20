/**
 * Small drawings for the picker buttons, made with the same shape code as
 * the QR code itself (src/lib/qr/shapes.ts). Decorative: each button's
 * aria-label names the option.
 */
import React from "react";
import {
  SAMPLE_GRID,
  circlePath,
  markerBorderPath,
  markerCenterPath,
  modulesPath,
  rectPath,
  type DotStyle,
  type MarkerBorderStyle,
  type MarkerCenterStyle,
} from "@/lib/qr/shapes";
import { ICONS, iconElements, iconGroupAttrs, type IconId } from "@/lib/qr/icons";
import { TEMPLATES, type FrameStyle, type ImageBackdrop, type TemplateId } from "@/lib/qr/style";

const svgProps = { "aria-hidden": true, focusable: false } as const;

export function DotSample({ style }: { style: DotStyle }) {
  return (
    <svg {...svgProps} viewBox="-0.5 -0.5 6 6" className="h-9 w-9">
      <path d={modulesPath(style, SAMPLE_GRID)} fill="currentColor" />
    </svg>
  );
}

export function MarkerBorderSample({ style }: { style: MarkerBorderStyle }) {
  return (
    <svg {...svgProps} viewBox="-0.5 -0.5 8 8" className="h-9 w-9">
      <path d={markerBorderPath(style, 0, 0)} fill="currentColor" fillRule="evenodd" />
      <path d={markerCenterPath("square", 0, 0)} fill="currentColor" opacity={0.35} />
    </svg>
  );
}

export function MarkerCenterSample({ style }: { style: MarkerCenterStyle }) {
  return (
    <svg {...svgProps} viewBox="-0.5 -0.5 8 8" className="h-9 w-9">
      <path d={markerBorderPath("square", 0, 0)} fill="currentColor" fillRule="evenodd" opacity={0.35} />
      <path d={markerCenterPath(style, 0, 0)} fill="currentColor" />
    </svg>
  );
}

export function TemplateSample({ id }: { id: TemplateId }) {
  const t = TEMPLATES[id].look;
  const gradient = t.dotsFill.type !== "solid";
  const gid = `tpl-${id}`;
  const dots = gradient ? `url(#${gid})` : t.dotsFill.color;
  const border = t.markersSameAsDots ? dots : t.markerBorderColor;
  const center = t.markersSameAsDots ? dots : t.markerCenterColor;
  return (
    <svg {...svgProps} viewBox="0 0 15 15" className="h-11 w-11 rounded-md">
      {gradient && (
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={t.dotsFill.color} />
            <stop offset="1" stopColor={t.dotsFill.color2} />
          </linearGradient>
        </defs>
      )}
      <rect width="15" height="15" rx="1.5" fill={t.background} />
      <path d={markerBorderPath(t.markerBorder, 1, 1)} fill={border} fillRule="evenodd" />
      <path d={markerCenterPath(t.markerCenter, 1, 1)} fill={center} />
      <path d={modulesPath(t.dots, SAMPLE_GRID, 9, 9)} fill={dots} />
      <path d={modulesPath(t.dots, SAMPLE_GRID.slice(0, 2), 9, 1)} fill={dots} />
      <path d={modulesPath(t.dots, SAMPLE_GRID.slice(3), 1, 10)} fill={dots} />
    </svg>
  );
}

export function IconSample({ id }: { id: IconId }) {
  return (
    <svg {...svgProps} viewBox="0 0 24 24" className="h-7 w-7" dangerouslySetInnerHTML={{ __html: `<g ${iconGroupAttrs("currentColor")}>${iconElements(id, "currentColor")}</g>` }} />
  );
}
export const iconLabel = (id: IconId) => ICONS[id].label;

export function BackdropSample({ shape }: { shape: ImageBackdrop }) {
  const d =
    shape === "circle" ? circlePath(12, 12, 8) : shape === "rounded" ? rectPath(4, 4, 16, 16, [4, 4, 4, 4]) : shape === "square" ? rectPath(4, 4, 16, 16) : "";
  return (
    <svg {...svgProps} viewBox="0 0 24 24" className="h-8 w-8">
      <path d={modulesPath("square", SAMPLE_GRID)} fill="currentColor" opacity={0.25} transform="scale(4.8)" />
      {d ? <path d={d} fill="currentColor" opacity={0.85} /> : <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />}
    </svg>
  );
}

/** A rough outline of each frame style around a grey stand-in for the code. */
export function FrameSample({ style }: { style: FrameStyle }) {
  const code = <rect x="10" y="8" width="20" height="20" fill="currentColor" opacity={0.3} />;
  const shape: Record<FrameStyle, React.ReactNode> = {
    none: <rect x="10" y="12" width="20" height="20" fill="currentColor" opacity={0.3} />,
    "box-bottom": (
      <>
        <path d={rectPath(7, 5, 26, 36, [3, 3, 3, 3]) + rectPath(10, 8, 20, 20)} fill="currentColor" fillRule="evenodd" />
        {code}
        <rect x="13" y="32" width="14" height="2.5" rx="1" fill="#141414" />
      </>
    ),
    "box-top": (
      <>
        <path d={rectPath(7, 3, 26, 36, [3, 3, 3, 3]) + rectPath(10, 16, 20, 20)} fill="currentColor" fillRule="evenodd" />
        <rect x="10" y="16" width="20" height="20" fill="currentColor" opacity={0.3} />
        <rect x="13" y="8" width="14" height="2.5" rx="1" fill="#141414" />
      </>
    ),
    bubble: (
      <>
        <path d={rectPath(8, 6, 24, 24, [2, 2, 2, 2]) + rectPath(10, 8, 20, 20)} fill="currentColor" fillRule="evenodd" />
        {code}
        <path d={"M20 31l3 3h-6z" + rectPath(8, 34, 24, 8, [4, 4, 4, 4])} fill="currentColor" />
      </>
    ),
    ticket: (
      <>
        <path
          d={"M9 5H31A2 2 0 0 1 33 7V30A2.5 2.5 0 0 0 33 35V40A2 2 0 0 1 31 42H9A2 2 0 0 1 7 40V35A2.5 2.5 0 0 0 7 30V7A2 2 0 0 1 9 5Z" + rectPath(10, 8, 20, 20)}
          fill="currentColor"
          fillRule="evenodd"
        />
        {code}
        <path d="M11 32.5h18" stroke="#141414" strokeWidth={0.8} strokeDasharray="2 1.5" />
      </>
    ),
    badge: (
      <>
        <path d={rectPath(6, 4, 28, 38, [8, 8, 8, 8]) + rectPath(10, 8, 20, 20)} fill="currentColor" fillRule="evenodd" />
        {code}
        <rect x="13" y="33" width="14" height="2.5" rx="1" fill="#141414" />
      </>
    ),
    phone: (
      <>
        <path d={rectPath(8, 2, 24, 42, [5, 5, 5, 5]) + rectPath(10, 8, 20, 20)} fill="currentColor" fillRule="evenodd" />
        {code}
        <rect x="16" y="4" width="8" height="1.5" rx="0.75" fill="#141414" />
        <rect x="15" y="40" width="10" height="1.2" rx="0.6" fill="#141414" />
      </>
    ),
    banner: (
      <>
        <path d={rectPath(9, 5, 22, 22, [1.5, 1.5, 1.5, 1.5]) + rectPath(10, 6, 20, 20)} fill="currentColor" fillRule="evenodd" />
        <rect x="10" y="6" width="20" height="20" fill="currentColor" opacity={0.3} />
        <path d="M3 31h7v8H3l2.5-4z M37 31h-7v8h7l-2.5-4z" fill="currentColor" opacity={0.7} />
        <rect x="6" y="29" width="28" height="8" rx="1" fill="currentColor" />
      </>
    ),
  };
  return (
    <svg {...svgProps} viewBox="0 0 40 46" className="h-10 w-9">
      {shape[style]}
    </svg>
  );
}
