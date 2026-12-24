import { useText } from '../locale-provider';
import { TEXT } from './data';
import { SLabel, SLabelRow } from './styles';
import type { TMealLabelProps } from './types';

/** An example of the label on a box; the row that belongs to the section being read stands out. */
export const MealLabel = ({ active }: TMealLabelProps) => {
  const text = useText(TEXT);
  const row = ([name, value]: string[], section: number) => (
    <SLabelRow $isActive={active === section}>
      <span>{name}</span>
      <strong>{value}</strong>
    </SLabelRow>
  );
  return (
    <SLabel aria-hidden="true">
      <small>{text.example}</small>
      <SLabelRow $isActive={active === 0}>
        <div>
          <h3>{text.meal}</h3>
          <span>{text.values}</span>
        </div>
      </SLabelRow>
      {row(text.contains, 1)}
      {row(text.useBy, 2)}
      {row(text.keep, 2)}
      {row(text.batch, 3)}
      <svg viewBox="0 0 120 30" preserveAspectRatio="none">
        <path
          d="M2 0v30M8 0v30M13 0v30M22 0v30M27 0v30M36 0v30M40 0v30M49 0v30M58 0v30M62 0v30M71 0v30M76 0v30M85 0v30M94 0v30M98 0v30M107 0v30M116 0v30"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
    </SLabel>
  );
};
