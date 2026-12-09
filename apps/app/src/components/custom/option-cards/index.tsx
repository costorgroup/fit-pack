'use client';

import { FoodGroupPicture, Icon } from '@fitpack/ui-web';
import { useId } from 'react';
import { SBadge, SCard, SFieldset, SInput, SLegend, SRadio, SSide, SText, SVisual } from './styles';
import type { TOptionCardsProps } from './types';

/** Single choice as large cards with a picture, a description and an optional price. */
export const OptionCards = ({
  legend,
  hideLegend = true,
  options,
  value,
  onChange,
}: TOptionCardsProps) => {
  const name = useId();
  return (
    <SFieldset>
      <SLegend $hidden={hideLegend}>{legend}</SLegend>
      {options.map((option) => (
        <SCard key={option.value} $disabled={!!option.disabled}>
          <SInput
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          {(option.visual || option.illustration) && (
            <SVisual aria-hidden="true">
              {option.visual ??
                (option.illustration && (
                  <FoodGroupPicture illustration={option.illustration} size={44} />
                ))}
            </SVisual>
          )}
          <SText>
            <strong>
              {option.label}
              {option.badge && <SBadge>{option.badge}</SBadge>}
            </strong>
            {option.description && <span>{option.description}</span>}
          </SText>
          <SSide>
            {option.meta && <small>{option.meta}</small>}
            <SRadio aria-hidden="true">
              <Icon name="check" size={14} strokeWidth={3} />
            </SRadio>
          </SSide>
        </SCard>
      ))}
    </SFieldset>
  );
};
