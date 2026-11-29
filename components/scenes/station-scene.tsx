import { SCENES } from "@/lib/scenes";

import { SceneSvg, round, scatter, stager, type SceneProps } from "./scene-frame";

const SCENE = SCENES.development;

/** The Earth: a circle so large only its rim shows, across the bottom. */
const EARTH = { cx: 600, cy: 2460, r: 2020 } as const;

/** How high the Earth's rim is at x. */
const rimY = (x: number) => round(EARTH.cy - Math.sqrt(EARTH.r * EARTH.r - (x - EARTH.cx) * (x - EARTH.cx)));

/** The rim as an open path from x0 to x1, for light along its edge. */
function rimPath(x0: number, x1: number, step = 20) {
  const points: string[] = [];
  for (let x = x0; x <= x1; x += step) points.push(`${x} ${rimY(x)}`);
  return `M${points.join(" L")}`;
}

/** How tall the aurora stands at x: a slow swell, tallest in its middle. */
function auroraHeight(x: number, phase: number) {
  // Tapers to nothing at both ends, so the curtain has no hard edge.
  const swell = Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 110) / 330)));
  return swell * (52 + 12 * Math.sin(x / 23 + phase));
}

/** The aurora's curtain: a wavy top over the rim, closed along the rim. */
function auroraPath(x0: number, x1: number, phase: number) {
  const top: string[] = [];
  const foot: string[] = [];
  for (let x = x0; x <= x1; x += 10) {
    top.push(`${x} ${round(rimY(x) - auroraHeight(x, phase))}`);
    foot.unshift(`${x} ${round(rimY(x) + 2)}`);
  }
  return `M${top.join(" L")} L${foot.join(" L")} Z`;
}

/** The station's spine: a truss across the top, modules hung under its middle. */
const TRUSS_TOP = 144;
const TRUSS_H = 12;
const CHAIN_Y = 290;
const PANEL_W = 46;
const PANELS: readonly (readonly [number, number])[] = [
  [52, 136],
  [164, 248],
];

/** Where each solar wing stands on the truss. */
const WINGS = { "wing-1": 370, "wing-2": 830, "wing-3": 300, "wing-4": 900 } as const;

/** A module seen side on: a ribbed cylinder. */
function Cylinder({ x, y, w, h, ribs = 4 }: { x: number; y: number; w: number; h: number; ribs?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={5} fill="url(#station-hull)" />
      {Array.from({ length: ribs }, (_, i) => {
        const at = round(x + ((i + 1) * w) / (ribs + 1));
        return <line key={i} x1={at} y1={y + 2} x2={at} y2={y + h - 2} stroke="var(--station-rib)" strokeWidth={1.2} />;
      })}
      <rect x={x} y={y} width={w} height={h} rx={5} fill="none" stroke="var(--station-hull-dark)" strokeWidth={1} opacity={0.55} />
    </g>
  );
}

/** A spherical node joining modules. */
function Node({ cx, r = 21 }: { cx: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={CHAIN_Y} r={r} fill="url(#station-hull)" />
      <circle cx={cx} cy={CHAIN_Y} r={r} fill="none" stroke="var(--station-hull-dark)" strokeWidth={1} opacity={0.55} />
      <ellipse cx={cx} cy={CHAIN_Y} rx={r * 0.38} ry={r} fill="none" stroke="var(--station-rib)" strokeWidth={1.2} />
    </g>
  );
}

/** A pair of solar panels on a mast through the truss, with the gimbal that turns them. */
function Wing({ cx }: { cx: number }) {
  return (
    <g>
      <rect x={cx - 1.5} y={PANELS[0][0] - 4} width={3} height={PANELS[1][1] - PANELS[0][0] + 8} fill="var(--station-truss-line)" />
      {PANELS.map(([y0, y1]) => {
        const cells: string[] = [`M${cx} ${y0} L${cx} ${y1}`];
        for (let y = y0 + 12; y < y1; y += 12) cells.push(`M${cx - PANEL_W / 2} ${y} L${cx + PANEL_W / 2} ${y}`);
        return (
          <g key={y0}>
            <rect x={cx - PANEL_W / 2} y={y0} width={PANEL_W} height={y1 - y0} rx={1.5} fill="url(#station-solar)" />
            <path d={cells.join(" ")} stroke="var(--station-solar-cell)" strokeWidth={1} />
            {/* A sheen across the glass. */}
            <path
              d={`M${cx - PANEL_W / 2} ${y0 + 26} L${cx - PANEL_W / 2 + 18} ${y0} L${cx - PANEL_W / 2 + 30} ${y0} L${cx - PANEL_W / 2} ${y0 + 44} Z`}
              fill="var(--station-sheen)"
            />
            <rect x={cx - PANEL_W / 2} y={y0} width={PANEL_W} height={y1 - y0} rx={1.5} fill="none" stroke="var(--station-solar-frame)" strokeWidth={1.5} />
          </g>
        );
      })}
      <rect x={cx - 8} y={TRUSS_TOP - 5} width={16} height={TRUSS_H + 10} rx={2} fill="var(--station-hull-shade)" />
      <circle cx={cx} cy={TRUSS_TOP + TRUSS_H / 2} r={3} fill="var(--station-hull-dark)" />
    </g>
  );
}

/** A length of open truss. */
function Truss({ x0, x1 }: { x0: number; x1: number }) {
  const zig: string[] = [];
  for (let x = x0; x + 12 <= x1; x += 12) {
    zig.push(`M${x} ${TRUSS_TOP} L${x + 6} ${TRUSS_TOP + TRUSS_H} L${x + 12} ${TRUSS_TOP}`);
  }
  return (
    <g>
      <rect x={x0} y={TRUSS_TOP} width={x1 - x0} height={TRUSS_H} fill="var(--station-truss)" />
      <path d={zig.join(" ")} stroke="var(--station-truss-line)" strokeWidth={1.2} fill="none" />
      <path
        d={`M${x0} ${TRUSS_TOP} L${x1} ${TRUSS_TOP} M${x0} ${TRUSS_TOP + TRUSS_H} L${x1} ${TRUSS_TOP + TRUSS_H}`}
        stroke="var(--station-truss-line)"
        strokeWidth={1.6}
      />
    </g>
  );
}

/** Three white panels on a stalk, shedding heat to space. */
function Radiator({ cx }: { cx: number }) {
  return (
    <g>
      <rect x={cx - 2} y={70} width={4} height={TRUSS_TOP - 70} fill="var(--station-truss-line)" />
      {[70, 94, 118].map((y) => (
        <g key={y}>
          <rect x={cx - 30} y={y} width={60} height={18} rx={1.5} fill="var(--station-radiator)" stroke="var(--station-radiator-line)" strokeWidth={1} />
          {[-20, -10, 0, 10, 20].map((dx) => (
            <line key={dx} x1={cx + dx} y1={y + 2} x2={cx + dx} y2={y + 16} stroke="var(--station-radiator-line)" strokeWidth={0.8} />
          ))}
        </g>
      ))}
    </g>
  );
}

/** A streak of light: a meteor, pointing the way it falls. */
function Streak({ x, y, length = 46, delay = 0 }: { x: number; y: number; length?: number; delay?: number }) {
  return (
    <g data-fx="meteor" style={{ animationDelay: `${delay}s` }}>
      <line x1={x} y1={y} x2={round(x + length)} y2={round(y - length / 2)} stroke="url(#station-streak)" strokeWidth={2} strokeLinecap="round" />
      <circle cx={x} cy={y} r={1.6} fill="var(--station-star)" />
    </g>
  );
}

/** A small satellite: a gold box with a panel either side. */
function Satellite({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect x={-26} y={-4} width={18} height={8} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.8} />
      <rect x={8} y={-4} width={18} height={8} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.8} />
      <line x1={-8} y1={0} x2={8} y2={0} stroke="var(--station-truss-line)" strokeWidth={1.4} />
      <rect x={-6} y={-6} width={12} height={12} rx={1.5} fill="var(--station-gold)" />
      <rect x={-6} y={2} width={12} height={4} fill="var(--station-gold-shade)" />
      <circle cx={0} cy={-9} r={2.4} fill="var(--station-hull)" />
    </g>
  );
}

/**
 * The orbital station (Development). The curve of the Earth and an empty
 * orbit, and sixty things that come into it, one more for each day you learn
 * something: a core module, then truss, solar wings, labs and a cupola, ships
 * that dock and a crew that steps outside, while the sky fills in around it
 * (the moon, a comet, the Milky Way) and the Earth below lights its cities.
 * At the last, the sun comes up over the Earth's rim and catches the whole
 * station.
 */
export function StationScene({ level, fresh = [], className, label = true }: SceneProps) {
  const { stage } = stager(SCENE, level, fresh);

  const faint = scatter(11, 70, { x: [0, 1200], y: [0, 440] });
  const bright = scatter(29, 64, { x: [0, 1200], y: [0, 420] });
  const dust = scatter(47, 90, { x: [-80, 1280], y: [150, 196] });
  // City lights only where the Earth is in shadow, and only on the Earth.
  const onNight = (seed: number, count: number, x: [number, number]) =>
    scatter(seed, count, { x, y: [440, 560] }).filter((p) => p.y > rimY(p.x) + 3);
  const cities = onNight(61, 70, [0, 470]);
  const moreCities = onNight(83, 90, [0, 640]);

  return (
    <SceneSvg
      scene={SCENE}
      level={level}
      label={label}
      className={["station-scene", className].filter(Boolean).join(" ")}
      defs={
        <>
          <linearGradient id="station-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--station-sky-1)" />
            <stop offset="58%" stopColor="var(--station-sky-2)" />
            <stop offset="100%" stopColor="var(--station-sky-3)" />
          </linearGradient>
          <linearGradient id="station-ocean" gradientUnits="userSpaceOnUse" x1="0" y1="440" x2="0" y2="560">
            <stop offset="0%" stopColor="var(--station-ocean)" />
            <stop offset="100%" stopColor="var(--station-ocean-deep)" />
          </linearGradient>
          <linearGradient id="station-night" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="760" y2="0">
            <stop offset="0%" stopColor="var(--station-night)" stopOpacity="0.8" />
            <stop offset="62%" stopColor="var(--station-night)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--station-night)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="station-hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--station-hull)" />
            <stop offset="62%" stopColor="var(--station-hull-shade)" />
            <stop offset="100%" stopColor="var(--station-hull-dark)" />
          </linearGradient>
          <linearGradient id="station-solar" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--station-solar-2)" />
            <stop offset="100%" stopColor="var(--station-solar-1)" />
          </linearGradient>
          <linearGradient id="station-streak" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--station-star)" stopOpacity="1" />
            <stop offset="100%" stopColor="var(--station-star)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="station-comet" x1="1" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--station-comet)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--station-comet)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="station-aurora" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--station-aurora-1)" stopOpacity="0.85" />
            <stop offset="55%" stopColor="var(--station-aurora-1)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--station-aurora-2)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="station-trail" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--station-trail)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--station-trail)" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="station-ray" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--station-sun)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--station-sun)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="station-rim" gradientUnits="userSpaceOnUse" x1="780" y1="0" x2="1200" y2="0">
            <stop offset="0%" stopColor="var(--station-rim)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--station-rim)" stopOpacity="1" />
          </linearGradient>
          <radialGradient id="station-glow">
            <stop offset="0%" stopColor="var(--station-window-glow)" stopOpacity="0.75" />
            <stop offset="100%" stopColor="var(--station-window-glow)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-green-glow">
            <stop offset="0%" stopColor="var(--station-green)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--station-green)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-red-glow">
            <stop offset="0%" stopColor="var(--station-red)" stopOpacity="0.8" />
            <stop offset="100%" stopColor="var(--station-red)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-thrust">
            <stop offset="0%" stopColor="var(--station-thrust)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="var(--station-thrust)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-sun-glow">
            <stop offset="0%" stopColor="var(--station-sun)" stopOpacity="1" />
            <stop offset="18%" stopColor="var(--station-sun-glow)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--station-sun-glow)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-dawn" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="var(--station-rim)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--station-rim)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-nebula-1">
            <stop offset="0%" stopColor="var(--station-nebula-1)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--station-nebula-1)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-nebula-2">
            <stop offset="0%" stopColor="var(--station-nebula-2)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--station-nebula-2)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-milky">
            <stop offset="0%" stopColor="var(--station-milky)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--station-milky)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-galaxy">
            <stop offset="0%" stopColor="var(--station-star)" stopOpacity="0.95" />
            <stop offset="30%" stopColor="var(--station-galaxy)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="var(--station-galaxy)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="station-plant-glow">
            <stop offset="0%" stopColor="var(--station-plant)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--station-plant)" stopOpacity="0" />
          </radialGradient>
          <clipPath id="station-earth">
            <circle cx={EARTH.cx} cy={EARTH.cy} r={EARTH.r} />
          </clipPath>
        </>
      }
    >
      {/* The sky, and the faint stars that are always there. */}
      <g>
        <title>{SCENE.base}</title>
        <rect width="1200" height="560" fill="url(#station-sky)" />
        {faint.map((s, i) => (
          <circle key={i} cx={round(s.x)} cy={round(s.y)} r={round(0.4 + s.r * 0.7)} fill="var(--station-star)" opacity={round(0.25 + s.r * 0.35)} />
        ))}
      </g>

      {/* The far sky: the Milky Way, a nebula, the stars. */}
      {stage(
        "milky-way",
        <g transform="rotate(-12 600 172)">
          <ellipse cx={600} cy={172} rx={820} ry={54} fill="url(#station-milky)" />
          <ellipse cx={560} cy={174} rx={520} ry={20} fill="url(#station-milky)" />
          {dust.map((s, i) => (
            <circle key={i} cx={round(s.x)} cy={round(s.y)} r={round(0.3 + s.r * 0.6)} fill="var(--station-star)" opacity={round(0.35 + s.r * 0.45)} />
          ))}
        </g>,
      )}
      {stage(
        "nebula",
        <g>
          <ellipse cx={250} cy={150} rx={200} ry={110} fill="url(#station-nebula-1)" />
          <ellipse cx={360} cy={212} rx={150} ry={80} fill="url(#station-nebula-2)" />
          <ellipse cx={170} cy={210} rx={110} ry={70} fill="url(#station-nebula-2)" />
          <ellipse cx={300} cy={110} rx={90} ry={50} fill="url(#station-nebula-1)" />
        </g>,
      )}
      {stage(
        "stars",
        bright.map((s, i) => (
          <circle
            key={i}
            data-fx="twinkle"
            cx={round(s.x)}
            cy={round(s.y)}
            r={round(0.7 + s.r * 1.1)}
            fill="var(--station-star)"
            style={{ animationDelay: `${(s.r * 4).toFixed(2)}s` }}
          />
        )),
      )}
      {stage(
        "galaxy",
        <g transform="rotate(-24 1050 255)">
          <ellipse cx={1050} cy={255} rx={40} ry={14} fill="url(#station-galaxy)" />
          <path d="M1050 255 C1068 246 1086 252 1084 262 M1050 255 C1032 264 1014 258 1016 248" stroke="var(--station-galaxy)" strokeWidth={2.2} fill="none" opacity={0.6} strokeLinecap="round" />
          <circle cx={1050} cy={255} r={2.6} fill="var(--station-star)" />
        </g>,
      )}
      {stage(
        "planet",
        <g transform="rotate(-18 165 100)">
          <path d="M139 100 A26 6.5 0 0 1 191 100" stroke="var(--station-ring)" strokeWidth={2.4} fill="none" />
          <circle cx={165} cy={100} r={14} fill="var(--station-planet)" />
          <path d="M165 86 A14 14 0 0 1 165 114 A9 14 0 0 0 165 86 Z" fill="var(--station-planet-shade)" opacity={0.7} />
          <path d="M139 100 A26 6.5 0 0 0 191 100" stroke="var(--station-ring)" strokeWidth={2.4} fill="none" />
        </g>,
      )}
      {stage(
        "moon",
        <g>
          <circle cx={1040} cy={115} r={46} fill="var(--station-moon)" opacity={0.12} />
          <circle cx={1040} cy={115} r={34} fill="var(--station-moon)" />
          <circle cx={1028} cy={104} r={7} fill="var(--station-crater)" />
          <circle cx={1052} cy={122} r={5} fill="var(--station-crater)" />
          <circle cx={1046} cy={98} r={3.4} fill="var(--station-crater)" />
          <circle cx={1030} cy={128} r={4} fill="var(--station-crater)" />
          <path d="M1040 81 A34 34 0 0 0 1040 149 A22 34 0 0 1 1040 81 Z" fill="var(--station-moon-shade)" opacity={0.65} />
        </g>,
      )}
      {stage(
        "moon-lights",
        <g>
          {[
            [1022, 126],
            [1027, 136],
            [1017, 114],
            [1031, 142],
          ].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={5} fill="url(#station-glow)" data-fx="glow" style={{ animationDelay: `${i * 0.7}s` }} />
              <circle cx={x} cy={y} r={1.2} fill="var(--station-window)" />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "comet",
        <g>
          <path d="M205 212 L108 168 L114 160 Z" fill="url(#station-comet)" />
          <path d="M205 212 L120 182 L122 176 Z" fill="url(#station-comet)" opacity={0.6} />
          <circle cx={205} cy={212} r={7} fill="var(--station-comet)" opacity={0.3} />
          <circle cx={205} cy={212} r={3.2} fill="var(--station-comet)" />
        </g>,
      )}
      {stage("shooting-star", <Streak x={1150} y={190} length={60} delay={1.5} />)}
      {stage(
        "meteor-shower",
        <g>
          {[
            [320, 52, 0],
            [520, 80, 2.2],
            [760, 40, 4.1],
            [960, 70, 5.6],
            [1120, 120, 7.3],
          ].map(([x, y, delay]) => (
            <Streak key={x} x={x} y={y} length={40} delay={delay} />
          ))}
        </g>,
      )}
      {stage(
        "satellite-train",
        <g data-fx="drift">
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} cx={round(118 + i * 13)} cy={round(292 - i * 2.6)} r={1.3} fill="var(--station-star)" opacity={0.85} />
          ))}
        </g>,
      )}

      {/* The sun, behind the rim until it rises. */}
      {stage(
        "sunrise",
        <g>
          <circle cx={1040} cy={494} r={230} fill="url(#station-sun-glow)" data-fx="glow" />
          <g data-fx="rays">
            {[-58, -34, -12, 12, 36].map((angle, i) => (
              <path
                key={angle}
                d={`M1040 494 L1036 ${i % 2 ? 360 : 330} L1044 ${i % 2 ? 360 : 330} Z`}
                fill="url(#station-ray)"
                transform={`rotate(${angle} 1040 494)`}
              />
            ))}
          </g>
          <circle cx={1040} cy={494} r={22} fill="var(--station-sun)" />
        </g>,
      )}

      {/* The Earth: ocean, land, and the night side on the left. */}
      <g clipPath="url(#station-earth)">
        <title>{SCENE.base}</title>
        <rect x={0} y={420} width={1200} height={140} fill="url(#station-ocean)" />
        <path d="M60 520 C120 492 210 488 290 500 C350 509 390 498 430 506 C460 514 470 540 450 560 L40 560 Z" fill="var(--station-land)" />
        <path d="M180 520 C220 508 268 510 300 522 C280 534 230 536 190 530 Z" fill="var(--station-land-2)" opacity={0.8} />
        <path d="M690 470 C740 456 800 458 850 470 C900 482 960 476 1010 490 C1050 502 1060 530 1040 560 L700 560 C680 530 670 492 690 470 Z" fill="var(--station-land)" />
        <path d="M760 486 C800 476 850 480 880 494 C860 508 800 510 770 500 Z" fill="var(--station-land-2)" opacity={0.85} />
        {stage(
          "clouds",
          <g data-fx="drift">
            {[
              [320, 476, 90, 5],
              [520, 456, 120, 4],
              [640, 466, 70, 3.5],
              [900, 470, 110, 5],
              [1030, 486, 80, 4],
              [420, 500, 60, 3],
              [760, 506, 90, 4],
              [180, 500, 70, 3.5],
            ].map(([x, y, rx, ry], i) => (
              <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="var(--station-cloud)" />
            ))}
          </g>,
        )}
        {stage(
          "storm",
          <g transform="translate(866 512) scale(0.7, 0.45)" opacity={0.75}>
            <g data-fx="spin">
              <path d="M0 0 C10 -2 14 -10 6 -15 C-6 -20 -22 -8 -20 6 C-18 20 4 26 18 16" stroke="var(--station-cloud)" strokeWidth={4} fill="none" strokeLinecap="round" />
              <path d="M0 0 C-8 3 -12 10 -4 14 C8 18 24 6 22 -8 C20 -22 -2 -26 -16 -16" stroke="var(--station-cloud)" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.8} />
              <circle r={3.4} fill="var(--station-ocean-deep)" />
            </g>
          </g>,
        )}
        {stage(
          "lightning",
          <g>
            <circle cx={880} cy={514} r={18} fill="var(--station-cloud)" data-fx="flash" />
            <path d="M884 504 L878 514 L884 514 L878 524" stroke="var(--station-sun)" strokeWidth={1.6} fill="none" data-fx="flash" />
          </g>,
        )}
        <rect x={0} y={420} width={1200} height={140} fill="url(#station-night)" />
        {stage(
          "city-lights",
          <g>
            {cities.map((s, i) => (
              <circle key={i} cx={round(s.x)} cy={round(s.y)} r={round(0.7 + s.r * 1)} fill="var(--station-city)" opacity={round(0.6 + s.r * 0.4)} />
            ))}
          </g>,
        )}
        {stage(
          "more-cities",
          <g>
            {moreCities.map((s, i) => (
              <circle key={i} cx={round(s.x)} cy={round(s.y)} r={round(0.6 + s.r * 1.3)} fill="var(--station-city)" opacity={round(0.45 + s.r * 0.5)} />
            ))}
            {[
              [150, 520],
              [330, 508],
              [420, 530],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r={9} fill="url(#station-glow)" data-fx="glow" />
            ))}
          </g>,
        )}
      </g>

      {/* The thin blue line, the aurora above it, and the dawn on the rim. */}
      {stage(
        "atmosphere",
        <g fill="none">
          <circle cx={EARTH.cx} cy={EARTH.cy} r={EARTH.r + 30} stroke="var(--station-atmo-outer)" strokeWidth={36} opacity={0.14} />
          <circle cx={EARTH.cx} cy={EARTH.cy} r={EARTH.r + 12} stroke="var(--station-atmo-outer)" strokeWidth={18} opacity={0.3} />
          <circle cx={EARTH.cx} cy={EARTH.cy} r={EARTH.r + 2} stroke="var(--station-atmo)" strokeWidth={5} opacity={0.9} />
        </g>,
      )}
      {stage(
        "aurora",
        <g data-fx="shimmer">
          <path d={auroraPath(110, 440, 0)} fill="url(#station-aurora)" />
          <path d={auroraPath(170, 400, 2.1)} fill="url(#station-aurora)" opacity={0.6} />
          {Array.from({ length: 22 }, (_, i) => {
            const x = 126 + i * 14;
            return (
              <line
                key={i}
                x1={x}
                y1={round(rimY(x) - auroraHeight(x, 0) + 6)}
                x2={x}
                y2={round(rimY(x))}
                stroke="var(--station-aurora-1)"
                strokeWidth={1.2}
                opacity={0.25}
              />
            );
          })}
        </g>,
      )}
      {stage(
        "first-light",
        <g>
          <ellipse cx={1060} cy={rimY(1060)} rx={360} ry={70} fill="url(#station-dawn)" />
          <path d={rimPath(780, 1200)} stroke="url(#station-rim)" strokeWidth={4} fill="none" strokeLinecap="round" />
        </g>,
      )}
      {stage(
        "sunrise",
        <g>
          <path d="M1000 494 L1080 494 M1040 470 L1040 518" stroke="var(--station-sun)" strokeWidth={1.4} opacity={0.8} />
          <circle cx={1040} cy={rimY(1040) - 2} r={10} fill="var(--station-sun)" opacity={0.9} />
        </g>,
        {},
        "-flare",
      )}

      {/* What rises from the Earth, and what passes between it and the station. */}
      {stage(
        "rocket",
        <g>
          <path d={`M300 ${rimY(300)} C304 440 310 412 322 388`} stroke="url(#station-trail)" strokeWidth={5} fill="none" strokeLinecap="round" />
          <g transform="translate(324 384) rotate(24)">
            <circle cx={0} cy={10} r={7} fill="url(#station-thrust)" data-fx="glow" />
            <rect x={-3} y={-12} width={6} height={18} rx={2} fill="var(--station-hull)" />
            <path d="M-3 -12 L0 -19 L3 -12 Z" fill="var(--station-red)" />
            <path d="M-3 2 L-6 7 L-3 6 Z M3 2 L6 7 L3 6 Z" fill="var(--station-hull-dark)" />
          </g>
        </g>,
      )}
      {stage("satellite", <g data-fx="drift"><Satellite x={190} y={332} /></g>)}
      {stage(
        "weather-sat",
        <g data-fx="bob">
          <g transform="translate(770 410) rotate(-8)">
            <rect x={-10} y={-5} width={20} height={10} rx={3} fill="url(#station-hull)" />
            <rect x={10} y={-3} width={22} height={6} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.6} />
            <circle cx={-12} cy={0} r={3} fill="var(--station-hull-dark)" />
          </g>
        </g>,
      )}
      {stage(
        "telescope",
        <g transform="translate(1000 372) rotate(-16)">
          <rect x={-30} y={-24} width={20} height={14} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.8} />
          <rect x={-30} y={10} width={20} height={14} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.8} />
          <rect x={-34} y={-8} width={56} height={16} rx={3} fill="url(#station-hull)" />
          <rect x={-10} y={-8} width={6} height={16} fill="var(--station-gold)" opacity={0.85} />
          <path d="M22 -8 L30 -14 L32 -12 L24 -6 Z" fill="var(--station-hull-shade)" />
          <ellipse cx={22} cy={0} rx={2} ry={7} fill="var(--station-hull-dark)" />
        </g>,
      )}
      {stage(
        "supply-ship",
        <g>
          <g transform="translate(905 346) rotate(-10)">
            <circle cx={30} cy={0} r={14} fill="url(#station-thrust)" data-fx="glow" />
            <rect x={-6} y={-18} width={18} height={10} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.6} />
            <rect x={-6} y={8} width={18} height={10} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.6} />
            <rect x={-18} y={-8} width={42} height={16} rx={4} fill="url(#station-hull)" />
            <path d="M-18 -8 L-28 -3 L-28 3 L-18 8 Z" fill="var(--station-hull-shade)" />
            <rect x={20} y={-6} width={6} height={12} fill="var(--station-hull-dark)" />
          </g>
        </g>,
      )}

      {/* The station. Wings first, so the truss and its gimbals sit over them. */}
      {stage("wing-3", <Wing cx={WINGS["wing-3"]} />)}
      {stage("wing-1", <Wing cx={WINGS["wing-1"]} />)}
      {stage("wing-2", <Wing cx={WINGS["wing-2"]} />)}
      {stage("wing-4", <Wing cx={WINGS["wing-4"]} />)}
      {stage("radiator-left", <Radiator cx={480} />)}
      {stage("radiator-right", <Radiator cx={720} />)}
      {stage(
        "dish",
        <g>
          <rect x={598} y={104} width={4} height={TRUSS_TOP - 104} fill="var(--station-truss-line)" />
          <g transform="rotate(-28 606 98)">
            <path d="M584 98 A22 9 0 0 0 628 98 Z" fill="var(--station-hull)" stroke="var(--station-hull-dark)" strokeWidth={1} />
            <line x1={606} y1={98} x2={606} y2={84} stroke="var(--station-hull-dark)" strokeWidth={1.4} />
            <circle cx={606} cy={83} r={2} fill="var(--station-hull-dark)" />
          </g>
        </g>,
      )}
      {stage(
        "beacon",
        <g>
          <circle cx={600} cy={104} r={10} fill="url(#station-red-glow)" data-fx="twinkle" />
          <circle cx={600} cy={104} r={2.6} fill="var(--station-red)" />
        </g>,
      )}
      {stage("truss-left", <Truss x0={256} x1={440} />)}
      {stage("truss-right", <Truss x0={760} x1={944} />)}
      {stage("truss-center", <Truss x0={440} x1={760} />)}
      {stage(
        "running-lights",
        <g>
          {[
            [262, "red"],
            [336, "white"],
            [452, "white"],
            [548, "white"],
            [652, "white"],
            [748, "white"],
            [866, "white"],
            [938, "green"],
          ].map(([x, colour], i) => (
            <g key={i} data-fx="twinkle" style={{ animationDelay: `${(i * 0.45).toFixed(2)}s` }}>
              {colour !== "white" && <circle cx={x} cy={TRUSS_TOP + TRUSS_H / 2} r={8} fill={`url(#station-${colour}-glow)`} />}
              <circle
                cx={x}
                cy={TRUSS_TOP + TRUSS_H / 2}
                r={2}
                fill={colour === "red" ? "var(--station-red)" : colour === "green" ? "var(--station-green)" : "var(--station-window)"}
              />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "pylon",
        <g>
          <rect x={593} y={TRUSS_TOP + TRUSS_H} width={14} height={270 - TRUSS_TOP - TRUSS_H} fill="var(--station-truss)" />
          <path
            d={Array.from({ length: 9 }, (_, i) => {
              const y = TRUSS_TOP + TRUSS_H + i * 12.6;
              return `M593 ${round(y)} L607 ${round(y + 6.3)} L593 ${round(y + 12.6)}`;
            }).join(" ")}
            stroke="var(--station-truss-line)"
            strokeWidth={1.1}
            fill="none"
          />
          <path d={`M593 ${TRUSS_TOP + TRUSS_H} L593 270 M607 ${TRUSS_TOP + TRUSS_H} L607 270`} stroke="var(--station-truss-line)" strokeWidth={1.4} />
        </g>,
      )}

      {/* The modules, end to end under the pylon. */}
      {stage(
        "airlock",
        <g>
          <rect x={522} y={244} width={22} height={28} rx={6} fill="url(#station-hull)" />
          <rect x={522} y={244} width={22} height={28} rx={6} fill="none" stroke="var(--station-hull-dark)" strokeWidth={1} opacity={0.55} />
          <ellipse cx={533} cy={246} rx={8} ry={2.4} fill="var(--station-hull-dark)" />
        </g>,
      )}
      {stage(
        "capsule",
        <g>
          <rect x={408} y={282} width={14} height={16} fill="var(--station-hull-shade)" />
          <path d="M410 274 L410 306 L372 299 Q352 290 372 281 Z" fill="url(#station-hull)" />
          <path d="M410 274 L410 306" stroke="var(--station-hull-dark)" strokeWidth={4} />
          <circle cx={388} cy={290} r={3.4} fill="var(--station-hull-dark)" />
        </g>,
      )}
      {stage(
        "cargo",
        <g>
          <rect x={778} y={282} width={14} height={16} fill="var(--station-hull-shade)" />
          <rect x={814} y={258} width={30} height={16} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.8} />
          <rect x={814} y={306} width={30} height={16} rx={1} fill="url(#station-solar)" stroke="var(--station-solar-frame)" strokeWidth={0.8} />
          <Cylinder x={790} y={276} w={72} h={28} ribs={3} />
          <path d="M862 280 L872 284 L872 296 L862 300 Z" fill="var(--station-hull-dark)" />
        </g>,
      )}
      {stage("lab-left", <Cylinder x={420} y={274} w={92} h={32} ribs={4} />)}
      {stage("lab-right", <Cylinder x={688} y={274} w={92} h={32} ribs={4} />)}
      {stage("node-left", <Node cx={533} />)}
      {stage("node-right", <Node cx={667} />)}
      {stage(
        "cupola",
        <g>
          <path d="M653 309 L681 309 L678 322 Q667 333 656 322 Z" fill="var(--station-hull-shade)" stroke="var(--station-hull-dark)" strokeWidth={1} />
          <path d="M658 312 L676 312 L674 320 Q667 327 660 320 Z" fill="var(--station-glass)" />
          <path d="M667 312 L667 326 M659 317 L675 317" stroke="var(--station-hull-dark)" strokeWidth={0.8} />
        </g>,
      )}
      {stage(
        "core",
        <g>
          <Cylinder x={555} y={270} w={90} h={40} ribs={3} />
          <rect x={555} y={270} width={7} height={40} rx={3} fill="var(--station-hull-dark)" opacity={0.5} />
          <rect x={638} y={270} width={7} height={40} rx={3} fill="var(--station-hull-dark)" opacity={0.5} />
        </g>,
      )}
      {stage(
        "gold-foil",
        <g fill="var(--station-gold)">
          {[420, 504, 688, 772].map((x) => (
            <rect key={x} x={x} y={274} width={8} height={32} rx={2} opacity={0.9} />
          ))}
          <rect x={568} y={302} width={64} height={6} rx={2} opacity={0.85} />
          <rect x={568} y={305} width={64} height={3} fill="var(--station-gold-shade)" />
        </g>,
      )}
      {stage(
        "core-lights",
        <g>
          {[576, 593, 610, 627].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy={286} r={8} fill="url(#station-glow)" data-fx="glow" style={{ animationDelay: `${i * 0.8}s` }} />
              <circle cx={x} cy={286} r={3.2} fill="var(--station-window)" stroke="var(--station-hull-dark)" strokeWidth={0.8} />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "lab-lights",
        <g>
          {[434, 452, 470, 702, 720, 738, 756].map((x) => (
            <g key={x}>
              <rect x={x - 6} y={278} width={18} height={14} rx={3} fill="url(#station-glow)" />
              <rect x={x} y={282} width={7} height={5} rx={1} fill="var(--station-window)" />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "greenhouse",
        <g>
          <rect x={432} y={293} width={60} height={20} rx={6} fill="url(#station-plant-glow)" />
          <rect x={436} y={295} width={52} height={8} rx={2} fill="var(--station-plant-light)" />
          {[440, 448, 456, 464, 472, 480].map((x, i) => (
            <path key={x} d={`M${x} 303 C${x - 2} 300 ${x - 1} 297 ${x + 1} ${296 + (i % 2)} M${x} 303 C${x + 2} 300 ${x + 3} 299 ${x + 4} 298`} stroke="var(--station-plant)" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          ))}
        </g>,
      )}
      {stage(
        "patch",
        <g>
          <circle cx={600} cy={298} r={7} fill="var(--station-patch)" stroke="var(--station-gold)" strokeWidth={1.4} />
          <path d="M598 295.5 L595.5 298 L598 300.5 M602 295.5 L604.5 298 L602 300.5" stroke="var(--station-gold)" strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>,
      )}
      {stage(
        "crew",
        <g>
          <path d="M658 312 L676 312 L674 320 Q667 327 660 320 Z" fill="url(#station-glow)" />
          <circle cx={667} cy={317} r={2.6} fill="var(--station-crew)" />
          <path d="M662.5 323 Q667 318.5 671.5 323" fill="var(--station-crew)" />
        </g>,
      )}
      {stage(
        "docking-lights",
        <g>
          {[
            [412, 279],
            [412, 301],
            [788, 279],
            [788, 301],
          ].map(([x, y], i) => (
            <g key={i} data-fx="twinkle" style={{ animationDelay: `${i * 0.6}s` }}>
              <circle cx={x} cy={y} r={7} fill="url(#station-green-glow)" />
              <circle cx={x} cy={y} r={1.8} fill="var(--station-green)" />
            </g>
          ))}
        </g>,
      )}
      {stage(
        "windows",
        <g>
          {[
            [533, 290, 4],
            [667, 290, 4],
            [388, 290, 3.4],
            [826, 290, 3],
            [842, 290, 3],
            [533, 254, 2.6],
          ].map(([x, y, r], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={r * 3} fill="url(#station-glow)" data-fx="glow" style={{ animationDelay: `${i * 0.5}s` }} />
              <circle cx={x} cy={y} r={r} fill="var(--station-window)" />
            </g>
          ))}
          <ellipse cx={600} cy={290} rx={250} ry={46} fill="url(#station-glow)" opacity={0.25} />
        </g>,
      )}

      {/* Out on the hull, and around it. */}
      {stage(
        "arm",
        <g fill="none" strokeLinecap="round">
          <path d="M760 306 L798 352 L842 334" stroke="var(--station-hull)" strokeWidth={5} />
          <path d="M760 306 L798 352 L842 334" stroke="var(--station-hull-dark)" strokeWidth={1} opacity={0.6} />
          <circle cx={760} cy={306} r={4.5} fill="var(--station-hull-dark)" />
          <circle cx={798} cy={352} r={4.5} fill="var(--station-hull-dark)" />
          <rect x={840} y={328} width={10} height={12} rx={2} fill="var(--station-hull-shade)" transform="rotate(-22 845 334)" />
        </g>,
      )}
      {stage(
        "spacewalker",
        <g>
          <path d="M470 306 C470 326 446 324 452 342" stroke="var(--station-tether)" strokeWidth={1.2} fill="none" />
          <g data-fx="bob">
            <g transform="translate(452 352) rotate(-18)">
              <rect x={-7} y={-6} width={6} height={14} rx={2} fill="var(--station-hull-shade)" />
              <rect x={-3} y={-6} width={11} height={14} rx={4} fill="var(--station-suit)" />
              <circle cx={3} cy={-10} r={6} fill="var(--station-suit)" />
              <path d="M3 -14 A4.5 4.5 0 0 1 8 -9 L3 -8 Z" fill="var(--station-visor)" />
              <path d="M7 -2 L13 -6 M7 2 L12 6 M0 8 L-2 15 M5 8 L7 15" stroke="var(--station-suit)" strokeWidth={3.4} strokeLinecap="round" />
            </g>
          </g>
        </g>,
      )}
      {stage(
        "drone",
        <g data-fx="bob">
          <rect x={634} y={348} width={11} height={11} rx={2.4} fill="var(--station-drone)" />
          <circle cx={639.5} cy={353.5} r={2} fill="var(--station-window)" />
          <circle cx={639.5} cy={353.5} r={6} fill="url(#station-glow)" />
        </g>,
      )}
      {stage(
        "tool-bag",
        <g data-fx="glide">
          <g transform="rotate(-24 540 396)">
            <rect x={533} y={390} width={14} height={11} rx={3} fill="var(--station-suit)" stroke="var(--station-hull-dark)" strokeWidth={0.8} />
            <path d="M536 390 Q540 384 544 390" stroke="var(--station-hull-dark)" strokeWidth={1.2} fill="none" />
          </g>
        </g>,
      )}

      {/* Sunlight along every upper edge, from the sun on the right. */}
      {stage(
        "sunlit",
        <g stroke="var(--station-rim)" strokeLinecap="round" fill="none" opacity={0.9}>
          <path d={`M256 ${TRUSS_TOP + 0.5} L944 ${TRUSS_TOP + 0.5}`} strokeWidth={1.6} />
          <path d="M422 274.5 L510 274.5 M557 270.5 L643 270.5 M690 274.5 L778 274.5 M792 276.5 L860 276.5" strokeWidth={1.8} />
          {Object.values(WINGS).map((cx) =>
            PANELS.map(([y0, y1]) => (
              <path key={`${cx}-${y0}`} d={`M${cx + PANEL_W / 2} ${y0 + 1} L${cx + PANEL_W / 2} ${y1 - 1}`} strokeWidth={1.6} />
            )),
          )}
          <path d="M546 290 A13 21 0 0 0 533 269 M680 290 A13 21 0 0 0 667 269" strokeWidth={1.6} />
        </g>,
      )}
    </SceneSvg>
  );
}
