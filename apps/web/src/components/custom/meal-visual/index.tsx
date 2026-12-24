'use client';

import { css, Global } from '@emotion/react';
import { useText } from '../locale-provider';
import { EXAMPLE_MEAL, RING, RING_CIRCUMFERENCE, TEXT } from './data';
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

/** Animated hero illustration: a meal bowl with floating nutrition cards (example values). */
export const MealVisual = () => {
  const text = useText(TEXT);
  const summary = `${text.example}: ${text.name}. ${meal.kcal} kcal; ${meal.macros
    .map((m) => `${text[m.key].toLowerCase()} ${m.grams} g`)
    .join(', ')}. ${text.tags.join(', ')}. ${text.delivery} ${meal.deliverySlot}.`;
  return (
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
              <SCardLabel>{text.energy}</SCardLabel>
              <SKcalValue>
                <SCount $to={meal.kcal} $delay={500} />
                <small>kcal</small>
              </SKcalValue>
              <SCardLabel>{text.share(Math.round(meal.dayShare * 100))}</SCardLabel>
            </div>
          </SKcalCard>
        </SFloat>
      </SSlot>

      <SSlot aria-hidden="true" $delay={150} $pos="top: 0; right: 0;" $wide="top: 2%; right: 2%;">
        <SFloat $duration={7} $delay={400}>
          <SSlotChip>
            <span />
            {text.delivery} <strong>{meal.deliverySlot}</strong>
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
            <SMacroTitle>{text.macros}</SMacroTitle>
            {meal.macros.map((macro, index) => (
              <SMacroRow key={macro.key}>
                <span>{text[macro.key]}</span>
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
            {text.tags.map((tag) => (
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

      <SCaption aria-hidden="true">{text.caption}</SCaption>
    </SStage>
  );
};
