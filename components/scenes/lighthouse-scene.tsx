import { SCENES } from "@/lib/scenes";

import { SceneSvg, round, scatter, stager, type SceneProps } from "./scene-frame";

const SCENE = SCENES.mantra;

const STARS = scatter(41, 36, { x: [20, 1180], y: [14, 210] });
const GRASS_TUFTS = scatter(73, 18, { x: [120, 560], y: [370, 445] });
const FLOWERS = scatter(91, 14, { x: [140, 520], y: [388, 468] });
const RIPPLES = scatter(57, 16, { x: [560, 1150], y: [415, 535] });

/**
 * The dawn lighthouse: a quiet headland before first light, dark sea below.
 * Each day you type your mantras brings a piece of the tower, its steady beam,
 * the keeper's cottage, the cove below, and finally the clear morning sun.
 */
export function LighthouseScene({ level, fresh = [], className, label = true }: SceneProps) {
  const { has, stage } = stager(SCENE, level, fresh);
  // Dawn warms gently once the later stages arrive.
  const dawn = has("morning")
    ? 1
    : has("sun-rim")
      ? 0.85
      : has("rose-sky")
        ? 0.6
        : has("horizon-pale")
          ? 0.35
          : 0;

  return (
    <SceneSvg
      scene={SCENE}
      level={level}
      label={label}
      className={className}
      defs={
        <>
          <linearGradient id="lh-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={has("sky-blue") ? "var(--lh-sky-morning-top)" : "var(--lh-sky-top)"} />
            <stop offset="62%" stopColor={dawn > 0 ? "var(--lh-sky-dawn-mid)" : "var(--lh-sky-mid)"} />
            <stop offset="100%" stopColor={dawn > 0 ? "var(--lh-sky-dawn-low)" : "var(--lh-sky-low)"} />
          </linearGradient>
          <linearGradient id="lh-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={dawn > 0.5 ? "var(--lh-sea-dawn)" : "var(--lh-sea-top)"} />
            <stop offset="100%" stopColor="var(--lh-sea-deep)" />
          </linearGradient>
          <linearGradient id="lh-beam-l" x1="1" y1="0.5" x2="0" y2="0.5">
            <stop offset="0%" stopColor="var(--lh-beam)" stopOpacity={0.5} />
            <stop offset="100%" stopColor="var(--lh-beam)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="lh-beam-r" x1="0" y1="0.5" x2="1" y2="0.5">
            <stop offset="0%" stopColor="var(--lh-beam)" stopOpacity={0.55} />
            <stop offset="100%" stopColor="var(--lh-beam)" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="lh-sun-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--lh-sun)" stopOpacity={0.85} />
            <stop offset="55%" stopColor="var(--lh-sun)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--lh-sun)" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="lh-lamp-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--lh-lamp)" stopOpacity={0.95} />
            <stop offset="55%" stopColor="var(--lh-lamp)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--lh-lamp)" stopOpacity={0} />
          </radialGradient>
        </>
      }
    >
      {/* Sky */}
      <rect width={1200} height={390} fill="url(#lh-sky)" />

      {stage(
        "sky-blue",
        <rect width={1200} height={240} fill="var(--lh-sky-morning-top)" opacity={0.45} />,
      )}

      {stage(
        "horizon-pale",
        <rect x={0} y={285} width={1200} height={105} fill="var(--lh-sky-dawn-low)" opacity={0.45} />,
      )}

      {stage(
        "rose-sky",
        <ellipse cx={910} cy={350} rx={440} ry={130} fill="var(--lh-rose)" opacity={0.48} />,
      )}

      {stage(
        "stars",
        <g opacity={has("sky-blue") ? 0.2 : 0.85}>
          {STARS.map((s, i) => (
            <circle key={i} cx={round(s.x)} cy={round(s.y)} r={round(0.9 + s.r * 1.4)} fill="var(--lh-star)" />
          ))}
        </g>,
      )}

      {stage(
        "clouds-soft",
        <g fill="var(--lh-cloud)" opacity={0.55}>
          <path d="M580 140 Q625 118 670 135 Q710 120 755 138 Q780 146 760 156 L575 156 Z" />
          <path d="M840 190 Q885 170 935 186 Q975 174 1020 192 Q1040 200 1018 206 L836 206 Z" />
          <path d="M120 115 Q160 98 205 112 Q245 102 280 118 L116 124 Z" />
        </g>,
      )}

      {stage(
        "sun-rim",
        <g>
          <circle cx={920} cy={386} r={115} fill="url(#lh-sun-glow)" />
          <path d="M876 386 A44 44 0 0 1 964 386 Z" fill="var(--lh-sun)" />
        </g>,
      )}

      {stage(
        "rays",
        <g stroke="var(--lh-sun)" strokeWidth={2.5} strokeLinecap="round" opacity={0.42}>
          {[-68, -46, -24, 0, 24, 46, 68].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={round(920 + Math.cos(rad) * 58)}
                y1={round(386 + Math.sin(rad) * 58)}
                x2={round(920 + Math.cos(rad) * 185)}
                y2={round(386 + Math.sin(rad) * 185)}
              />
            );
          })}
        </g>,
      )}

      {stage(
        "morning",
        <rect width={1200} height={560} fill="var(--lh-morning-wash)" opacity={0.18} />,
      )}

      {/* Far headland across the strait */}
      {stage(
        "far-headland",
        <path
          d="M780 386 Q875 352 985 362 Q1090 344 1200 360 L1200 388 L780 388 Z"
          fill="var(--lh-far-land)"
        />,
      )}

      {stage(
        "far-light",
        <g>
          <circle cx={1035} cy={350} r={10} fill="url(#lh-lamp-glow)" />
          <circle cx={1035} cy={350} r={2.6} fill="var(--lh-lamp)" />
        </g>,
      )}

      {/* Sea */}
      <rect x={0} y={386} width={1200} height={174} fill="url(#lh-sea)" />

      {stage(
        "gold-water",
        <g fill="var(--lh-sun)" opacity={0.45}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect
              key={i}
              x={round(920 - (38 + i * 16) / 2)}
              y={394 + i * 19}
              width={38 + i * 16}
              height={4 + i * 0.5}
              rx={3}
            />
          ))}
        </g>,
      )}

      {stage(
        "ripples",
        <g stroke="var(--lh-ripple)" strokeWidth={1.6} strokeLinecap="round" opacity={0.45}>
          {RIPPLES.map((r, i) => (
            <line key={i} x1={round(r.x)} y1={round(r.y)} x2={round(r.x + 18 + r.r * 28)} y2={round(r.y)} />
          ))}
        </g>,
      )}

      {stage(
        "mist",
        <g fill="var(--lh-mist)" opacity={0.32}>
          <ellipse cx={720} cy={394} rx={210} ry={14} />
          <ellipse cx={1010} cy={400} rx={165} ry={12} />
        </g>,
      )}

      {/* Breakwater & Harbour Lantern */}
      {stage(
        "breakwater",
        <path d="M510 434 L735 434 L748 446 L500 446 Z" fill="var(--lh-stone-dark)" />,
      )}

      {stage(
        "cove-lamp",
        <g>
          <line x1={724} y1={434} x2={724} y2={406} stroke="var(--lh-iron)" strokeWidth={2.5} />
          <circle cx={724} cy={404} r={14} fill="url(#lh-lamp-glow)" />
          <circle cx={724} cy={404} r={3.5} fill="var(--lh-lamp)" />
        </g>,
      )}

      {stage(
        "gulls-rest",
        <g fill="var(--lh-tower)">
          {[635, 660, 692].map((gx) => (
            <g key={gx} transform={`translate(${gx} 431)`}>
              <ellipse cx={0} cy={0} rx={5.5} ry={3} />
              <circle cx={4.5} cy={-2.5} r={2.2} />
            </g>
          ))}
        </g>,
      )}

      {/* Sailboats & Wake */}
      {stage(
        "sail-1",
        <g transform="translate(805 424)">
          <path d="M-16 0 L18 0 L12 6 L-12 6 Z" fill="var(--lh-boat)" />
          <path d="M0 -34 L0 -2 L15 -4 Z" fill="var(--lh-tower)" />
          <path d="M-2 -28 L-2 -2 L-13 -4 Z" fill="var(--lh-tower-shade)" />
        </g>,
      )}

      {stage(
        "sail-2",
        <g transform="translate(1055 412) scale(0.75)">
          <path d="M-16 0 L18 0 L12 6 L-12 6 Z" fill="var(--lh-boat)" />
          <path d="M0 -34 L0 -2 L15 -4 Z" fill="var(--lh-tower)" />
        </g>,
      )}

      {stage(
        "harbour-wake",
        <g stroke="var(--lh-foam)" strokeWidth={1.6} fill="none" opacity={0.5}>
          <path d="M775 432 Q790 436 805 432" />
          <path d="M1032 419 Q1044 422 1055 419" />
        </g>,
      )}

      {stage(
        "buoy",
        <g transform="translate(868 476)">
          <path d="M-7 0 L7 0 L4 -12 L-4 -12 Z" fill="var(--lh-stripe)" />
          <circle cx={0} cy={-15} r={8} fill="url(#lh-lamp-glow)" />
          <circle cx={0} cy={-15} r={2.2} fill="var(--lh-lamp)" />
        </g>,
      )}

      {/* Jetty & Rowboat */}
      {stage(
        "jetty",
        <g fill="var(--lh-wood)">
          <rect x={475} y={472} width={155} height={7} rx={2} />
          {[492, 528, 564, 600, 622].map((px) => (
            <rect key={px} x={px} y={478} width={5} height={36} />
          ))}
        </g>,
      )}

      {stage(
        "bollard",
        <g fill="var(--lh-wood-dark)">
          {[508, 558, 614].map((bx) => (
            <rect key={bx} x={bx} y={463} width={5} height={10} rx={1.5} />
          ))}
        </g>,
      )}

      {stage(
        "boat",
        <g transform="translate(652 496)">
          <path d="M-22 0 Q0 10 22 0 L16 8 Q0 14 -16 8 Z" fill="var(--lh-boat)" />
          <path d="M-22 2 Q-34 -8 -36 -20" stroke="var(--lh-rope)" strokeWidth={1.5} fill="none" />
        </g>,
      )}

      {/* Quiet Headland (Base landscape) */}
      <path
        d="M0 365 Q120 356 260 352 Q385 348 470 392 Q540 430 572 486 Q594 524 610 560 L0 560 Z"
        fill="var(--lh-cliff)"
      />
      <path
        d="M0 402 Q165 388 320 394 Q435 400 520 458 L572 560 L0 560 Z"
        fill="var(--lh-cliff-shade)"
        opacity={0.5}
      />

      {stage(
        "cliff-warm",
        <path
          d="M270 354 Q388 350 470 392 Q536 428 566 476 L455 434 Q360 390 250 374 Z"
          fill="var(--lh-sun)"
          opacity={0.22}
        />,
      )}

      {stage(
        "rocks",
        <g fill="var(--lh-stone-dark)">
          <ellipse cx={545} cy={518} rx={36} ry={16} />
          <ellipse cx={596} cy={532} rx={26} ry={12} />
          <ellipse cx={496} cy={536} rx={32} ry={14} />
        </g>,
      )}

      {stage(
        "foam",
        <g stroke="var(--lh-foam)" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.65}>
          <path d="M510 536 Q550 528 588 538 Q616 544 640 538" />
          <path d="M556 548 Q594 542 632 550" opacity={0.5} />
        </g>,
      )}

      {/* Path & Steps */}
      {stage(
        "path",
        <path
          d="M95 560 Q175 495 245 452 Q305 415 335 376"
          stroke="var(--lh-path)"
          strokeWidth={18}
          strokeLinecap="round"
          fill="none"
          opacity={0.75}
        />,
      )}

      {stage(
        "steps",
        <g fill="var(--lh-stone)">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={392 + i * 16} y={404 + i * 12} width={18} height={5} rx={1.5} />
          ))}
        </g>,
      )}

      {stage(
        "post-lamps",
        <g>
          {[
            [408, 396],
            [442, 422],
            [474, 446],
          ].map(([lx, ly], i) => (
            <g key={i}>
              <line x1={lx} y1={ly + 10} x2={lx} y2={ly} stroke="var(--lh-iron)" strokeWidth={2} />
              <circle cx={lx} cy={ly - 2} r={9} fill="url(#lh-lamp-glow)" />
              <circle cx={lx} cy={ly - 2} r={2.2} fill="var(--lh-lamp)" />
            </g>
          ))}
        </g>,
      )}

      {stage(
        "grass",
        <g stroke="var(--lh-grass)" strokeWidth={1.8} strokeLinecap="round" fill="none">
          {GRASS_TUFTS.map((g, i) => (
            <path key={i} d={`M${round(g.x)} ${round(g.y)} q-3 -9 -6 -13 M${round(g.x)} ${round(g.y)} q2 -10 5 -14`} />
          ))}
        </g>,
      )}

      {stage(
        "thrift",
        <g fill="var(--lh-flower)">
          {FLOWERS.map((f, i) => (
            <circle key={i} cx={round(f.x)} cy={round(f.y)} r={2.4} />
          ))}
        </g>,
      )}

      {stage(
        "pines",
        <g>
          {[
            [74, 386, 1.05],
            [114, 380, 0.85],
            [42, 404, 0.9],
          ].map(([px, py, s], i) => (
            <g key={i} transform={`translate(${px} ${py}) scale(${s})`}>
              <path d="M-3 0 L-1 -38 L2 -38 L4 0 Z" fill="var(--lh-wood-dark)" />
              <path d="M-22 -24 Q4 -42 26 -30 Q8 -20 -22 -24 Z" fill="var(--lh-pine)" />
              <path d="M-16 -38 Q6 -54 24 -42 Q6 -34 -16 -38 Z" fill="var(--lh-pine)" />
            </g>
          ))}
        </g>,
      )}

      {/* Keeper's Cottage & Garden */}
      {stage(
        "garden",
        <g fill="var(--lh-grass)" opacity={0.85}>
          <rect x={125} y={404} width={66} height={18} rx={4} />
          <line x1={132} y1={410} x2={184} y2={410} stroke="var(--lh-cliff-shade)" strokeWidth={1.5} />
          <line x1={132} y1={416} x2={184} y2={416} stroke="var(--lh-cliff-shade)" strokeWidth={1.5} />
        </g>,
      )}

      {stage(
        "cottage",
        <g>
          <rect x={174} y={322} width={96} height={54} rx={2} fill="var(--lh-tower)" />
          <path d="M166 324 L222 292 L278 324 Z" fill="var(--lh-roof)" />
          <rect x={244} y={294} width={11} height={24} fill="var(--lh-stone)" />
          <rect x={212} y={348} width={16} height={28} rx={2} fill="var(--lh-wood)" />
        </g>,
      )}

      {stage(
        "cottage-window",
        <g>
          <rect x={186} y={338} width={16} height={16} rx={2} fill="var(--lh-lamp)" />
          <rect x={242} y={338} width={16} height={16} rx={2} fill="var(--lh-lamp)" />
        </g>,
      )}

      {stage(
        "chimney",
        <g fill="var(--lh-cloud)" opacity={0.55}>
          <circle cx={251} cy={284} r={6} />
          <circle cx={259} cy={272} r={8} />
          <circle cx={270} cy={260} r={9} />
        </g>,
      )}

      {stage(
        "washing",
        <g stroke="var(--lh-iron)" strokeWidth={1.2} fill="none">
          <path d="M126 368 Q150 375 174 366" />
          <polygon points="136,370 144,371 141,381" fill="var(--lh-stripe)" stroke="none" />
          <polygon points="150,372 158,371 155,382" fill="var(--lh-sun)" stroke="none" />
        </g>,
      )}

      {stage(
        "wall",
        <path d="M150 384 L388 384 L392 394 L148 394 Z" fill="var(--lh-stone)" />,
      )}

      {stage(
        "gate",
        <g stroke="var(--lh-wood)" strokeWidth={2.2}>
          <rect x={268} y={376} width={24} height={18} fill="none" />
          <line x1={276} y1={376} x2={276} y2={394} />
          <line x1={284} y1={376} x2={284} y2={394} />
        </g>,
      )}

      {stage(
        "bench",
        <g fill="var(--lh-wood)">
          <rect x={402} y={376} width={30} height={5} rx={1.5} />
          <rect x={406} y={381} width={3} height={9} />
          <rect x={425} y={381} width={3} height={9} />
        </g>,
      )}

      {/* Lighthouse Beams (behind lantern room, sweeping across sky) */}
      {stage(
        "beam-west",
        <polygon points="338,162 0,104 0,218" fill="url(#lh-beam-l)" />,
      )}

      {stage(
        "beam-east",
        <polygon points="338,162 1200,72 1200,256" fill="url(#lh-beam-r)" />,
      )}

      {/* Lighthouse Structure */}
      {stage(
        "footing",
        <path d="M294 378 L382 378 L388 392 L288 392 Z" fill="var(--lh-stone)" />,
      )}

      {stage(
        "base",
        <path d="M304 378 L312 312 L364 312 L372 378 Z" fill="var(--lh-tower)" />,
      )}

      {stage(
        "mid-tower",
        <path d="M312 312 L318 248 L358 248 L364 312 Z" fill="var(--lh-tower)" />,
      )}

      {stage(
        "upper-tower",
        <path d="M318 248 L323 190 L353 190 L358 248 Z" fill="var(--lh-tower)" />,
      )}

      {stage(
        "lighthouse-stripe",
        <path d="M314 290 L317 258 L359 258 L362 290 Z" fill="var(--lh-stripe)" />,
      )}

      {stage(
        "tower-glow",
        <path d="M342 190 L353 190 L372 378 L354 378 Z" fill="var(--lh-sun)" opacity={0.28} />,
      )}

      {stage(
        "door",
        <path d="M329 378 L329 354 A9 9 0 0 1 347 354 L347 378 Z" fill="var(--lh-wood)" />,
      )}

      {stage(
        "door-lamp",
        <g>
          <circle cx={338} cy={340} r={10} fill="url(#lh-lamp-glow)" />
          <circle cx={338} cy={340} r={2.6} fill="var(--lh-lamp)" />
        </g>,
      )}

      {stage(
        "window-1",
        <rect x={333} y={292} width={10} height={15} rx={4} fill="var(--lh-lamp)" />,
      )}

      {stage(
        "window-2",
        <rect x={334} y={224} width={8} height={13} rx={3.5} fill="var(--lh-lamp)" />,
      )}

      {stage(
        "gallery",
        <g>
          <rect x={314} y={184} width={48} height={7} rx={2} fill="var(--lh-iron)" />
          <line x1={316} y1={177} x2={360} y2={177} stroke="var(--lh-iron)" strokeWidth={2} />
          {[318, 328, 338, 348, 358].map((rx) => (
            <line key={rx} x1={rx} y1={177} x2={rx} y2={184} stroke="var(--lh-iron)" strokeWidth={1.6} />
          ))}
        </g>,
      )}

      {stage(
        "lantern-room",
        <g>
          <rect x={323} y={148} width={30} height={36} fill="var(--lh-glass)" stroke="var(--lh-iron)" strokeWidth={2} />
          <line x1={333} y1={148} x2={333} y2={184} stroke="var(--lh-iron)" strokeWidth={1.4} />
          <line x1={343} y1={148} x2={343} y2={184} stroke="var(--lh-iron)" strokeWidth={1.4} />
        </g>,
      )}

      {stage(
        "lamp",
        <g>
          <circle cx={338} cy={164} r={34} fill="url(#lh-lamp-glow)" />
          <circle cx={338} cy={164} r={7.5} fill="var(--lh-lamp)" />
        </g>,
      )}

      {stage(
        "window-gleam",
        <line x1={327} y1={152} x2={327} y2={176} stroke="#ffffff" strokeWidth={2} opacity={0.75} />,
      )}

      {stage(
        "dome",
        <path d="M321 148 Q338 124 355 148 Z" fill="var(--lh-copper)" />,
      )}

      {stage(
        "vane",
        <g stroke="var(--lh-iron)" strokeWidth={1.8} strokeLinecap="round">
          <line x1={338} y1={134} x2={338} y2={116} />
          <line x1={330} y1={122} x2={346} y2={122} />
        </g>,
      )}

      {/* Birds in flight */}
      {stage(
        "gulls-wing",
        <g stroke="var(--lh-bird)" strokeWidth={2} fill="none" strokeLinecap="round">
          <path d="M510 176 Q518 168 525 176 Q532 168 540 176" />
          <path d="M558 196 Q564 190 570 196 Q576 190 582 196" />
          <path d="M472 152 Q478 146 484 152 Q490 146 496 152" />
        </g>,
      )}

      {stage(
        "birds-flock",
        <g stroke="var(--lh-bird)" strokeWidth={1.7} fill="none" strokeLinecap="round" opacity={0.75}>
          {[
            [745, 290],
            [772, 282],
            [796, 294],
            [824, 286],
          ].map(([bx, by], i) => (
            <path key={i} d={`M${bx} ${by} q5 -5 10 0 q5 -5 10 0`} />
          ))}
        </g>,
      )}
    </SceneSvg>
  );
}
