import { useEffect, useRef, useState } from 'react';
import { inline } from '../rich-text';
import { SNumber, SStage, SStep, SStepBody, SStepText } from './styles';
import type { TStepRowProps } from './types';
import { STEP_VISUALS } from './visuals';

/** One step; its picture plays once, when it scrolls into view. */
export const StepRow = ({ step, index }: TStepRowProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  // Pictures belong to the five published steps; a step added in admin shows without one.
  const Visual = STEP_VISUALS[index];
  return (
    <SStep>
      <SStepText>
        <SNumber aria-hidden="true">{index + 1}</SNumber>
        <h2>{step.title}</h2>
        {step.body.map((part, i) => (
          <SStepBody key={i}>{inline(part)}</SStepBody>
        ))}
      </SStepText>
      {Visual && (
        <SStage ref={ref} aria-hidden="true" data-seen={seen}>
          <Visual />
        </SStage>
      )}
    </SStep>
  );
};
