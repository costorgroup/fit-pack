import { FOOD } from './data';

const fan = [-38, -19, 0, 19, 38];
const tomatoes = [
  [268, 140],
  [292, 172],
  [250, 112],
];
const corn = [
  [140, 262],
  [152, 276],
  [128, 278],
  [146, 292],
  [162, 260],
  [120, 262],
];
const sesame = [
  [196, 150],
  [210, 160],
  [184, 166],
  [222, 146],
  [204, 176],
];

/** Hand-drawn bowl illustration (decorative; the stage carries the accessible description). */
export const Plate = () => (
  <>
    <defs>
      <radialGradient id="fp-plate" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stopColor={FOOD.plate} />
        <stop offset="100%" stopColor={FOOD.plateRim} />
      </radialGradient>
      <pattern id="fp-grain" width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill={FOOD.grain} />
        <circle cx="4" cy="4" r="2" fill={FOOD.grainDot} />
        <circle cx="11" cy="10" r="1.6" fill={FOOD.grainDot} />
      </pattern>
    </defs>
    <circle cx="200" cy="200" r="196" fill="url(#fp-plate)" />
    <circle cx="200" cy="200" r="166" fill={FOOD.plateInner} />
    <g className="food">
      {/* grain base */}
      <path
        d="M96 214c-6-58 44-112 108-112 70 0 112 52 104 110-8 56-56 92-108 92-56 0-98-34-104-90Z"
        fill="url(#fp-grain)"
      />
      {/* greens */}
      <g>
        <path d="M118 150c22-30 62-36 80-18-20 26-58 34-80 18Z" fill={FOOD.leafDark} />
        <path d="M108 188c10-34 44-56 70-46-8 30-40 50-70 46Z" fill={FOOD.leaf} />
        <path d="M132 124c30-12 62 2 70 22-30 10-58-2-70-22Z" fill={FOOD.leafLight} />
        <path d="M290 250c-6 30-36 50-62 44 6-28 34-48 62-44Z" fill={FOOD.leaf} />
        <path d="M262 286c-24 18-58 16-70-4 24-16 56-14 70 4Z" fill={FOOD.leafDark} />
      </g>
      {/* grilled chicken fan */}
      <g transform="translate(232 218)">
        {fan.map((angle) => (
          <g key={angle} transform={`rotate(${angle}) translate(0 -8)`}>
            <rect x="-15" y="-74" width="30" height="80" rx="13" fill={FOOD.chicken} />
            <path
              d="M-10 -56h20M-10 -38h20M-10 -20h20"
              stroke={FOOD.chickenGrill}
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>
        ))}
      </g>
      {/* avocado half */}
      <g transform="translate(150 214) rotate(-24)">
        <ellipse rx="44" ry="56" fill={FOOD.avocadoSkin} />
        <ellipse rx="38" ry="50" fill={FOOD.avocado} />
        <ellipse rx="28" ry="38" fill={FOOD.avocadoInner} opacity="0.7" />
        <circle cy="10" r="17" fill={FOOD.pit} />
        <circle cx="-5" cy="4" r="5" fill="#FFFFFF" opacity="0.35" />
      </g>
      {/* cherry tomatoes */}
      {tomatoes.map(([x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <circle r="16" fill={FOOD.tomato} />
          <circle cx="-5" cy="-5" r="5" fill={FOOD.tomatoShine} />
          <path
            d="M0-16l3 5 5-2-3 5 5 3h-6l-1 5-3-5-4 3 1-6-5-2 6-1Z"
            fill={FOOD.leafDark}
            transform="scale(0.6) translate(0 -12)"
          />
        </g>
      ))}
      {/* corn */}
      {corn.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill={FOOD.corn} />
      ))}
      {/* lemon wedge */}
      <g transform="translate(206 300) rotate(12)">
        <path d="M-34 0a34 34 0 0 0 68 0Z" fill={FOOD.lemonPeel} />
        <path d="M-28 0a28 28 0 0 0 56 0Z" fill={FOOD.lemon} />
        <path d="M0 0v24M0 0l-17 17M0 0l17 17" stroke={FOOD.lemonPeel} strokeWidth="2.5" />
      </g>
      {/* sesame */}
      {sesame.map(([x, y]) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx="3.2"
          ry="1.8"
          fill={FOOD.sesame}
          transform={`rotate(30 ${x} ${y})`}
        />
      ))}
    </g>
  </>
);
