import type { ReactNode } from "react";

import { SCENES } from "@/lib/scenes";

import { SceneSvg, round, scatter, stager, type SceneProps } from "./scene-frame";

const SCENE = SCENES.frog;

/**
 * The pond, cut through like a page in a field guide: the sky and the banks
 * above the waterline, and below it the water itself, where the spawn
 * hatches and the tadpoles grow their legs.
 */
const WATER_Y = 296;

/** The bowl of the pond: its lip at the waterline, its floor near the bottom. */
const BOWL = `M248 ${WATER_Y} C 300 410, 360 528, 500 534 L 720 536 C 860 532, 905 420, 948 ${WATER_Y} Z`;

/** The pond floor, a soft line of silt along the bottom of the bowl. */
const FLOOR = "M318 470 C 380 528, 440 532, 520 534 L 720 536 C 800 534, 860 520, 902 470";

/** The left bank: grass sloping down to the water, over a cut face of earth. */
const LEFT_BANK = `M0 236 C 70 232, 150 238, 205 262 C 228 274, 240 288, 248 ${WATER_Y} C 300 410, 360 528, 500 534 L 500 560 L 0 560 Z`;
const LEFT_GRASS = "M0 236 C 70 232, 150 238, 205 262 C 228 274, 240 288, 252 300";

/** The right bank, a little higher, where the willow stands. */
const RIGHT_BANK = `M1200 226 C 1120 224, 1040 232, 990 252 C 966 264, 954 280, 948 ${WATER_Y} C 905 420, 860 532, 720 536 L 700 560 L 1200 560 Z`;
const RIGHT_GRASS = "M1200 226 C 1120 224, 1040 232, 990 252 C 966 264, 954 280, 944 300";

/** Where the lily pads float: [cx, R]. */
const PADS = {
  first: [420, 46],
  small: [522, 28],
  middle: [652, 42],
  far: [784, 44],
} as const;

/** A lily pad, seen a little from above: an ellipse with its notch towards you. */
function padPath(cx: number, cy: number, R: number) {
  const r = R * 0.26;
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${round(cx + R * Math.cos(a))} ${round(cy + r * Math.sin(a))}`;
  };
  return `M${cx} ${cy} L${at(104)} A${R} ${round(r)} 0 1 1 ${at(76)} Z`;
}

function Pad({ cx, R, y = WATER_Y - 3 }: { cx: number; R: number; y?: number }) {
  const r = R * 0.26;
  const veins = [130, 165, 200, 235, 270, 305, 340, 15, 50].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return `M${cx} ${y} L${round(cx + R * 0.9 * Math.cos(a))} ${round(y + r * 0.9 * Math.sin(a))}`;
  });
  return (
    <g data-fx="bob">
      <path d={padPath(cx, y + 2.5, R)} fill="var(--pond-pad-rim)" />
      <path d={padPath(cx, y, R)} fill="url(#pond-pad)" />
      <path d={veins.join(" ")} stroke="var(--pond-pad-vein)" strokeWidth={1} fill="none" />
      <ellipse cx={round(cx - R * 0.3)} cy={round(y - r * 0.35)} rx={round(R * 0.32)} ry={round(r * 0.28)} fill="var(--pond-pad-sheen)" />
    </g>
  );
}

/** A lily's stem, down through the water to the floor. */
function Stem({ cx, to = 528, sway = 14 }: { cx: number; to?: number; sway?: number }) {
  return (
    <path
      d={`M${cx} ${WATER_Y + 2} C ${cx + sway} ${WATER_Y + 70}, ${cx - sway} ${to - 90}, ${cx + 4} ${to}`}
      stroke="var(--pond-stem)"
      strokeWidth={2.4}
      fill="none"
      opacity={0.75}
    />
  );
}

/** A water lily in flower: two rings of pointed petals round a golden heart. */
function Lily({ cx, cy, s = 1, colour = "var(--pond-lily)" }: { cx: number; cy: number; s?: number; colour?: string }) {
  const petal = (len: number, w: number) =>
    `M0 0 C ${-w} ${-len * 0.35}, ${-w * 0.55} ${-len}, 0 ${-len} C ${w * 0.55} ${-len}, ${w} ${-len * 0.35}, 0 0 Z`;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      {[-72, -48, -24, 0, 24, 48, 72].map((deg) => (
        <path key={`b${deg}`} d={petal(19, 7)} transform={`rotate(${deg})`} fill="var(--pond-lily-back)" />
      ))}
      {[-56, -28, 0, 28, 56].map((deg) => (
        <path key={`f${deg}`} d={petal(15, 6)} transform={`rotate(${deg}) translate(0 1)`} fill={colour} />
      ))}
      <ellipse cx={0} cy={-3} rx={5} ry={3} fill="var(--pond-lily-heart)" />
      {[-3, -1, 1, 3].map((dx) => (
        <line key={dx} x1={dx} y1={-4} x2={dx * 1.4} y2={-8} stroke="var(--pond-lily-heart)" strokeWidth={1.2} strokeLinecap="round" />
      ))}
    </g>
  );
}

type FrogPose = "sit" | "sing";

/**
 * A frog sitting, side on, facing right (or left, `flip`), its feet at
 * (x, y). `tail` makes it a froglet; `toad` gives it warty brown skin.
 */
function Frog({
  x,
  y,
  s = 1,
  flip = false,
  pose = "sit",
  tail = false,
  toad = false,
  tilt = 0,
}: {
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
  pose?: FrogPose;
  tail?: boolean;
  toad?: boolean;
  /** Degrees nose-up, for a frog climbing. */
  tilt?: number;
}) {
  const skin = toad ? "var(--pond-toad)" : "var(--pond-frog)";
  const shade = toad ? "var(--pond-toad-dark)" : "var(--pond-frog-dark)";
  const spot = toad ? "var(--pond-toad-wart)" : "var(--pond-frog-spot)";
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})${tilt ? ` rotate(${-tilt})` : ""}`}>
      {tail && <path d="M-18 -6 C -28 -9, -38 -6, -46 -3 C -38 -2, -28 -1, -18 -3 Z" fill={shade} opacity={0.85} />}
      {/* The far hind leg, then the foot along the ground. */}
      <path d="M-17 -3 C -27 -6, -25 -18, -12 -17 C -4 -16, -2 -9, -6 -3 Z" fill={shade} />
      <path d="M-26 0 C -19 -3.5, -6 -3.5, 3 0 C -6 0.8, -19 0.8, -26 0 Z" fill={shade} />
      <path
        d="M-20 -6 C -22 -16, -10 -25, 4 -24 C 14 -24, 21 -21, 25 -15 C 28 -10, 25 -6, 19 -5 C 12 -3, 4 -2, -6 -2 C -14 -2, -19 -3, -20 -6 Z"
        fill={skin}
      />
      <path d="M2 -3 C 11 -3, 19 -5, 24 -10 C 23 -5, 16 -2, 4 -2 Z" fill="var(--pond-frog-belly)" />
      {/* The near thigh, folded against the body. */}
      <path d="M-17 -5 C -20 -13, -9 -18, -3 -12 C 0 -8, -3 -2, -10 -2 C -13 -2, -16 -3, -17 -5 Z" fill={shade} />
      <path d="M-15 -8 C -12 -12, -7 -13, -5 -11" stroke={skin} strokeWidth={1.2} fill="none" opacity={0.6} />
      {/* Spots, or a toad's warts. */}
      {(toad
        ? [
            [-8, -19, 1.6],
            [-1, -21, 1.3],
            [5, -19, 1.2],
            [-13, -14, 1.4],
            [0, -15, 1.1],
            [-5, -13, 1.2],
          ]
        : [
            [-7, -19, 2.1],
            [0, -21, 1.5],
            [-1, -15, 1.3],
          ]
      ).map(([cx, cy, r]) => (
        <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill={spot} />
      ))}
      {/* The front leg. */}
      <path d="M12 -7 C 13 -4, 14 -2, 14 0" stroke={shade} strokeWidth={3.2} strokeLinecap="round" fill="none" />
      <path d="M11 0.4 L 17 0.4" stroke={shade} strokeWidth={1.6} strokeLinecap="round" />
      {pose === "sing" && (
        <circle cx={20} cy={-6} r={7} fill="var(--pond-frog-sac)" stroke="var(--pond-frog-belly)" strokeWidth={0.8} />
      )}
      {/* The eye, high on the head, and the long mouth. */}
      <circle cx={13} cy={-23} r={6.2} fill={skin} />
      <circle cx={13.6} cy={-23.6} r={4.4} fill={toad ? "var(--pond-toad-eye)" : "var(--pond-eye-ring)"} />
      <ellipse cx={14.3} cy={-23.6} rx={2.7} ry={1.6} fill="var(--pond-eye)" />
      <circle cx={12.4} cy={-25.2} r={1.05} fill="#fff" opacity={0.9} />
      <path d="M25.5 -12.5 Q 20 -9.5 12 -11.5" stroke={shade} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <circle cx={23.2} cy={-16.8} r={0.7} fill={shade} />
    </g>
  );
}

/** A frog in the air between two pads, legs trailing. */
function Leaper({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(-18)`}>
      <path d="M-14 -2 C -26 2, -38 6, -50 4" stroke="var(--pond-frog-dark)" strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <path d="M-12 2 C -24 8, -34 14, -46 14" stroke="var(--pond-frog-dark)" strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <path d="M-52 2 L -58 0 M-52 4 L -58 6 M-48 13 L -54 12 M-48 15 L -53 18" stroke="var(--pond-frog-dark)" strokeWidth={1.6} strokeLinecap="round" />
      <ellipse cx={2} cy={0} rx={22} ry={10} fill="var(--pond-frog)" />
      <path d="M-12 6 C 0 10, 14 9, 22 4 C 16 9, 2 11, -10 8 Z" fill="var(--pond-frog-belly)" />
      <path d="M16 5 C 22 8, 26 9, 30 9" stroke="var(--pond-frog-dark)" strokeWidth={3} strokeLinecap="round" fill="none" />
      {[
        [-6, -4, 1.8],
        [2, -6, 1.4],
      ].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill="var(--pond-frog-spot)" />
      ))}
      <circle cx={14} cy={-8} r={5.4} fill="var(--pond-frog)" />
      <circle cx={14.5} cy={-8.4} r={3.8} fill="var(--pond-eye-ring)" />
      <ellipse cx={15.2} cy={-8.4} rx={2.3} ry={1.4} fill="var(--pond-eye)" />
      <circle cx={13.6} cy={-9.8} r={0.9} fill="#fff" />
    </g>
  );
}

/** A tadpole, swimming left: round head, wavering tail, maybe its first legs. */
export function Tadpole({ x, y, s = 1, legs = false, delay = 0 }: { x: number; y: number; s?: number; legs?: boolean; delay?: number }) {
  return (
    <g data-fx="swim" style={{ animationDelay: `${delay}s`, animationDuration: `${12 + (delay % 5)}s` }}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <path d="M5 -2 C 11 -6, 16 3, 25 -1 C 17 6, 11 -1, 5 3 Z" fill="var(--pond-tadpole-fin)" />
        <path d="M5 -1.2 C 11 -3.4, 16 1.6, 23 -0.6 C 16 3, 11 0.6, 5 1.6 Z" fill="var(--pond-tadpole)" />
        {legs && <path d="M5 3 L 9 7 L 12 6.5 M3 3.5 L 5 8 L 8 8.5" stroke="var(--pond-tadpole)" strokeWidth={1.3} strokeLinecap="round" fill="none" />}
        <ellipse cx={0} cy={0} rx={6.8} ry={5.2} fill="var(--pond-tadpole)" />
        <circle cx={-3.2} cy={-1.6} r={1.2} fill="var(--pond-tadpole-eye)" />
      </g>
    </g>
  );
}

/** A small silver fish, swimming left. */
function Minnow({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 C 6 -5.5, 16 -5.5, 22 -0.5 L 29 -5 L 27.5 0 L 29 5 L 22 0.5 C 16 5.5, 6 5.5, 0 0 Z" fill="var(--pond-minnow)" />
      <path d="M3 0.5 C 9 2, 16 2, 22 0.5" stroke="var(--pond-minnow-line)" strokeWidth={1} fill="none" />
      <circle cx={4} cy={-1.2} r={1} fill="var(--pond-eye)" />
    </g>
  );
}

/** A reed blade, from its foot at (x, y) up and over to one side. */
function Blade({ x, y, h, lean, w = 3.2, fill = "var(--pond-reed)" }: { x: number; y: number; h: number; lean: number; w?: number; fill?: string }) {
  return (
    <path
      d={`M${x - w} ${y} Q ${x - w * 0.4} ${y - h * 0.55} ${x + lean} ${y - h} Q ${x + w * 0.4} ${y - h * 0.55} ${x + w} ${y} Z`}
      fill={fill}
    />
  );
}

/** A cattail: a stalk, its brown head, and the thin spike above it. */
function Cattail({ x, y, h, lean = 0 }: { x: number; y: number; h: number; lean?: number }) {
  const top = y - h;
  return (
    <g>
      <path d={`M${x} ${y} Q ${x + lean * 0.3} ${y - h * 0.5} ${x + lean} ${top}`} stroke="var(--pond-reed-dark)" strokeWidth={2.4} fill="none" />
      <rect x={x + lean - 4.5} y={top + 4} width={9} height={30} rx={4.5} fill="var(--pond-cattail)" />
      <rect x={x + lean - 2.4} y={top + 7} width={2} height={22} rx={1} fill="var(--pond-cattail-light)" opacity={0.5} />
      <path d={`M${x + lean} ${top + 4} L ${x + lean + 0.5} ${top - 14}`} stroke="var(--pond-reed-dark)" strokeWidth={1.4} strokeLinecap="round" />
    </g>
  );
}

/** A strand of pondweed, up from the floor, with little leaves along it. */
export function Weed({ x, y, h, phase = 0 }: { x: number; y: number; h: number; phase?: number }) {
  const points: string[] = [];
  const leaves: ReactNode[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const px = round(x + Math.sin(t * 5 + phase) * 7 * t);
    const py = round(y - h * t);
    points.push(`${px} ${py}`);
    if (i > 1 && i < 10 && i % 2 === 0) {
      const side = i % 4 === 0 ? 1 : -1;
      leaves.push(
        <ellipse key={i} cx={round(px + side * 6)} cy={py} rx={7} ry={2.4} transform={`rotate(${side * -28} ${round(px + side * 6)} ${py})`} fill="var(--pond-weed-2)" />,
      );
    }
  }
  return (
    <g data-fx="sway">
      <path d={`M${points.join(" L")}`} stroke="var(--pond-weed)" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {leaves}
    </g>
  );
}

/** A smooth stone; `moss` puts a green cap on it. */
function Stone({ cx, cy, rx, ry, moss = false }: { cx: number; cy: number; rx: number; ry: number; moss?: boolean }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="var(--pond-stone)" />
      <ellipse cx={cx} cy={round(cy + ry * 0.35)} rx={round(rx * 0.92)} ry={round(ry * 0.6)} fill="var(--pond-stone-dark)" opacity={0.55} />
      <ellipse cx={round(cx - rx * 0.3)} cy={round(cy - ry * 0.4)} rx={round(rx * 0.35)} ry={round(ry * 0.25)} fill="var(--pond-stone-light)" opacity={0.6} />
      {moss && (
        <path
          d={`M${cx - rx * 0.85} ${cy - ry * 0.2} C ${cx - rx * 0.6} ${cy - ry * 1.15}, ${cx + rx * 0.5} ${cy - ry * 1.2}, ${cx + rx * 0.85} ${cy - ry * 0.25} C ${cx + rx * 0.4} ${cy - ry * 0.55}, ${cx - rx * 0.4} ${cy - ry * 0.5}, ${cx - rx * 0.85} ${cy - ry * 0.2} Z`}
          fill="var(--pond-moss)"
        />
      )}
    </g>
  );
}

/** A dragonfly, side on, hovering. */
function Dragonfly({ x, y, s = 1, colour = "var(--pond-dragonfly)" }: { x: number; y: number; s?: number; colour?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g data-fx="flutter">
        <ellipse cx={-4} cy={-7} rx={15} ry={3.6} transform="rotate(-14 -4 -7)" fill="var(--pond-wing)" stroke="var(--pond-wing-edge)" strokeWidth={0.6} />
        <ellipse cx={6} cy={-7} rx={14} ry={3.4} transform="rotate(12 6 -7)" fill="var(--pond-wing)" stroke="var(--pond-wing-edge)" strokeWidth={0.6} />
      </g>
      <path d="M-30 1 L 2 -1" stroke={colour} strokeWidth={2.6} strokeLinecap="round" />
      <ellipse cx={5} cy={-1.2} rx={5.5} ry={3} fill={colour} />
      <circle cx={11.5} cy={-1.8} r={3.2} fill="var(--pond-dragonfly-eye)" />
    </g>
  );
}

/** A butterfly, wings open. */
function Butterfly({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g data-fx="glide" style={{ animationDelay: `${delay}s` }}>
        <g data-fx="flutter" style={{ animationDelay: `${delay * 0.3}s` }}>
          <path d="M0 0 C -8 -14, -20 -12, -16 -2 C -14 3, -6 3, 0 0 Z" fill="var(--pond-butterfly)" />
          <path d="M0 0 C -6 4, -14 10, -9 12 C -4 13, -1 6, 0 0 Z" fill="var(--pond-butterfly-2)" />
          <path d="M0 0 C 8 -14, 20 -12, 16 -2 C 14 3, 6 3, 0 0 Z" fill="var(--pond-butterfly)" />
          <path d="M0 0 C 6 4, 14 10, 9 12 C 4 13, 1 6, 0 0 Z" fill="var(--pond-butterfly-2)" />
        </g>
        <ellipse cx={0} cy={1} rx={1.3} ry={6} fill="var(--pond-ink)" />
      </g>
    </g>
  );
}

/** A swallow, wings swept back. */
function Swallow({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 0 C -8 -6, -18 -8, -28 -4 C -18 -3, -10 0, -4 3 L -14 12 L -6 9 L 0 4 L 6 9 L 14 12 L 4 3 C 10 0, 18 -3, 28 -4 C 18 -8, 8 -6, 0 0 Z"
      fill="var(--pond-swallow)"
    />
  );
}

/** A soft cloud. */
function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="var(--pond-cloud)">
      <ellipse cx={0} cy={0} rx={46} ry={12} />
      <circle cx={-18} cy={-8} r={14} />
      <circle cx={6} cy={-14} r={18} />
      <circle cx={26} cy={-6} r={12} />
    </g>
  );
}

/** Iris: sword leaves and a yellow flower on a stalk. */
function Iris({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <g data-fx="sway">
      <Blade x={x - 4} y={y} h={h * 0.8} lean={-8} w={3} fill="var(--pond-iris-leaf)" />
      <Blade x={x + 4} y={y} h={h * 0.7} lean={7} w={3} fill="var(--pond-iris-leaf)" />
      <path d={`M${x} ${y} L ${x + 1} ${y - h}`} stroke="var(--pond-iris-leaf)" strokeWidth={2} />
      <g transform={`translate(${x + 1} ${y - h})`}>
        <path d="M0 0 C -10 2, -12 10, -6 12 C -2 10, -1 5, 0 0 Z" fill="var(--pond-iris)" />
        <path d="M0 0 C 10 2, 12 10, 6 12 C 2 10, 1 5, 0 0 Z" fill="var(--pond-iris)" />
        <path d="M0 0 C -4 -6, -2 -12, 0 -13 C 2 -12, 4 -6, 0 0 Z" fill="var(--pond-iris-dark)" />
      </g>
    </g>
  );
}

/** A fern: a curved midrib and leaflets along it. */
function Fern({ x, y, h, lean }: { x: number; y: number; h: number; lean: number }) {
  const leaflets: ReactNode[] = [];
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const px = round(x + lean * t * t);
    const py = round(y - h * t);
    const len = 13 * (1 - t * 0.7);
    leaflets.push(
      <path key={`l${i}`} d={`M${px} ${py} q ${-len} ${-2} ${-len - 2} ${-7}`} stroke="var(--pond-fern)" strokeWidth={2.6} strokeLinecap="round" fill="none" />,
      <path key={`r${i}`} d={`M${px} ${py} q ${len} ${-2} ${len + 2} ${-7}`} stroke="var(--pond-fern)" strokeWidth={2.6} strokeLinecap="round" fill="none" />,
    );
  }
  return (
    <g data-fx="sway">
      <path d={`M${x} ${y} Q ${x} ${y - h * 0.6} ${x + lean} ${y - h}`} stroke="var(--pond-fern-dark)" strokeWidth={1.8} fill="none" />
      {leaflets}
    </g>
  );
}

/** A small glowing point: a firefly, or a glowworm in the grass. */
function Glow({ x, y, r = 2.2, fx = "firefly", delay = 0 }: { x: number; y: number; r?: number; fx?: string; delay?: number }) {
  return (
    <g data-fx={fx} style={{ animationDelay: `${delay}s` }}>
      <circle cx={x} cy={y} r={r * 4.5} fill="url(#pond-firefly-glow)" />
      <circle cx={x} cy={y} r={r} fill="var(--pond-firefly)" />
    </g>
  );
}

/**
 * The frog pond (Eating the Frog). A quiet pond at the end of the day, cut
 * through so the water shows; sixty things come into it, one for each day
 * every frog is eaten: spawn that hatches, tadpoles that grow legs, froglets
 * that climb out onto the pads and become frogs, and the life of a pond
 * gathering round them, until at dusk the whole pond sings and the giant
 * lily opens in the moonlight.
 */
export function PondScene({ level, fresh = [], className, label = true }: SceneProps) {
  const { stage } = stager(SCENE, level, fresh);

  const stars = scatter(17, 70, { x: [0, 1200], y: [0, 190] });
  const pebbles = scatter(41, 34, { x: [360, 860], y: [518, 534] });
  const fireflies = scatter(73, 16, { x: [120, 1080], y: [150, 280] });
  const glowworms = [
    ...scatter(91, 7, { x: [20, 200], y: [238, 262] }),
    ...scatter(97, 7, { x: [1000, 1180], y: [228, 250] }),
  ];
  const bubbles = scatter(55, 7, { x: [560, 760], y: [340, 500] });

  const [p1, r1] = PADS.first;
  const [p2, r2] = PADS.small;
  const [p3, r3] = PADS.middle;
  const [p4, r4] = PADS.far;
  const PAD_TOP = WATER_Y - 3;

  return (
    <SceneSvg
      scene={SCENE}
      level={level}
      label={label}
      className={["pond-scene", className].filter(Boolean).join(" ")}
      defs={
        <>
          <linearGradient id="pond-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pond-sky-1)" />
            <stop offset="55%" stopColor="var(--pond-sky-2)" />
            <stop offset="100%" stopColor="var(--pond-sky-3)" />
          </linearGradient>
          <radialGradient id="pond-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="var(--pond-glow)" stopOpacity={0.95} />
            <stop offset="100%" stopColor="var(--pond-glow)" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="pond-water" gradientUnits="userSpaceOnUse" x1="0" y1={WATER_Y} x2="0" y2="540">
            <stop offset="0%" stopColor="var(--pond-water-1)" />
            <stop offset="45%" stopColor="var(--pond-water-2)" />
            <stop offset="100%" stopColor="var(--pond-water-3)" />
          </linearGradient>
          <linearGradient id="pond-soil" gradientUnits="userSpaceOnUse" x1="0" y1="230" x2="0" y2="560">
            <stop offset="0%" stopColor="var(--pond-soil-1)" />
            <stop offset="100%" stopColor="var(--pond-soil-2)" />
          </linearGradient>
          <linearGradient id="pond-pad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pond-pad-light)" />
            <stop offset="100%" stopColor="var(--pond-pad)" />
          </linearGradient>
          <linearGradient id="pond-ray" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pond-ray)" stopOpacity={0.7} />
            <stop offset="100%" stopColor="var(--pond-ray)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="pond-carp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pond-carp-light)" />
            <stop offset="100%" stopColor="var(--pond-carp)" />
          </linearGradient>
          <radialGradient id="pond-firefly-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="var(--pond-firefly)" stopOpacity={0.55} />
            <stop offset="100%" stopColor="var(--pond-firefly)" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="pond-moon-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="var(--pond-moon-glow)" stopOpacity={0.6} />
            <stop offset="100%" stopColor="var(--pond-moon-glow)" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="pond-giant-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="var(--pond-giant-glow)" stopOpacity={0.55} />
            <stop offset="100%" stopColor="var(--pond-giant-glow)" stopOpacity={0} />
          </radialGradient>
          <clipPath id="pond-water-clip">
            <path d={BOWL} />
          </clipPath>
        </>
      }
    >
      {/* ---------------------------------------------------------- the sky */}
      <rect width={1200} height={WATER_Y + 4} fill="url(#pond-sky)" />
      <circle cx={760} cy={232} r={230} fill="url(#pond-sun)" />

      {stage(
        "stars",
        <g>
          {stars.map((star, i) => (
            <circle
              key={i}
              cx={round(star.x)}
              cy={round(star.y)}
              r={round(0.6 + star.r * 1.2)}
              fill="var(--pond-star)"
              data-fx={i % 3 === 0 ? "twinkle" : undefined}
              style={i % 3 === 0 ? { animationDelay: `${round(star.r * 4)}s` } : undefined}
            />
          ))}
        </g>,
      )}
      {stage(
        "evening-star",
        <g data-fx="twinkle">
          <circle cx={868} cy={58} r={14} fill="url(#pond-moon-glow)" />
          <path d="M868 46 L 870.5 55.5 L 880 58 L 870.5 60.5 L 868 70 L 865.5 60.5 L 856 58 L 865.5 55.5 Z" fill="var(--pond-star)" />
        </g>,
      )}
      {stage(
        "moon",
        <g>
          <circle cx={470} cy={92} r={70} fill="url(#pond-moon-glow)" />
          <circle cx={470} cy={92} r={26} fill="var(--pond-moon)" />
          <circle cx={461} cy={86} r={5} fill="var(--pond-moon-shade)" opacity={0.5} />
          <circle cx={478} cy={100} r={3.6} fill="var(--pond-moon-shade)" opacity={0.45} />
          <circle cx={476} cy={81} r={2.4} fill="var(--pond-moon-shade)" opacity={0.4} />
        </g>,
      )}
      {stage(
        "clouds",
        <g>
          <g data-fx="drift">
            <Cloud x={230} y={78} s={0.9} />
          </g>
          <g data-fx="drift" style={{ animationDelay: "-9s" }}>
            <Cloud x={690} y={52} s={0.7} />
          </g>
          <g data-fx="drift" style={{ animationDelay: "-16s" }}>
            <Cloud x={1040} y={96} s={0.8} />
          </g>
        </g>,
      )}
      {stage(
        "swallows",
        <g data-fx="glide">
          <Swallow x={300} y={132} s={0.75} />
          <Swallow x={352} y={112} s={0.6} />
          <Swallow x={620} y={166} s={0.55} />
        </g>,
      )}

      {/* The far shore: hills, then the treeline, then the meadow at the water. */}
      <path d="M0 218 C 120 180, 240 196, 340 186 C 460 174, 560 204, 680 192 C 800 180, 900 160, 1010 176 C 1100 188, 1160 172, 1200 168 L 1200 300 L 0 300 Z" fill="var(--pond-hill)" />
      <path
        d="M0 246 C 30 232, 52 238, 70 228 C 92 216, 112 230, 132 222 C 160 210, 186 226, 210 220 C 240 212, 262 230, 300 228 C 340 226, 360 214, 392 220 C 430 228, 452 216, 486 222 C 520 228, 548 218, 580 224 C 620 232, 650 220, 690 226 C 730 232, 758 214, 800 218 C 840 222, 864 208, 900 214 C 940 220, 966 206, 1000 212 C 1040 218, 1080 204, 1120 210 C 1160 216, 1180 206, 1200 208 L 1200 300 L 0 300 Z"
        fill="var(--pond-trees)"
      />
      <path d="M0 270 C 200 262, 400 276, 600 272 C 800 268, 1000 262, 1200 266 L 1200 300 L 0 300 Z" fill="var(--pond-meadow)" />

      {stage(
        "willow",
        <g>
          {/* Trunk and the limbs that hold the crown. */}
          <path d="M1074 252 C 1070 220, 1066 196, 1070 160 C 1072 140, 1066 124, 1060 108" stroke="var(--pond-bark)" strokeWidth={13} strokeLinecap="round" fill="none" />
          <path d="M1068 176 C 1040 156, 1006 140, 966 136 M1070 150 C 1094 128, 1124 116, 1150 112 M1064 128 C 1040 104, 1012 92, 990 88" stroke="var(--pond-bark)" strokeWidth={6} strokeLinecap="round" fill="none" />
          {/* The crown: soft lobes, darker underneath. */}
          {[
            [1060, 96, 64, "var(--pond-willow-dark)"],
            [990, 116, 50, "var(--pond-willow-dark)"],
            [1130, 112, 52, "var(--pond-willow-dark)"],
            [1020, 86, 46, "var(--pond-willow)"],
            [1096, 82, 48, "var(--pond-willow)"],
            [956, 132, 34, "var(--pond-willow)"],
            [1166, 128, 34, "var(--pond-willow)"],
            [1058, 66, 34, "var(--pond-willow-light)"],
          ].map(([cx, cy, r, fill]) => (
            <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill={fill as string} />
          ))}
          {/* The hanging curtain: long strands of little leaves. */}
          {Array.from({ length: 34 }, (_, i) => {
            const x = 924 + i * 8;
            const centre = 1050;
            const top = 104 + Math.abs(x - centre) * 0.22 + Math.abs(Math.sin(i * 2.3)) * 12;
            const len = 92 + ((i * 41) % 70) - Math.abs(x - centre) * 0.18;
            const drift = (x - centre) * 0.04;
            return (
              <path
                key={i}
                data-fx={i % 4 === 0 ? "sway" : undefined}
                style={i % 4 === 0 ? { animationDelay: `${i % 7}s` } : undefined}
                d={`M${round(x)} ${round(top)} C ${round(x + drift)} ${round(top + len * 0.45)}, ${round(x + drift * 2 + 3)} ${round(top + len * 0.75)}, ${round(x + drift * 2)} ${round(top + len)}`}
                stroke={i % 3 === 0 ? "var(--pond-willow-light)" : i % 3 === 1 ? "var(--pond-willow)" : "var(--pond-willow-dark)"}
                strokeWidth={3.4}
                strokeDasharray="7 2.5"
                strokeLinecap="round"
                fill="none"
              />
            );
          })}
        </g>,
      )}
      {stage(
        "owl",
        <g transform="translate(1032 152)">
          <path d="M-18 15 L 22 18" stroke="var(--pond-bark)" strokeWidth={5} strokeLinecap="round" />
          <ellipse cx={0} cy={0} rx={11} ry={15} fill="var(--pond-owl)" />
          <path d="M-9 -12 L -6 -20 L -3 -13 M9 -12 L 6 -20 L 3 -13" fill="var(--pond-owl)" stroke="var(--pond-owl)" strokeWidth={2} />
          <circle cx={-4.5} cy={-6} r={4} fill="var(--pond-owl-eye)" />
          <circle cx={4.5} cy={-6} r={4} fill="var(--pond-owl-eye)" />
          <circle cx={-4.5} cy={-6} r={1.6} fill="var(--pond-ink)" />
          <circle cx={4.5} cy={-6} r={1.6} fill="var(--pond-ink)" />
          <path d="M0 -3 L -1.5 0 L 1.5 0 Z" fill="var(--pond-beak)" />
          <path d="M-6 5 Q 0 9 6 5 M-5 9 Q 0 12 5 9" stroke="var(--pond-owl-light)" strokeWidth={1.2} fill="none" />
        </g>,
      )}
      {stage(
        "kingfisher",
        <g>
          <path d="M1000 152 C 980 150, 956 152, 926 156" stroke="var(--pond-bark)" strokeWidth={3.5} strokeLinecap="round" fill="none" />
          <g transform="translate(944 150) scale(-1 1)">
          <path d="M-2 0 C -6 -8, -2 -16, 6 -17 C 12 -17, 15 -12, 14 -6 C 13 0, 8 4, 2 4 L -8 10 L -6 3 Z" fill="var(--pond-kingfisher)" />
          <path d="M2 4 C 8 3, 13 -1, 14 -6 C 12 2, 6 6, 0 6 Z" fill="var(--pond-kingfisher-belly)" />
          <path d="M13 -12 L 26 -9 L 13 -9 Z" fill="var(--pond-ink)" />
          <circle cx={9} cy={-12} r={1.4} fill="var(--pond-ink)" />
          <path d="M5 -10 L 10 -8" stroke="var(--pond-kingfisher-belly)" strokeWidth={2} strokeLinecap="round" />
          </g>
        </g>,
      )}

      {/* ---------------------------------------------- the banks and the earth */}
      <rect y={WATER_Y - 6} width={1200} height={560 - WATER_Y + 6} fill="url(#pond-soil)" />
      <path d={LEFT_BANK} fill="url(#pond-soil)" />
      <path d={RIGHT_BANK} fill="url(#pond-soil)" />
      <path d="M0 560 L 0 540 C 300 548, 900 548, 1200 540 L 1200 560 Z" fill="var(--pond-soil-2)" />
      {/* Roots and buried stones in the cut face. */}
      <g opacity={0.5}>
        <path d="M60 250 C 64 290, 52 320, 60 360 M120 246 C 126 280, 140 300, 132 340 M1100 238 C 1096 280, 1110 310, 1102 350 M1160 236 C 1164 270, 1150 296, 1158 330" stroke="var(--pond-root)" strokeWidth={2} fill="none" />
        {[
          [80, 420, 18, 10],
          [190, 470, 14, 8],
          [40, 500, 20, 11],
          [1060, 430, 16, 9],
          [1150, 480, 22, 12],
          [990, 500, 13, 7],
        ].map(([cx, cy, rx, ry]) => (
          <ellipse key={`${cx},${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} fill="var(--pond-soil-stone)" />
        ))}
      </g>
      <path d={LEFT_GRASS} stroke="var(--pond-grass)" strokeWidth={9} strokeLinecap="round" fill="none" />
      <path d={RIGHT_GRASS} stroke="var(--pond-grass)" strokeWidth={9} strokeLinecap="round" fill="none" />
      <path d="M0 234 C 70 230, 150 236, 205 260 L 205 268 C 150 244, 70 240, 0 244 Z" fill="var(--pond-grass)" />
      <path d="M1200 224 C 1120 222, 1040 230, 990 250 L 990 258 C 1040 238, 1120 232, 1200 234 Z" fill="var(--pond-grass)" />
      {/* Tufts of grass along both banks. */}
      {[
        [26, 236],
        [92, 234],
        [150, 240],
        [1030, 238],
        [1088, 228],
        [1150, 226],
      ].map(([x, y]) => (
        <g key={`${x}`}>
          <Blade x={x} y={y} h={16} lean={-5} w={2} fill="var(--pond-grass-dark)" />
          <Blade x={x + 5} y={y} h={20} lean={3} w={2} fill="var(--pond-grass)" />
          <Blade x={x + 10} y={y} h={13} lean={6} w={2} fill="var(--pond-grass-dark)" />
        </g>
      ))}
      <Stone cx={1004} cy={250} rx={26} ry={13} moss />

      {/* ------------------------------------------------------ the water */}
      <path d={BOWL} fill="url(#pond-water)" />
      <g clipPath="url(#pond-water-clip)">
        {stage(
          "rays",
          <g data-fx="shimmer">
            {[
              [330, 60],
              [470, 44],
              [610, 70],
              [760, 50],
            ].map(([x, w]) => (
              <path key={x} d={`M${x} ${WATER_Y} L ${x + w} ${WATER_Y} L ${x + w - 70} 540 L ${x - 110} 540 Z`} fill="url(#pond-ray)" />
            ))}
          </g>,
        )}
        <path d={FLOOR} stroke="var(--pond-silt)" strokeWidth={22} fill="none" opacity={0.9} />
        {stage(
          "pebbles",
          <g>
            {pebbles.map((pebble, i) => (
              <ellipse
                key={i}
                cx={round(pebble.x)}
                cy={round(pebble.y)}
                rx={round(3 + pebble.r * 5)}
                ry={round(2 + pebble.r * 2.5)}
                fill={i % 3 ? "var(--pond-pebble)" : "var(--pond-pebble-2)"}
              />
            ))}
          </g>,
        )}
        {stage(
          "pondweed",
          <g>
            <Weed x={440} y={528} h={150} phase={0} />
            <Weed x={468} y={530} h={110} phase={1.4} />
            <Weed x={742} y={530} h={170} phase={2.2} />
            <Weed x={774} y={528} h={120} phase={0.7} />
            <Weed x={612} y={534} h={90} phase={3.1} />
          </g>,
        )}
        {/* Lily stems reach down to the floor. */}
        {stage("pad", <Stem cx={p1} to={510} />, {}, "-stem")}
        {stage("pads", <g><Stem cx={p2} to={530} sway={-10} /><Stem cx={p3} to={534} /><Stem cx={p4} to={526} sway={-12} /></g>, {}, "-stem")}

        {stage(
          "spawn",
          <g>
            <path d="M296 318 C 300 340, 296 356, 304 372" stroke="var(--pond-weed)" strokeWidth={2.4} fill="none" />
            {[
              [312, 330],
              [322, 336],
              [306, 340],
              [318, 346],
              [330, 344],
              [312, 352],
              [326, 354],
              [338, 334],
              [300, 328],
              [334, 324],
              [322, 324],
              [340, 348],
            ].map(([cx, cy]) => (
              <g key={`${cx},${cy}`}>
                <circle cx={cx} cy={cy} r={6} fill="var(--pond-spawn)" stroke="var(--pond-spawn-edge)" strokeWidth={0.6} />
                <circle cx={cx + 0.6} cy={cy + 0.4} r={1.8} fill="var(--pond-spawn-dot)" />
              </g>
            ))}
          </g>,
        )}
        {stage(
          "hatchlings",
          <g>
            <Tadpole x={372} y={346} s={0.55} delay={1} />
            <Tadpole x={392} y={362} s={0.5} delay={4} />
            <Tadpole x={360} y={372} s={0.5} delay={7} />
          </g>,
        )}
        {stage(
          "tadpoles",
          <g>
            <Tadpole x={548} y={392} s={0.85} delay={0} />
            <Tadpole x={584} y={378} s={0.8} delay={2.2} />
            <Tadpole x={612} y={402} s={0.9} delay={5.1} />
            <Tadpole x={566} y={418} s={0.75} delay={3.4} />
            <Tadpole x={640} y={386} s={0.8} delay={6.3} />
            <Tadpole x={528} y={410} s={0.7} delay={8.1} />
          </g>,
        )}
        {stage(
          "back-legs",
          <g>
            <Tadpole x={486} y={454} s={1} legs delay={1.5} />
            <Tadpole x={520} y={470} s={0.95} legs delay={4.6} />
            <Tadpole x={458} y={478} s={0.9} legs delay={9.2} />
          </g>,
        )}
        {stage(
          "minnows",
          <g data-fx="swim" style={{ animationDuration: "18s" }}>
            <Minnow x={720} y={392} s={0.8} />
            <Minnow x={750} y={380} s={0.7} />
            <Minnow x={746} y={404} s={0.75} />
            <Minnow x={780} y={392} s={0.7} />
            <Minnow x={776} y={414} s={0.65} />
          </g>,
        )}
        {stage(
          "froglet",
          <g data-fx="rise" style={{ animationDuration: "20s" }}>
            <Frog x={604} y={350} s={0.62} flip tail />
          </g>,
        )}
        {stage(
          "snail",
          <g>
            <Stone cx={724} cy={522} rx={22} ry={11} />
            <g transform="translate(712 507)">
              <path d="M-12 4 C -6 2, 6 2, 12 4 L 14 6 L -14 6 Z" fill="var(--pond-snail-body)" />
              <path d="M10 3 L 15 -3 M12 3 L 18 -1" stroke="var(--pond-snail-body)" strokeWidth={1.2} strokeLinecap="round" />
              <circle cx={-1} cy={-3} r={8} fill="var(--pond-snail)" />
              <path d="M-1 -3 m -5 0 a 5 5 0 1 1 5 5 a 3 3 0 1 1 -3 -3" stroke="var(--pond-snail-line)" strokeWidth={1.2} fill="none" />
            </g>
          </g>,
        )}
        {stage(
          "newt",
          <g transform="translate(470 506)" data-fx="glide" style={{ animationDuration: "22s" }}>
            <path d="M-26 0 C -16 -5, 6 -6, 18 -3 C 24 -2, 28 0, 30 2 C 26 3, 22 3, 18 3 C 6 6, -16 6, -26 0 Z" fill="var(--pond-newt)" />
            <path d="M-26 0 C -36 -2, -46 2, -54 0 C -46 4, -36 5, -26 2 Z" fill="var(--pond-newt)" />
            <path d="M-14 4 C -4 6, 10 6, 20 3" stroke="var(--pond-newt-belly)" strokeWidth={2.2} fill="none" />
            <path d="M14 3 L 18 10 M8 4 L 4 11 M-12 4 L -8 11 M-18 3 L -22 10" stroke="var(--pond-newt)" strokeWidth={2} strokeLinecap="round" />
            <circle cx={24} cy={-1} r={1.3} fill="var(--pond-ink)" />
          </g>,
        )}
        {stage(
          "beetle",
          <g transform="translate(798 452)">
            <ellipse cx={-14} cy={0} rx={5} ry={4} fill="var(--pond-bubble)" stroke="var(--pond-bubble-edge)" strokeWidth={0.8} />
            <ellipse cx={0} cy={0} rx={12} ry={7} fill="var(--pond-beetle)" />
            <path d="M-11 0 L 11 0" stroke="var(--pond-beetle-edge)" strokeWidth={1} />
            <path d="M-4 6 L -10 12 M2 6 L 0 13 M6 5 L 12 11" stroke="var(--pond-beetle)" strokeWidth={1.6} strokeLinecap="round" />
            <path d="M-12 0 C -10 -7, 10 -7, 12 0" stroke="var(--pond-beetle-edge)" strokeWidth={1.4} fill="none" />
          </g>,
        )}
        {stage(
          "crayfish",
          <g>
            <g transform="translate(560 516)">
              <path d="M10 6 C 18 4, 26 -2, 30 -8 C 32 -4, 30 0, 26 2 M12 8 C 20 8, 28 6, 34 2 C 34 6, 30 8, 26 9" stroke="var(--pond-crayfish)" strokeWidth={2.6} fill="none" strokeLinecap="round" />
              <path d="M28 -10 C 34 -14, 40 -10, 36 -6 C 33 -4, 30 -6, 28 -10 Z M32 0 C 40 -2, 44 4, 38 6 C 35 7, 33 4, 32 0 Z" fill="var(--pond-crayfish)" />
              <path d="M30 -10 L 46 -20 M32 -9 L 50 -14" stroke="var(--pond-crayfish)" strokeWidth={0.8} />
            </g>
            <Stone cx={560} cy={520} rx={30} ry={15} />
          </g>,
        )}
        {stage(
          "carp",
          <g data-fx="swim" style={{ animationDuration: "26s", animationDelay: "-6s" }}>
            <g transform="translate(628 470)">
              <path d="M0 0 C 10 -14, 36 -16, 54 -4 L 70 -14 L 66 0 L 70 14 L 54 4 C 36 16, 10 14, 0 0 Z" fill="url(#pond-carp)" />
              <path d="M22 -12 C 28 -20, 36 -20, 40 -12 Z" fill="var(--pond-carp)" />
              <path d="M18 6 C 22 12, 28 12, 30 8 Z" fill="var(--pond-carp)" />
              <path d="M16 -8 C 18 -2, 18 4, 16 9" stroke="var(--pond-carp-line)" strokeWidth={1.2} fill="none" />
              {[26, 34, 42].map((x) => (
                <path key={x} d={`M${x} -6 q 3 3 0 6`} stroke="var(--pond-carp-line)" strokeWidth={0.9} fill="none" opacity={0.6} />
              ))}
              <circle cx={7} cy={-2} r={1.6} fill="var(--pond-ink)" />
              <path d="M2 2 C -2 4, -4 6, -6 6" stroke="var(--pond-carp-line)" strokeWidth={0.8} fill="none" />
            </g>
          </g>,
        )}
        {stage(
          "beetle",
          <g>
            {bubbles.map((bubble, i) => (
              <circle
                key={i}
                cx={round(bubble.x)}
                cy={round(bubble.y)}
                r={round(1.4 + bubble.r * 2)}
                fill="none"
                stroke="var(--pond-bubble-edge)"
                strokeWidth={0.8}
                data-fx="rise"
                style={{ animationDelay: `${round(bubble.r * 12)}s`, animationDuration: "9s" }}
              />
            ))}
          </g>,
          {},
          "-bubbles",
        )}
      </g>

      {/* The surface, seen just from above: a thin bright band across the water. */}
      <path d={`M250 ${WATER_Y} C 400 ${WATER_Y - 7}, 800 ${WATER_Y - 7}, 946 ${WATER_Y} C 800 ${WATER_Y + 5}, 400 ${WATER_Y + 5}, 250 ${WATER_Y} Z`} fill="var(--pond-surface)" />
      <path d={`M252 ${WATER_Y} L 944 ${WATER_Y}`} stroke="var(--pond-surface-line)" strokeWidth={1.4} />

      {stage(
        "moon-path",
        <g data-fx="shimmer">
          {[
            [430, 24],
            [462, 40],
            [506, 18],
            [446, 14],
          ].map(([x, w], i) => (
            <ellipse key={x} cx={x} cy={WATER_Y - 1 + (i % 2)} rx={w} ry={1.6} fill="var(--pond-moonlight)" />
          ))}
        </g>,
      )}
      {stage(
        "rings",
        <g>
          {[
            [560, 18],
            [712, 22],
          ].map(([x, r]) => (
            <g key={x} data-fx="ripple" style={{ animationDelay: `${x % 3}s` }}>
              <ellipse cx={x} cy={WATER_Y} rx={r} ry={r * 0.18} fill="none" stroke="var(--pond-surface-line)" strokeWidth={1.2} />
              <ellipse cx={x} cy={WATER_Y} rx={r * 0.55} ry={r * 0.1} fill="none" stroke="var(--pond-surface-line)" strokeWidth={1} />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "crowfoot",
        <g>
          {[
            [318, 0.9],
            [340, 0.7],
            [362, 1],
            [580, 0.8],
            [866, 0.9],
            [890, 0.7],
          ].map(([x, s]) => (
            <g key={x} transform={`translate(${x} ${WATER_Y - 2}) scale(${s})`}>
              <ellipse cx={-6} cy={2} rx={6} ry={1.6} fill="var(--pond-pad)" />
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse key={deg} cx={0} cy={-3} rx={2.4} ry={1.4} transform={`rotate(${deg} 0 -1)`} fill="var(--pond-crowfoot)" />
              ))}
              <circle cx={0} cy={-1} r={1.2} fill="var(--pond-lily-heart)" />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "ducks",
        <g data-fx="drift" style={{ animationDuration: "40s" }}>
          <g transform={`translate(572 ${WATER_Y - 6}) scale(0.9)`}>
            <path d="M-22 0 C -22 -10, -6 -14, 10 -10 C 18 -8, 22 -4, 24 0 C 10 4, -10 4, -22 0 Z" fill="var(--pond-duck)" />
            <path d="M-12 -6 C -4 -10, 8 -10, 14 -6 C 6 -4, -4 -4, -12 -6 Z" fill="var(--pond-duck-wing)" />
            <circle cx={16} cy={-16} r={7} fill="var(--pond-duck-head)" />
            <path d="M22 -16 L 30 -14 L 22 -12 Z" fill="var(--pond-beak)" />
            <circle cx={18} cy={-18} r={1.2} fill="var(--pond-ink)" />
            <path d="M12 -10 L 14 -6" stroke="var(--pond-duck-head)" strokeWidth={5} />
          </g>
          {[
            [536, 0.42],
            [512, 0.38],
            [490, 0.4],
          ].map(([x, s]) => (
            <g key={x} transform={`translate(${x} ${WATER_Y - 3}) scale(${s})`}>
              <path d="M-18 0 C -18 -10, 10 -12, 18 0 C 6 4, -8 4, -18 0 Z" fill="var(--pond-duckling)" />
              <circle cx={12} cy={-12} r={8} fill="var(--pond-duckling)" />
              <path d="M19 -12 L 25 -10 L 19 -9 Z" fill="var(--pond-beak)" />
              <circle cx={14} cy={-14} r={1.6} fill="var(--pond-ink)" />
            </g>
          ))}
        </g>,
      )}

      {/* The lily pads, and what sits on them. */}
      {stage("pad", <Pad cx={p1} R={r1} />)}
      {stage(
        "pads",
        <g>
          <Pad cx={p2} R={r2} />
          <Pad cx={p3} R={r3} />
          <Pad cx={p4} R={r4} />
        </g>,
      )}
      {stage("lily", <Lily cx={p1 - 12} cy={PAD_TOP - 1} s={1.05} />)}
      {stage(
        "lilies",
        <g>
          <Lily cx={p4 + 14} cy={PAD_TOP - 1} s={0.95} colour="var(--pond-lily-pink)" />
          <Lily cx={p3 - 18} cy={PAD_TOP - 1} s={0.8} />
        </g>,
      )}
      {stage(
        "buds",
        <g>
          <Lily cx={p2} cy={PAD_TOP - 1} s={0.6} colour="var(--pond-lily-pink)" />
          <Lily cx={p1 + 22} cy={PAD_TOP} s={0.55} colour="var(--pond-lily-pink)" />
          <Lily cx={p4 - 24} cy={PAD_TOP} s={0.55} />
        </g>,
      )}
      {stage(
        "striders",
        <g>
          {[478, 718, 860].map((x) => (
            <g key={x} transform={`translate(${x} ${WATER_Y - 2})`}>
              <ellipse cx={0} cy={0} rx={5} ry={1.4} fill="var(--pond-ink)" />
              <path d="M-3 0 L -11 -4 L -16 1 M-1 0 L -6 3 L -12 4 M3 0 L 10 -4 L 15 1 M1 0 L 6 3 L 12 4" stroke="var(--pond-ink)" strokeWidth={0.8} fill="none" />
              <ellipse cx={-16} cy={1.5} rx={2.5} ry={0.6} fill="var(--pond-surface-line)" />
              <ellipse cx={15} cy={1.5} rx={2.5} ry={0.6} fill="var(--pond-surface-line)" />
            </g>
          ))}
        </g>,
      )}

      {/* The log, half in the water at the left, and the turtle's stone on the right. */}
      {stage(
        "log",
        <g>
          <path d="M196 262 L 400 300 L 396 318 L 190 278 Z" fill="var(--pond-log)" />
          <path d="M198 264 L 398 302" stroke="var(--pond-log-light)" strokeWidth={2} opacity={0.7} />
          <path d="M230 272 L 260 277 M300 284 L 336 291 M352 294 L 372 298" stroke="var(--pond-log-dark)" strokeWidth={1.4} />
          <ellipse cx={193} cy={270} rx={6} ry={9} fill="var(--pond-log-end)" />
          <ellipse cx={193} cy={270} rx={3} ry={5} fill="none" stroke="var(--pond-log-dark)" strokeWidth={0.8} />
          <path d="M260 276 C 262 268, 270 266, 272 262" stroke="var(--pond-grass)" strokeWidth={2} fill="none" />
        </g>,
      )}
      {stage("climber", <Frog x={300} y={287} s={0.55} tail tilt={14} />)}
      {stage("log-frog", <Frog x={360} y={292} s={0.82} />)}
      {stage(
        "turtle",
        <g>
          <Stone cx={892} cy={WATER_Y + 2} rx={30} ry={13} />
          <g transform={`translate(890 ${WATER_Y - 9})`}>
            <path d="M-20 4 C -20 -12, 18 -12, 20 4 Z" fill="var(--pond-turtle-shell)" />
            <path d="M-12 -4 L -4 -8 L 6 -8 L 13 -3 M-14 2 L -8 -4 M0 -8 L 0 3 M8 -6 L 14 2" stroke="var(--pond-turtle-line)" strokeWidth={1.1} fill="none" />
            <path d="M18 2 C 24 -2, 30 -2, 32 2 C 30 5, 24 5, 18 4 Z" fill="var(--pond-turtle)" />
            <circle cx={28} cy={0} r={0.9} fill="var(--pond-ink)" />
            <path d="M-14 4 L -16 7 M12 4 L 14 7" stroke="var(--pond-turtle)" strokeWidth={3} strokeLinecap="round" />
          </g>
        </g>,
      )}

      {/* Plants along the banks. */}
      {stage(
        "reeds",
        <g>
          {[
            [198, 268, 120, -10],
            [212, 274, 150, 6],
            [226, 280, 100, -4],
            [184, 264, 92, -14],
            [240, 288, 130, 12],
          ].map(([x, y, h, lean]) => (
            <g key={x} data-fx="sway" style={{ animationDelay: `${x % 4}s` }}>
              <Blade x={x} y={y} h={h} lean={lean} fill={x % 2 ? "var(--pond-reed)" : "var(--pond-reed-dark)"} />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "cattails",
        <g>
          {[
            [956, 276, 120, 6],
            [972, 266, 150, -4],
            [988, 258, 100, 10],
          ].map(([x, y, h, lean]) => (
            <g key={x} data-fx="sway" style={{ animationDelay: `${x % 3}s` }}>
              <Blade x={x - 6} y={y} h={h * 0.8} lean={-12} w={2.6} fill="var(--pond-reed-dark)" />
              <Cattail x={x} y={y} h={h} lean={lean} />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "irises",
        <g>
          <Iris x={134} y={240} h={62} />
          <Iris x={156} y={245} h={74} />
          <Iris x={176} y={252} h={56} />
        </g>,
      )}
      {stage(
        "ferns",
        <g>
          <Fern x={58} y={237} h={60} lean={-18} />
          <Fern x={78} y={236} h={72} lean={10} />
          <Fern x={100} y={236} h={54} lean={22} />
        </g>,
      )}
      {stage(
        "marigolds",
        <g>
          {[
            [1022, 240],
            [1044, 236],
            [1068, 232],
          ].map(([x, y]) => (
            <g key={x}>
              <ellipse cx={x - 6} cy={y + 2} rx={9} ry={5} fill="var(--pond-marigold-leaf)" />
              <ellipse cx={x + 7} cy={y + 3} rx={8} ry={4.5} fill="var(--pond-marigold-leaf)" />
              <path d={`M${x} ${y} L ${x} ${y - 12}`} stroke="var(--pond-marigold-leaf)" strokeWidth={1.8} />
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse key={deg} cx={x} cy={y - 16} rx={3} ry={4.6} transform={`rotate(${deg} ${x} ${y - 12})`} fill="var(--pond-marigold)" />
              ))}
              <circle cx={x} cy={y - 12} r={2.2} fill="var(--pond-marigold-heart)" />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "forget-me-nots",
        <g>
          {[
            [16, 238],
            [62, 236],
            [180, 254],
            [226, 280],
            [1180, 226],
            [1120, 228],
            [960, 270],
          ].map(([x, y], i) => (
            <g key={x}>
              {[
                [0, 0],
                [6, -4],
                [11, 1],
              ].map(([dx, dy]) => (
                <g key={dx} transform={`translate(${x + dx} ${y - 6 + dy - (i % 2) * 2})`}>
                  {[0, 72, 144, 216, 288].map((deg) => (
                    <circle key={deg} cx={0} cy={-2} r={1.5} transform={`rotate(${deg})`} fill="var(--pond-forget)" />
                  ))}
                  <circle cx={0} cy={0} r={0.9} fill="var(--pond-lily-heart)" />
                </g>
              ))}
            </g>
          ))}
        </g>,
      )}

      {/* Life above the water. */}
      {stage("first-frog", <Frog x={p3 + 4} y={PAD_TOP - 1} s={1.05} />)}
      {stage("singer", <Frog x={p4 - 8} y={PAD_TOP - 1} s={1} flip pose="sing" />)}
      {stage("stone-frog", <Frog x={1006} y={240} s={0.75} flip />)}
      {stage(
        "toad",
        <g>
          <Frog x={104} y={239} s={0.85} toad />
        </g>,
      )}
      {stage("tree-frog", <Frog x={214} y={200} s={0.5} tilt={62} />)}
      {stage("reed-frog", <Frog x={238} y={290} s={0.62} flip />)}
      {stage(
        "frogs",
        <g>
          <Frog x={p1 + 16} y={PAD_TOP} s={0.82} flip />
          <Frog x={p2 + 4} y={PAD_TOP} s={0.6} />
          <Frog x={940} y={276} s={0.6} flip />
        </g>,
      )}
      {stage("leaper", <Leaper x={590} y={254} s={0.85} />)}
      {stage(
        "chorus",
        <g>
          {[
            [p3 + 32, PAD_TOP - 14],
            [p4 - 34, PAD_TOP - 12],
            [p1 + 38, PAD_TOP - 10],
            [1030, 228],
            [384, 270],
          ].map(([x, y], i) => (
            <g key={x} data-fx="ripple" style={{ animationDelay: `${(i * 0.6) % 3}s` }}>
              <path d={`M${x} ${y - 6} q 6 6 0 12`} stroke="var(--pond-song)" strokeWidth={1.6} fill="none" strokeLinecap="round" />
              <path d={`M${x + 6} ${y - 10} q 9 10 0 20`} stroke="var(--pond-song)" strokeWidth={1.4} fill="none" strokeLinecap="round" />
            </g>
          ))}
          {/* Every frog sings with its throat out: the sacs, drawn over them. */}
          <circle cx={p3 + 25} cy={PAD_TOP - 7} r={6.5} fill="var(--pond-frog-sac)" />
          <circle cx={1006 - 15} cy={235} r={5} fill="var(--pond-frog-sac)" />
        </g>,
      )}
      {stage(
        "heron",
        <g transform="translate(1100 232)">
          <path d="M-4 0 L -8 -40 M6 0 L 2 -40" stroke="var(--pond-heron-leg)" strokeWidth={2.4} strokeLinecap="round" />
          <path d="M-12 1 L -2 1 M0 1 L 10 1" stroke="var(--pond-heron-leg)" strokeWidth={2} strokeLinecap="round" />
          <path d="M-28 -58 C -26 -76, 4 -82, 16 -66 C 20 -58, 14 -42, -2 -40 C -14 -38, -26 -44, -28 -58 Z" fill="var(--pond-heron)" />
          <path d="M-26 -56 C -20 -66, -4 -70, 10 -64 C 2 -56, -14 -52, -26 -56 Z" fill="var(--pond-heron-dark)" />
          <path d="M-28 -58 L -40 -50 L -26 -52" fill="var(--pond-heron-dark)" />
          <path d="M10 -70 C 18 -84, 6 -96, 12 -110" stroke="var(--pond-heron)" strokeWidth={7} strokeLinecap="round" fill="none" />
          <ellipse cx={15} cy={-113} rx={8} ry={6} fill="var(--pond-heron)" />
          <path d="M22 -114 L 44 -110 L 22 -109 Z" fill="var(--pond-heron-beak)" />
          <path d="M10 -116 L -6 -112" stroke="var(--pond-heron-dark)" strokeWidth={2} strokeLinecap="round" />
          <circle cx={17} cy={-115} r={1.2} fill="var(--pond-ink)" />
        </g>,
      )}

      {stage("dragonfly", <g data-fx="glide"><Dragonfly x={540} y={196} s={1.1} /></g>)}
      {stage(
        "damselflies",
        <g>
          <g data-fx="glide" style={{ animationDelay: "-4s" }}>
            <Dragonfly x={392} y={232} s={0.65} colour="var(--pond-damsel)" />
          </g>
          <g data-fx="glide" style={{ animationDelay: "-8s" }}>
            <Dragonfly x={740} y={222} s={0.6} colour="var(--pond-damsel)" />
          </g>
        </g>,
      )}
      {stage(
        "butterflies",
        <g>
          <Butterfly x={110} y={176} s={0.9} />
          <Butterfly x={176} y={150} s={0.7} delay={3} />
        </g>,
      )}
      {stage(
        "bees",
        <g>
          {[
            [1040, 206],
            [1076, 214],
            [150, 196],
          ].map(([x, y], i) => (
            <g key={x} data-fx="firefly" style={{ animationDelay: `${i * 1.3}s`, animationDuration: "5s" }}>
              <g transform={`translate(${x} ${y})`}>
                <ellipse cx={-1} cy={-4} rx={3.4} ry={2.2} fill="var(--pond-wing)" stroke="var(--pond-wing-edge)" strokeWidth={0.5} />
                <ellipse cx={0} cy={0} rx={5} ry={3.4} fill="var(--pond-bee)" />
                <path d="M-1.5 -3.2 L -1.5 3.2 M1.5 -3.2 L 1.5 3.2" stroke="var(--pond-ink)" strokeWidth={1.2} />
                <circle cx={4.6} cy={-0.4} r={1.6} fill="var(--pond-ink)" />
              </g>
            </g>
          ))}
        </g>,
      )}
      {stage(
        "mayflies",
        <g>
          {[
            [660, 236],
            [690, 222],
            [712, 244],
            [676, 256],
            [730, 228],
          ].map(([x, y], i) => (
            <g key={x} data-fx="firefly" style={{ animationDelay: `${i * 0.9}s`, animationDuration: "4s" }}>
              <path d={`M${x} ${y} l 6 -1 M${x + 6} ${y - 1} l 6 4 M${x + 6} ${y - 1} l 7 2`} stroke="var(--pond-mayfly)" strokeWidth={0.9} strokeLinecap="round" />
              <ellipse cx={x + 3} cy={y - 4} rx={2} ry={3.6} fill="var(--pond-wing)" />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "fireflies",
        <g>
          {fireflies.map((point, i) => (
            <Glow key={i} x={round(point.x)} y={round(point.y)} r={round(1.6 + point.r)} delay={round(point.r * 6)} />
          ))}
        </g>,
      )}
      {stage(
        "glowworms",
        <g>
          {glowworms.map((point, i) => (
            <Glow key={i} x={round(point.x)} y={round(point.y)} r={1.4} fx="twinkle" delay={round(point.r * 4)} />
          ))}
        </g>,
      )}

      {/* The last: a giant lily opens in the moonlight, nearest of all. */}
      {stage(
        "giant-lily",
        <g>
          <circle cx={566} cy={WATER_Y - 20} r={90} fill="url(#pond-giant-glow)" />
          <path d={`M480 ${WATER_Y + 2} C 480 ${WATER_Y - 16}, 652 ${WATER_Y - 16}, 652 ${WATER_Y + 2} C 652 ${WATER_Y + 18}, 480 ${WATER_Y + 18}, 480 ${WATER_Y + 2} Z`} fill="var(--pond-pad-rim)" />
          <ellipse cx={566} cy={WATER_Y + 1} rx={84} ry={13} fill="url(#pond-pad)" />
          <path d={`M482 ${WATER_Y} C 482 ${WATER_Y - 8}, 650 ${WATER_Y - 8}, 650 ${WATER_Y}`} stroke="var(--pond-pad-light)" strokeWidth={2.4} fill="none" />
          {[-60, -30, 0, 30, 60].map((dx) => (
            <path key={dx} d={`M566 ${WATER_Y + 1} L ${566 + dx * 1.3} ${WATER_Y + (Math.abs(dx) > 40 ? 6 : 10)}`} stroke="var(--pond-pad-vein)" strokeWidth={1} />
          ))}
          <Lily cx={566} cy={WATER_Y - 4} s={1.9} colour="var(--pond-giant)" />
        </g>,
      )}
    </SceneSvg>
  );
}
