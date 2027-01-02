import { SCENES } from "@/lib/scenes";

import { SceneSvg, round, scatter, stager, type SceneProps } from "./scene-frame";

const SCENE = SCENES.journal;

const STARS = scatter(29, 28, { x: [390, 810], y: [46, 200] });
const MOTES = scatter(67, 16, { x: [410, 810], y: [180, 420] });
const FIREFLIES = scatter(83, 10, { x: [400, 800], y: [248, 308] });

/**
 * The writer's study: a quiet timber desk beside a tall window at dusk.
 * Each day you write in your journal brings an inkwell, warm lamplight,
 * stacked notebooks, shelves of books, potted ivy, a sleeping cat, and
 * finally morning sunlight across the open pages.
 */
export function StudyScene({ level, fresh = [], className, label = true }: SceneProps) {
  const { has, stage } = stager(SCENE, level, fresh);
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
          <linearGradient id="st-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--study-wall-top)" />
            <stop offset="100%" stopColor="var(--study-wall-low)" />
          </linearGradient>
          <linearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={dawn > 0.5 ? "var(--study-window-dawn-top)" : "var(--study-window-sky-top)"}
            />
            <stop
              offset="100%"
              stopColor={dawn > 0 ? "var(--study-window-dawn-low)" : "var(--study-window-sky-low)"}
            />
          </linearGradient>
          <radialGradient id="st-lamp-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--study-lamp)" stopOpacity={0.62} />
            <stop offset="52%" stopColor="var(--study-lamp)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--study-lamp)" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="st-sunbeam" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="var(--study-sun)" stopOpacity={0.34} />
            <stop offset="100%" stopColor="var(--study-sun)" stopOpacity={0} />
          </linearGradient>
          <clipPath id="st-win-clip">
            <rect x={375} y={36} width={450} height={290} rx={12} />
          </clipPath>
        </>
      }
    >
      {/* Room wall & floor */}
      <rect width={1200} height={440} fill="url(#st-wall)" />
      <rect x={0} y={440} width={1200} height={120} fill="var(--study-floor)" />

      {/* Patterned rug */}
      {stage(
        "rug",
        <g>
          <ellipse cx={600} cy={518} rx={360} ry={40} fill="var(--study-book-1)" opacity={0.48} />
          <ellipse
            cx={600}
            cy={518}
            rx={310}
            ry={28}
            fill="none"
            stroke="var(--study-brass)"
            strokeWidth={2}
            strokeDasharray="8 6"
            opacity={0.65}
          />
        </g>,
      )}

      {/* Tall study window */}
      <g clipPath="url(#st-win-clip)">
        <rect x={375} y={36} width={450} height={290} fill="url(#st-sky)" />

        {stage(
          "horizon-pale",
          <rect x={375} y={220} width={450} height={106} fill="var(--study-window-dawn-low)" opacity={0.45} />,
        )}
        {stage(
          "rose-sky",
          <ellipse cx={600} cy={265} rx={240} ry={70} fill="var(--study-rose)" opacity={0.45} />,
        )}
        {stage(
          "stars",
          <g opacity={has("stars-fade") ? 0.22 : 0.85}>
            {STARS.map((s, i) => (
              <circle key={i} cx={round(s.x)} cy={round(s.y)} r={round(0.8 + s.r * 1.2)} fill="var(--study-lamp)" />
            ))}
          </g>,
        )}
        {stage(
          "stars-fade",
          <rect x={375} y={36} width={450} height={180} fill="var(--study-window-dawn-top)" opacity={0.24} />,
        )}
        {stage(
          "moon",
          <path
            d="M452 78 a18 18 0 1 0 21 21 a14 14 0 1 1 -21 -21 Z"
            fill="var(--study-lamp)"
            opacity={has("morning") ? 0.35 : 0.9}
          />,
        )}
        {stage(
          "clouds",
          <g fill="var(--study-paper)" opacity={0.28}>
            <ellipse cx={545} cy={122} rx={58} ry={13} />
            <ellipse cx={710} cy={156} rx={68} ry={15} />
          </g>,
        )}
        {stage(
          "sun-rim",
          <g>
            <circle cx={660} cy={262} r={72} fill="url(#st-lamp-glow)" />
            <path d="M624 262 A36 36 0 0 1 696 262 Z" fill="var(--study-sun)" />
          </g>,
        )}
        {stage(
          "hills",
          <path
            d="M375 275 Q480 226 600 256 Q710 218 825 262 L825 326 L375 326 Z"
            fill="var(--study-hills)"
          />,
        )}
        {stage(
          "mist",
          <rect x={375} y={258} width={450} height={24} fill="var(--study-paper)" opacity={0.22} />,
        )}
        {stage(
          "pines",
          <g fill="var(--study-pines)">
            {[410, 445, 488, 720, 760, 795].map((x, idx) => (
              <path key={idx} d={`M${x} 280 L${x + 14} 240 L${x + 28} 280 Z`} />
            ))}
          </g>,
        )}
        {stage(
          "village-lights",
          <g fill="var(--study-lamp)" opacity={0.85}>
            <circle cx={535} cy={272} r={2} />
            <circle cx={552} cy={278} r={1.8} />
            <circle cx={574} cy={275} r={2.2} />
            <circle cx={622} cy={279} r={1.8} />
            <circle cx={645} cy={274} r={2} />
          </g>,
        )}
        {stage(
          "fireflies",
          <g fill="var(--study-lamp)" opacity={0.75}>
            {FIREFLIES.map((f, i) => (
              <circle key={i} cx={round(f.x)} cy={round(f.y)} r={round(1.4 + f.r)} />
            ))}
          </g>,
        )}
        {stage(
          "birds",
          <g stroke="var(--study-ink)" strokeWidth={1.8} fill="none" strokeLinecap="round" opacity={0.65}>
            <path d="M510 142 q8 -7 16 0 q8 -7 16 0" />
            <path d="M565 118 q6 -5 12 0 q6 -5 12 0" />
          </g>,
        )}
        {stage(
          "moths",
          <g fill="var(--study-paper)" opacity={0.7}>
            <ellipse cx={418} cy={225} rx={4} ry={2.2} transform="rotate(-20 418 225)" />
            <ellipse cx={424} cy={225} rx={4} ry={2.2} transform="rotate(20 424 225)" />
          </g>,
        )}
        {stage(
          "window-gleam",
          <path d="M400 50 L495 50 L425 220 L385 220 Z" fill="var(--study-paper)" opacity={0.14} />,
        )}
      </g>

      {/* Window timber frame & panes */}
      <rect
        x={375}
        y={36}
        width={450}
        height={290}
        rx={12}
        fill="none"
        stroke="var(--study-wood-dark)"
        strokeWidth={12}
      />
      <line x1={600} y1={36} x2={600} y2={326} stroke="var(--study-wood-dark)" strokeWidth={7} />
      <line x1={375} y1={182} x2={825} y2={182} stroke="var(--study-wood-dark)" strokeWidth={7} />
      <rect x={356} y={322} width={488} height={16} rx={4} fill="var(--study-wood)" />

      {/* Curtains */}
      {stage(
        "curtains",
        <g fill="var(--study-curtain)" opacity={0.82}>
          <path d="M352 28 L412 28 Q392 175 378 332 L346 332 Z" />
          <path d="M788 28 L848 28 L854 332 L822 332 Q808 175 788 28 Z" />
        </g>,
      )}

      {/* Left shelves & books */}
      {stage(
        "shelves-left",
        <g fill="var(--study-wood)">
          <rect x={78} y={135} width={220} height={12} rx={3} />
          <rect x={78} y={235} width={220} height={12} rx={3} />
        </g>,
      )}
      {stage(
        "books-1",
        <g>
          <rect x={92} y={180} width={18} height={55} rx={2} fill="var(--study-book-1)" />
          <rect x={113} y={188} width={16} height={47} rx={2} fill="var(--study-book-2)" />
          <rect x={132} y={176} width={20} height={59} rx={2} fill="var(--study-book-3)" />
          <rect x={155} y={192} width={15} height={43} rx={2} fill="var(--study-book-4)" />
          <rect x={173} y={182} width={18} height={53} rx={2} fill="var(--study-book-2)" />
        </g>,
      )}
      {stage(
        "books-3",
        <g>
          <rect x={96} y={84} width={18} height={51} rx={2} fill="var(--study-book-4)" />
          <rect x={117} y={90} width={16} height={45} rx={2} fill="var(--study-book-3)" />
          <rect x={136} y={82} width={22} height={53} rx={2} fill="var(--study-book-1)" />
          <rect x={161} y={94} width={15} height={41} rx={2} fill="var(--study-book-2)" />
        </g>,
      )}
      {stage(
        "clock",
        <g>
          <rect x={228} y={190} width={44} height={45} rx={8} fill="var(--study-wood-dark)" />
          <circle cx={250} cy={212} r={14} fill="var(--study-paper)" />
          <path d="M250 212 L250 203 M250 212 L257 215" stroke="var(--study-ink)" strokeWidth={1.8} strokeLinecap="round" />
        </g>,
      )}
      {stage(
        "globe",
        <g>
          <circle cx={238} cy={104} r={22} fill="var(--study-book-2)" stroke="var(--study-brass)" strokeWidth={2.5} />
          <path d="M224 98 q10 -6 22 2 q6 6 -4 14" stroke="var(--study-leaf-light)" strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M226 135 h24 M238 126 v9" stroke="var(--study-brass)" strokeWidth={3} strokeLinecap="round" />
        </g>,
      )}

      {/* Right shelves, frames & map */}
      {stage(
        "shelves-right",
        <g fill="var(--study-wood)">
          <rect x={902} y={135} width={220} height={12} rx={3} />
          <rect x={902} y={235} width={220} height={12} rx={3} />
        </g>,
      )}
      {stage(
        "books-2",
        <g>
          <rect x={918} y={180} width={18} height={55} rx={2} fill="var(--study-book-3)" />
          <rect x={939} y={188} width={17} height={47} rx={2} fill="var(--study-book-1)" />
          <rect x={959} y={176} width={20} height={59} rx={2} fill="var(--study-book-4)" />
          <rect x={982} y={186} width={18} height={49} rx={2} fill="var(--study-book-2)" />
          <rect x={1003} y={192} width={16} height={43} rx={2} fill="var(--study-book-1)" />
        </g>,
      )}
      {stage(
        "sketch",
        <g>
          <rect x={928} y={56} width={74} height={62} rx={4} fill="var(--study-paper)" stroke="var(--study-wood-dark)" strokeWidth={5} />
          <path d="M940 104 L958 80 L972 94 L984 78 L994 104 Z" fill="var(--study-ink)" opacity={0.35} />
        </g>,
      )}
      {stage(
        "map",
        <g>
          <rect x={1020} y={58} width={86} height={60} rx={3} fill="var(--study-paper-shade)" stroke="var(--study-wood)" strokeWidth={3} />
          <path d="M1032 82 q18 -12 34 4 t28 -6" stroke="var(--study-book-2)" strokeWidth={2} fill="none" strokeDasharray="3 3" />
        </g>,
      )}
      {stage(
        "postcard",
        <rect x={312} y={168} width={36} height={26} rx={2} fill="var(--study-paper)" transform="rotate(-6 330 181)" />,
      )}
      {stage(
        "notes-board",
        <g>
          <rect x={854} y={156} width={34} height={42} rx={2} fill="var(--study-paper)" transform="rotate(4 871 177)" />
          <circle cx={871} cy={160} r={2.5} fill="var(--study-rose)" />
        </g>,
      )}
      {stage(
        "lamp-wall",
        <g>
          <circle cx={1064} cy={205} r={34} fill="url(#st-lamp-glow)" />
          <path d="M1054 202 h20 l-4 18 h-12 Z" fill="var(--study-brass)" />
          <circle cx={1064} cy={198} r={6} fill="var(--study-lamp)" />
        </g>,
      )}

      {/* Window sill plants & flowers */}
      {stage(
        "ivy",
        <g>
          <rect x={404} y={294} width={28} height={28} rx={4} fill="var(--study-book-4)" />
          <circle cx={418} cy={288} r={14} fill="var(--study-leaf)" />
          <circle cx={408} cy={292} r={9} fill="var(--study-leaf-light)" />
        </g>,
      )}
      {stage(
        "ivy-trail",
        <g fill="var(--study-leaf)">
          <circle cx={402} cy={312} r={6} />
          <circle cx={396} cy={328} r={5.5} />
          <circle cx={394} cy={344} r={5} />
          <circle cx={398} cy={358} r={4.5} />
        </g>,
      )}
      {stage(
        "fern",
        <g>
          <rect x={762} y={294} width={30} height={28} rx={4} fill="var(--study-book-1)" />
          <path d="M777 294 Q756 266 748 256 M777 294 Q777 260 778 248 M777 294 Q798 266 806 258" stroke="var(--study-leaf-light)" strokeWidth={4} strokeLinecap="round" fill="none" />
        </g>,
      )}
      {stage(
        "flowers",
        <g>
          <rect x={690} y={298} width={18} height={24} rx={5} fill="var(--study-paper)" opacity={0.65} />
          <path d="M696 298 L692 276 M702 298 L706 278" stroke="var(--study-leaf)" strokeWidth={2} />
          <circle cx={692} cy={274} r={5} fill="var(--study-rose)" />
          <circle cx={706} cy={276} r={4.5} fill="var(--study-lamp)" />
        </g>,
      )}

      {/* Reading chair & sleeping cat */}
      {stage(
        "chair",
        <g>
          <rect x={92} y={322} width={142} height={154} rx={22} fill="var(--study-book-1)" />
          <rect x={82} y={404} width={162} height={76} rx={16} fill="var(--study-wood-dark)" opacity={0.35} />
          <rect x={108} y={472} width={12} height={36} rx={4} fill="var(--study-wood-dark)" />
          <rect x={206} y={472} width={12} height={36} rx={4} fill="var(--study-wood-dark)" />
        </g>,
      )}
      {stage(
        "cushion",
        <rect x={118} y={388} width={90} height={36} rx={12} fill="var(--study-paper-shade)" />,
      )}
      {stage(
        "cat",
        <g fill="var(--study-cat)">
          <ellipse cx={164} cy={406} rx={30} ry={16} />
          <circle cx={142} cy={398} r={12} />
          <path d="M134 390 L137 380 L143 388 M145 388 L150 380 L152 391" />
          <path d="M190 408 q14 -6 10 -18" stroke="var(--study-cat)" strokeWidth={5} strokeLinecap="round" fill="none" />
        </g>,
      )}

      {/* Writing desk */}
      <rect x={265} y={378} width={670} height={24} rx={6} fill="var(--study-wood)" />
      <rect x={285} y={402} width={630} height={18} fill="var(--study-wood-dark)" />
      <rect x={295} y={420} width={22} height={110} rx={4} fill="var(--study-wood-dark)" />
      <rect x={883} y={420} width={22} height={110} rx={4} fill="var(--study-wood-dark)" />

      {/* Leather desk blotter */}
      {stage(
        "blotter",
        <rect x={445} y={374} width={310} height={14} rx={4} fill="var(--study-wood-dark)" />,
      )}

      {/* Desk lamp + warm glow */}
      {stage(
        "lamp-light",
        <ellipse cx={480} cy={372} rx={170} ry={88} fill="url(#st-lamp-glow)" />,
      )}
      {stage(
        "lamp",
        <g>
          <rect x={324} y={370} width={44} height={8} rx={3} fill="var(--study-brass)" />
          <path d="M346 370 Q346 286 392 276" stroke="var(--study-brass)" strokeWidth={6} fill="none" strokeLinecap="round" />
          <path d="M372 274 L424 274 L414 298 L382 298 Z" fill="var(--study-brass)" />
          {has("lamp-light") && <ellipse cx={398} cy={298} rx={14} ry={4} fill="var(--study-lamp)" />}
        </g>,
      )}

      {/* Open journal, pages, bookmark, pen, inkwell */}
      {stage(
        "notebook",
        <g>
          <path d="M495 366 Q548 358 600 368 Q652 358 705 366 L712 384 Q654 377 600 385 Q546 377 488 384 Z" fill="var(--study-paper)" stroke="var(--study-wood-dark)" strokeWidth={2} />
          <line x1={600} y1={368} x2={600} y2={385} stroke="var(--study-paper-shade)" strokeWidth={2} />
        </g>,
      )}
      {stage(
        "open-pages",
        <g stroke="var(--study-ink)" strokeWidth={1.3} strokeLinecap="round" opacity={0.45}>
          <line x1={512} y1={372} x2={582} y2={372} />
          <line x1={510} y1={377} x2={576} y2={377} />
          <line x1={616} y1={372} x2={688} y2={372} />
          <line x1={616} y1={377} x2={674} y2={377} />
        </g>,
      )}
      {stage(
        "bookmark",
        <path d="M600 370 L607 398 L600 393 L593 398 Z" fill="var(--study-rose)" />,
      )}
      {stage(
        "pen",
        <line x1={712} y1={380} x2={752} y2={364} stroke="var(--study-ink)" strokeWidth={3.5} strokeLinecap="round" />,
      )}
      {stage(
        "inkwell",
        <g>
          <rect x={754} y={356} width={22} height={22} rx={4} fill="var(--study-ink)" />
          <rect x={759} y={350} width={12} height={6} rx={2} fill="var(--study-brass)" />
        </g>,
      )}
      {stage(
        "compass",
        <circle cx={792} cy={372} r={9} fill="var(--study-paper)" stroke="var(--study-brass)" strokeWidth={2.5} />,
      )}
      {stage(
        "magnifying-glass",
        <g>
          <circle cx={456} cy={368} r={10} fill="var(--study-paper)" fillOpacity={0.45} stroke="var(--study-brass)" strokeWidth={2.5} />
          <line x1={463} y1={375} x2={474} y2={384} stroke="var(--study-wood-dark)" strokeWidth={3} strokeLinecap="round" />
        </g>,
      )}
      {stage(
        "tray",
        <rect x={808} y={370} width={44} height={8} rx={3} fill="var(--study-wood-light)" />,
      )}
      {stage(
        "wax-seal",
        <circle cx={824} cy={370} r={5} fill="var(--study-rose)" />,
      )}

      {/* Tea mug, steam, teapot, hourglass, candle */}
      {stage(
        "mug",
        <g>
          <rect x={410} y={352} width={24} height={26} rx={5} fill="var(--study-paper)" stroke="var(--study-wood-dark)" strokeWidth={1.8} />
          <path d="M434 358 q8 0 8 7 t-8 7" fill="none" stroke="var(--study-wood-dark)" strokeWidth={2} />
        </g>,
      )}
      {stage(
        "steam",
        <g stroke="var(--study-paper)" strokeWidth={1.8} strokeLinecap="round" fill="none" opacity={0.65}>
          <path d="M417 348 q-4 -8 0 -16" />
          <path d="M425 346 q4 -8 0 -16" />
        </g>,
      )}
      {stage(
        "teapot",
        <g>
          <ellipse cx={302} cy={364} rx={18} ry={14} fill="var(--study-book-4)" />
          <circle cx={302} cy={348} r={4} fill="var(--study-book-4)" />
        </g>,
      )}
      {stage(
        "candle",
        <g>
          <rect x={864} y={346} width={12} height={32} rx={2} fill="var(--study-paper)" />
          <rect x={856} y={372} width={28} height={6} rx={3} fill="var(--study-brass)" />
        </g>,
      )}
      {stage(
        "candle-flame",
        <g>
          <circle cx={870} cy={338} r={24} fill="url(#st-lamp-glow)" />
          <path d="M870 330 Q875 338 870 345 Q865 338 870 330 Z" fill="var(--study-lamp)" />
        </g>,
      )}
      {stage(
        "hourglass",
        <g stroke="var(--study-brass)" strokeWidth={2} fill="none">
          <line x1={888} y1={348} x2={908} y2={348} />
          <line x1={888} y1={376} x2={908} y2={376} />
          <path d="M891 348 L905 376 M905 348 L891 376" />
        </g>,
      )}

      {/* Stacks of filled journals & bundled letters */}
      {stage(
        "journal-stack-1",
        <g>
          <rect x={274} y={366} width={64} height={12} rx={2} fill="var(--study-book-2)" />
          <rect x={278} y={356} width={58} height={10} rx={2} fill="var(--study-book-3)" />
        </g>,
      )}
      {stage(
        "journal-stack-2",
        <g>
          <rect x={276} y={345} width={60} height={11} rx={2} fill="var(--study-book-1)" />
          <rect x={282} y={336} width={52} height={9} rx={2} fill="var(--study-book-4)" />
        </g>,
      )}
      {stage(
        "letters",
        <g>
          <rect x={752} y={336} width={44} height={12} rx={2} fill="var(--study-paper)" />
          <line x1={774} y1={336} x2={774} y2={348} stroke="var(--study-rose)" strokeWidth={2} />
        </g>,
      )}

      {/* Morning sunbeam & golden motes */}
      {stage(
        "sunbeam",
        <polygon points="480,36 740,36 860,440 390,440" fill="url(#st-sunbeam)" />,
      )}
      {stage(
        "dust-motes",
        <g fill="var(--study-sun)" opacity={0.6}>
          {MOTES.map((m, i) => (
            <circle key={i} cx={round(m.x)} cy={round(m.y)} r={round(1.1 + m.r * 1.4)} />
          ))}
        </g>,
      )}
      {stage(
        "morning",
        <rect width={1200} height={560} fill="var(--study-sun)" opacity={0.1} />,
      )}
    </SceneSvg>
  );
}
