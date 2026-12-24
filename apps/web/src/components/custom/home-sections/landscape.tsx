import { BRAND_COLORS, LOGO_MARK_PARTS, LOGO_WORDMARK_PATHS, logoViewBox } from '@fitpack/theme';
import { SBox, SGround, SKm, SVan, SWheel } from './scene-styles';

const COLORS = {
  night: {
    far: '#12363c',
    near: '#0b2629',
    road: '#071517',
    line: '#4d6668',
    wall: '#24474b',
    roof: '#0a1f22',
    window: '#ffd97a',
    door: '#122f33',
  },
  day: {
    far: '#8ccfae',
    near: '#4fae85',
    road: '#5d6b6b',
    line: '#f4f6f2',
    wall: '#fffaf0',
    roof: '#b6533c',
    window: '#a9dcee',
    door: '#0a5b48',
  },
} as const;

/** From one house to the other: the second one, and the same one this much to the left. */
const FIRST_HOUSE = 'translate(-1004 0)';

/** The same street by night and by day. It goes on past both edges for very wide screens. */
export const Landscape = ({ time }: { time: keyof typeof COLORS }) => {
  const c = COLORS[time];
  return (
    <SGround viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path
        d="M-1400 320V170Q-900 60 -500 150Q-180 288 0 190Q220 70 470 160T940 120T1440 110Q1700 221 2200 170T2840 150V320Z"
        fill={c.far}
      />
      <path
        d="M-1400 320V230Q-900 170 -500 220Q-200 300 0 240Q300 150 640 215T1180 190Q1310 178 1440 205Q1760 271 2200 200T2840 230V320Z"
        fill={c.near}
      />
      {[FIRST_HOUSE, undefined].map((place) => (
        <g key={place ?? 'second'} transform={place}>
          <path d="M1208 262v-34h8v34Z" fill={c.roof} />
          <ellipse cx="1212" cy="196" rx="26" ry="40" fill={c.far} />
          <path d="M1262 262v-92h132v92Z" fill={c.wall} />
          <path d="M1246 176l82-62 82 62Z" fill={c.roof} />
          <path d="M1280 192h30v28h-30ZM1346 192h30v28h-30Z" fill={c.window} />
          <path d="M1314 262v-44h26v44Z" fill={c.door} />
        </g>
      ))}
      <path d="M-1400 262H2840V320H-1400Z" fill={c.road} />
      <path d="M-1400 292H2840" stroke={c.line} strokeWidth="3" strokeDasharray="34 26" />
    </SGround>
  );
};

const Box = () => (
  <>
    <path d="M1352 236h34v26h-34Z" fill="#d9a066" />
    <path d="M1352 236h34v7h-34Z" fill="#b97f48" />
    <path d="M1365 236h8v26h-8Z" fill="#01a07e" />
  </>
);

/** What moves over the street: the van with its distance, and a box in front of each door. */
export const Route = () => (
  <SGround viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <g transform={FIRST_HOUSE}>
      <SBox $delivery="evening">
        <Box />
      </SBox>
    </g>
    <SBox $delivery="morning">
      <Box />
    </SBox>
    {/* Where delivery stops being included; the van is there when it shows 5 km. */}
    <path d="M539 262V134h6v128Z" fill="#8a9794" />
    <rect
      x="499"
      y="94"
      width="86"
      height="42"
      rx="8"
      fill="#ffffff"
      stroke="#00483a"
      strokeWidth="4"
    />
    <text x="542" y="124" textAnchor="middle" fill="#00483a" fontSize="25" fontWeight="700">
      5 km
    </text>
    <SVan>
      <foreignObject x="1042" y="138" width="126" height="54">
        <SKm />
      </foreignObject>
      <path d="M1022 206q0-8 8-8h104v76H1022Z" fill="#ffffff" />
      <path d="M1134 214h26q6 0 9 5l15 25q3 4 3 9v21h-53Z" fill="#ffffff" />
      <path d="M1144 223h14q3 0 5 3l11 19h-30Z" fill="#17383a" />
      <path d="M1022 256h165v18H1022Z" fill="#01a07e" />
      <path d="M1181 250h6v9h-6Z" fill="#ffd97a" />
      <svg x="1030" y="204" width="98" height="46" viewBox={logoViewBox('lockup')}>
        {LOGO_MARK_PARTS.map(({ role, d }) => (
          <path
            key={d}
            d={d}
            fill={role === 'outline' ? BRAND_COLORS.emerald : BRAND_COLORS.deep}
          />
        ))}
        {LOGO_WORDMARK_PATHS.map((d) => (
          <path key={d} d={d} fill={BRAND_COLORS.deep} />
        ))}
      </svg>
      {[1054, 1154].map((x) => (
        <SWheel key={x}>
          <circle cx={x} cy="275" r="15" fill="#101a1a" />
          <circle cx={x} cy="275" r="6" fill="#d5dcda" />
          <path d={`M${x} 262v26M${x - 13} 275h26`} stroke="#d5dcda" strokeWidth="2" />
        </SWheel>
      ))}
    </SVan>
  </SGround>
);
