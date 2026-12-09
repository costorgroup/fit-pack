'use client';

import { css, Global } from '@emotion/react';
import { EXAMPLE_MEAL, RING, RING_CIRCUMFERENCE } from './data';
import { Plate } from './plate';
import {
  SAura,
  SBar,
  SCaption,
  SCardLabel,
  SCount,
  SFloat,
  SKcalCard,
  SKcalValue,
  SMacroCard,
  SMacroRow,
  SMacroTitle,
  SPlate,
  SPlateWrap,
  SRing,
  SSlot,
  SSlotChip,
  SStage,
  STag,
  STags,
} from './styles';

const meal = EXAMPLE_MEAL;
const ringEnd = RING_CIRCUMFERENCE * (1 - meal.dayShare);

/** Registered property + keyframes the count-up and ring drawing need (global by nature). */
const globalAnimations = css`
  @property --fp-num {
    syntax: '<integer>';
    inherits: false;
    initial-value: 0;
  }
  @keyframes fpCount {
    from {
      --fp-num: 0;
    }
  }
  @keyframes ringDraw {
    from {
      stroke-dashoffset: ${RING_CIRCUMFERENCE};
    }
  }
`;

const summary = `Primer obroka: ${meal.name}. ${meal.kcal} kcal; ${meal.macros
  .map((m) => `${m.label.toLowerCase()} ${m.grams} g`)
  .join(', ')}. ${meal.tags.join(', ')}. Dostava ${meal.deliverySlot}.`;

/** Animated hero illustration: a meal bowl with floating nutrition cards (example values). */
export const MealVisual = () => (
  <SStage role="img" aria-label={summary}>
    <Global styles={globalAnimations} />
    <SAura aria-hidden="true" />
    <SPlateWrap aria-hidden="true">
      <SPlate viewBox="0 0 400 400">
        <Plate />
      </SPlate>
    </SPlateWrap>

    <SSlot aria-hidden="true" $delay={300} $pos="top: 2%; left: 0;" $wide="top: 6%; left: -8%;">
      <SFloat $duration={6} $delay={0}>
        <SKcalCard>
          <SRing viewBox="0 0 64 64">
            <circle
              className="track"
              cx="32"
              cy="32"
              r={RING.radius}
              fill="none"
              strokeWidth={RING.stroke}
            />
            <circle
              className="value"
              cx="32"
              cy="32"
              r={RING.radius}
              fill="none"
              strokeWidth={RING.stroke}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={ringEnd}
            />
          </SRing>
          <div>
            <SCardLabel>Energija</SCardLabel>
            <SKcalValue>
              <SCount $to={meal.kcal} $delay={500} />
              <small>kcal</small>
            </SKcalValue>
            <SCardLabel>{Math.round(meal.dayShare * 100)}% od 2000 kcal</SCardLabel>
          </div>
        </SKcalCard>
      </SFloat>
    </SSlot>

    <SSlot aria-hidden="true" $delay={150} $pos="top: 0; right: 0;" $wide="top: 2%; right: 2%;">
      <SFloat $duration={7} $delay={400}>
        <SSlotChip>
          <span />
          Dostava <strong>{meal.deliverySlot}</strong>
        </SSlotChip>
      </SFloat>
    </SSlot>

    <SSlot
      aria-hidden="true"
      $delay={550}
      $pos="bottom: 14%; right: 0; transform-origin: right;"
      $wide="bottom: auto; top: 46%; right: -10%;"
    >
      <SFloat $duration={8} $delay={800}>
        <SMacroCard>
          <SMacroTitle>Makronutrijenti</SMacroTitle>
          {meal.macros.map((macro, index) => (
            <SMacroRow key={macro.key}>
              <span>{macro.label}</span>
              <span>
                <SCount $to={macro.grams} $delay={700 + index * 150} /> g
              </span>
              <SBar
                $macro={macro.key}
                $share={macro.grams / macro.max}
                $delay={700 + index * 150}
              />
            </SMacroRow>
          ))}
        </SMacroCard>
      </SFloat>
    </SSlot>

    <SSlot
      aria-hidden="true"
      $delay={800}
      $pos="bottom: 2%; left: 0;"
      $wide="bottom: 4%; left: -2%;"
    >
      <SFloat $duration={6.5} $delay={1200}>
        <STags>
          {meal.tags.map((tag) => (
            <STag key={tag}>
              <span>
                <svg viewBox="0 0 16 16">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              </span>
              {tag}
            </STag>
          ))}
        </STags>
      </SFloat>
    </SSlot>

    <SCaption aria-hidden="true">Primer prikaza — stvarne vrednosti zavise od obroka.</SCaption>
  </SStage>
);
