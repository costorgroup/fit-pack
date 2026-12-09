import { SChip, SScene } from './styles';

/** Decorative bowl (greens, grain, chicken, avocado, tomatoes) with floating labels. */
export const MealShowcase = () => (
  <SScene>
    <svg viewBox="0 0 400 400" fill="none">
      <ellipse cx="200" cy="330" rx="150" ry="22" fill="#000" opacity="0.25" />
      <path d="M48 190h304c0 84-68 140-152 140S48 274 48 190Z" fill="#F4EFE3" />
      <path d="M48 190h304c0 10-1 19-3 28H51c-2-9-3-18-3-28Z" fill="#E4DCCB" />
      <ellipse cx="200" cy="190" rx="152" ry="44" fill="#E9E2D2" />
      <ellipse cx="200" cy="188" rx="138" ry="36" fill="#5B8A2E" />
      <path d="M90 186c20-22 60-30 82-18-12 14-50 26-82 18Z" fill="#7DBB3B" />
      <path d="M300 178c-22-16-58-16-74 0 16 12 52 14 74 0Z" fill="#8CDF25" />
      <ellipse cx="160" cy="176" rx="46" ry="18" fill="#E8D7A8" />
      <g fill="#F3E6BF">
        <circle cx="140" cy="172" r="3" />
        <circle cx="152" cy="178" r="3" />
        <circle cx="166" cy="170" r="3" />
        <circle cx="178" cy="179" r="3" />
        <circle cx="146" cy="183" r="3" />
      </g>
      <g>
        <rect
          x="200"
          y="150"
          width="62"
          height="22"
          rx="10"
          fill="#D99A5B"
          transform="rotate(-12 231 161)"
        />
        <rect
          x="214"
          y="172"
          width="62"
          height="22"
          rx="10"
          fill="#C98545"
          transform="rotate(-8 245 183)"
        />
        <path
          d="M214 156l40-8M226 178l38-6"
          stroke="#A9692F"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <g>
        <path
          d="M108 196c0-14 14-24 30-22s24 16 18 28-26 14-38 8c-6-3-10-8-10-14Z"
          fill="#B7D46A"
        />
        <path d="M118 196c0-8 8-14 18-12s14 10 10 16-16 8-22 4c-4-2-6-5-6-8Z" fill="#E7F0B0" />
        <circle cx="134" cy="198" r="7" fill="#7A5230" />
      </g>
      <g>
        <circle cx="282" cy="198" r="14" fill="#E2483D" />
        <circle cx="304" cy="186" r="12" fill="#F05A4E" />
        <path
          d="M278 190c3-2 6-2 8 0M300 179c3-2 5-2 7 0"
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.6"
        />
      </g>
      <path d="M190 204c8 4 18 4 26 0" stroke="#F7F3E8" strokeWidth="5" strokeLinecap="round" />
      <path d="M200 120c-6-22 10-38 28-40-2 20-12 34-28 40Z" fill="#8CDF25" />
      <path
        d="M200 120c10-12 18-22 24-34"
        stroke="#5B8A2E"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
    <SChip $top="6%" $left="2%" $delay={0}>
      <i />
      <b>520</b> kcal
    </SChip>
    <SChip $top="22%" $left="64%" $delay={1.5}>
      <i />
      <b>38 g</b> proteina
    </SChip>
    <SChip $top="80%" $left="40%" $delay={3}>
      <i />
      Dostava 18–20h
    </SChip>
  </SScene>
);
