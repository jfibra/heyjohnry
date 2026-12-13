// Branded blog cover artwork, rendered by build-covers.mjs with the same
// ImageResponse (satori) engine Next.js uses for OG images. Plain
// createElement calls so it runs in Node without a JSX build step.
import { createElement as h } from "react";

const RED = "#e40a2d";
const BLACK = "#0d0d0d";
const GRAY = "#878c8f";

/** Motif artwork for the right-hand side, drawn on a 560×560 canvas. */
function motifSvg(motif, size) {
  const stroke = { stroke: RED, strokeWidth: 6, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };
  const faint = { stroke: "rgba(255,255,255,0.14)", strokeWidth: 4, fill: "none", strokeLinecap: "round" };
  let children;
  if (motif === "circuit") {
    const nodes = [
      [80, 120], [240, 120], [240, 260], [420, 260], [420, 120], [500, 120],
      [80, 400], [180, 400], [180, 480], [360, 480], [360, 380], [500, 380],
    ];
    children = [
      h("polyline", { key: "a", points: "40,120 240,120 240,260 420,260 420,120 520,120", ...stroke }),
      h("polyline", { key: "b", points: "40,400 180,400 180,480 360,480 360,380 520,380", ...stroke }),
      h("polyline", { key: "c", points: "240,260 240,330 300,330 300,480", ...faint }),
      h("polyline", { key: "d", points: "420,260 420,330 470,330", ...faint }),
      h("rect", { key: "chip", x: 200, y: 200, width: 160, height: 120, rx: 14, stroke: "rgba(255,255,255,0.5)", strokeWidth: 5, fill: "rgba(228,10,45,0.12)" }),
      h("rect", { key: "core", x: 245, y: 230, width: 70, height: 60, rx: 8, fill: "#ffffff" }),
      ...[220, 250, 280, 310, 340].map((x, i) => h("line", { key: `p${i}`, x1: x, y1: 182, x2: x, y2: 198, stroke: "rgba(255,255,255,0.5)", strokeWidth: 5 })),
      ...[220, 250, 280, 310, 340].map((x, i) => h("line", { key: `q${i}`, x1: x, y1: 322, x2: x, y2: 338, stroke: "rgba(255,255,255,0.5)", strokeWidth: 5 })),
      ...nodes.map(([cx, cy], i) => h("circle", { key: `n${i}`, cx, cy, r: 13, fill: BLACK, stroke: RED, strokeWidth: 6 })),
    ];
  } else if (motif === "graph") {
    children = [
      h("line", { key: "y", x1: 60, y1: 40, x2: 60, y2: 500, ...faint }),
      h("line", { key: "x", x1: 60, y1: 500, x2: 520, y2: 500, ...faint }),
      ...[150, 260, 370].map((y, i) => h("line", { key: `g${i}`, x1: 60, y1: y, x2: 520, y2: y, stroke: "rgba(255,255,255,0.07)", strokeWidth: 3 })),
      ...[[110, 60], [190, 110], [270, 170], [350, 250], [430, 320]].map(([x, bh], i) =>
        h("rect", { key: `b${i}`, x: x - 26, y: 500 - bh, width: 52, height: bh, rx: 6, fill: "rgba(255,255,255,0.1)" })
      ),
      h("polyline", { key: "line", points: "80,430 180,380 260,400 350,270 430,200 500,110", ...stroke }),
      h("polyline", { key: "arrow", points: "450,110 500,110 500,160", ...stroke }),
      h("circle", { key: "lens", cx: 200, cy: 190, r: 78, stroke: "#ffffff", strokeWidth: 10, fill: "rgba(13,13,13,0.85)" }),
      h("line", { key: "handle", x1: 256, y1: 246, x2: 318, y2: 308, stroke: "#ffffff", strokeWidth: 18, strokeLinecap: "round" }),
      h("polyline", { key: "inner", points: "160,205 190,180 215,200 245,160", ...stroke, strokeWidth: 7 }),
    ];
  } else {
    // code brackets
    children = [
      h("polyline", { key: "l", points: "190,140 70,280 190,420", ...stroke, strokeWidth: 22 }),
      h("polyline", { key: "r", points: "370,140 490,280 370,420", ...stroke, strokeWidth: 22 }),
      h("line", { key: "s", x1: 320, y1: 110, x2: 240, y2: 450, stroke: "#ffffff", strokeWidth: 18, strokeLinecap: "round" }),
      ...[[60, 500, 180], [260, 500, 120], [60, 540, 110], [190, 540, 210]].map(([x, y, w], i) =>
        h("rect", { key: `c${i}`, x, y, width: w, height: 14, rx: 7, fill: i % 2 ? "rgba(228,10,45,0.45)" : "rgba(255,255,255,0.16)" })
      ),
      ...[[60, 40, 140], [220, 40, 90], [60, 76, 230]].map(([x, y, w], i) =>
        h("rect", { key: `t${i}`, x, y, width: w, height: 14, rx: 7, fill: "rgba(255,255,255,0.12)" })
      ),
    ];
  }
  return h("svg", { width: size, height: size, viewBox: "0 0 560 580", xmlns: "http://www.w3.org/2000/svg" }, children);
}

/**
 * @param {{ title: string, category: string, motif: "code"|"circuit"|"graph", width: number, height: number, logoDataUri: string, artworkDataUri?: string, artworkRatio?: number }} opts
 * With artworkDataUri the image (width/height = artworkRatio) takes the
 * motif's place on the right and the text column narrows to fit beside it.
 */
export function coverArt({ title, category, motif, width, height, logoDataUri, artworkDataUri, artworkRatio }) {
  const s = width / 1600;
  const px = (n) => Math.round(n * s);
  const titleSize = title.length > 58 ? 78 : title.length > 44 ? 88 : 100;
  const motifSize = Math.min(px(560), Math.round(height * 0.66));
  const artHeight = Math.round(height * 0.8);
  const artWidth = artworkDataUri ? Math.min(Math.round(artHeight * (artworkRatio ?? 1)), Math.round(width * 0.42)) : 0;
  const columnWidth = artworkDataUri ? width - px(70) - artWidth - px(10) : Math.round(width * 0.66);

  return h(
    "div",
    {
      style: {
        width,
        height,
        display: "flex",
        position: "relative",
        backgroundColor: BLACK,
        backgroundImage: `radial-gradient(circle at 82% 30%, rgba(228,10,45,0.30), rgba(13,13,13,0) 55%), linear-gradient(135deg, #191919 0%, ${BLACK} 60%)`,
        fontFamily: "Oswald",
        color: "#ffffff",
      },
    },
    // red accent bar
    h("div", { style: { position: "absolute", left: 0, top: 0, bottom: 0, width: px(18), backgroundColor: RED } }),
    // artwork, or the motif
    artworkDataUri
      ? h("img", {
          src: artworkDataUri,
          width: artWidth,
          height: Math.round(artWidth / (artworkRatio ?? 1)),
          style: {
            position: "absolute",
            right: px(70),
            top: Math.round((height - artWidth / (artworkRatio ?? 1)) / 2),
            objectFit: "cover",
            borderRadius: px(22),
            border: `${px(3)}px solid rgba(255,255,255,0.14)`,
            boxShadow: `0 ${px(24)}px ${px(60)}px rgba(228,10,45,0.28)`,
          },
        })
      : h(
          "div",
          { style: { position: "absolute", right: px(70), top: Math.round((height - motifSize) / 2) - px(20), display: "flex", opacity: 0.95 } },
          motifSvg(motif, motifSize)
        ),
    // content column
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: `${px(84)}px ${px(artworkDataUri ? 40 : 96)}px ${px(76)}px ${px(118)}px`,
          width: columnWidth,
          height,
        },
      },
      h("img", { src: logoDataUri, height: px(62), width: Math.round(px(62) * (2001 / 434)), style: { objectFit: "contain" } }),
      h(
        "div",
        { style: { display: "flex", flexDirection: "column" } },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", marginBottom: px(28) } },
          h("div", { style: { width: px(48), height: px(6), backgroundColor: RED, marginRight: px(18) } }),
          h(
            "div",
            { style: { fontSize: px(32), fontWeight: 500, letterSpacing: px(5), color: RED, textTransform: "uppercase" } },
            category
          )
        ),
        h(
          "div",
          { style: { fontSize: px(titleSize), fontWeight: 700, lineHeight: 1.06, textTransform: "uppercase", letterSpacing: px(1) } },
          title
        )
      ),
      h(
        "div",
        // Smaller beside artwork so the line stays on one row.
        { style: { display: "flex", fontSize: px(artworkDataUri ? 23 : 28), fontWeight: 500, color: GRAY, letterSpacing: px(artworkDataUri ? 2 : 3), textTransform: "uppercase", whiteSpace: "nowrap" } },
        "Johnry Fibra · Full-Stack Developer · heyjohnry.com"
      )
    )
  );
}
