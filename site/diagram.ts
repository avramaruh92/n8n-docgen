// Mermaid source to an image URL. Mermaid 13 renders without the DOM, and the
// page shows the SVG through <img>, where scripts and requests cannot run.

import { createMermaid } from "@mermaid-js/mermaid-base";
import { flowchart } from "@mermaid-js/diagram-flowchart";

export interface Diagram {
  svg: string;
  width: number;
  height: number;
}

const engine = createMermaid();
const ready = engine.registerPlugins([flowchart]);
engine.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "neutral",
  maxEdges: 2000,
  maxTextSize: 500_000,
});

async function draw(flow: string): Promise<Diagram> {
  await ready;
  const r = await engine.render("flow", flow);
  // An <img> takes its size from the SVG itself.
  const svg = r.svg.replace(' width="100%"', ` width="${r.width}" height="${r.height}"`);
  return { svg, width: r.width, height: r.height };
}

/** A4 portrait inside 15 mm margins, in CSS pixels, with room for the title. */
const PAPER = { width: 680, height: 820 };

/** Below this scale the labels get too small to read. */
export const MIN_SCALE = 0.6;

export function paperScale(d: { width: number; height: number }): number {
  return Math.min(1, PAPER.width / d.width, PAPER.height / d.height);
}

/** Cuts a tall diagram into page-high parts, between rows of nodes. */
export function slices(d: Diagram): Diagram[] {
  const scale = Math.min(1, PAPER.width / d.width);
  const room = PAPER.height / scale;
  const rows = [...new Set([...d.svg.matchAll(/class="node [^>]*transform="translate\([-\d.]+,([-\d.]+)\)"/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  const gaps = rows.slice(1).map((y, i) => (y + rows[i]!) / 2);
  const cuts = [0];
  let from = 0;
  while (d.height - from > room) {
    const fits = gaps.filter((y) => y > from && y <= from + room);
    from = fits.length > 0 ? Math.max(...fits) : from + room;
    cuts.push(from);
  }
  cuts.push(d.height);
  return cuts.slice(1).map((end, i) => {
    const start = cuts[i]!;
    const height = end - start;
    const svg = d.svg
      .replace(/ viewBox="[^"]*"/, ` viewBox="0 ${start} ${d.width} ${height}"`)
      .replace(/ height="[^"]*"/, ` height="${height}"`);
    return { svg, width: d.width, height };
  });
}

export interface Diagrams {
  /** Left to right, for wide screens. */
  across: Diagram;
  /** Top to bottom, for phones. */
  down: Diagram;
  /** Whichever reads larger on A4; a long flow comes in several parts. */
  paper: Diagram[];
}

export async function diagrams(flow: string): Promise<Diagrams> {
  const across = await draw(flow);
  const down = await draw(flow.replace(/^flowchart LR/, "flowchart TB"));
  const best = paperScale(down) > paperScale(across) ? down : across;
  return { across, down, paper: paperScale(best) >= MIN_SCALE ? [best] : slices(down) };
}

export function imageUrl(d: Diagram): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(d.svg)}`;
}
