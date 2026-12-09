'use client';

import { Card } from '@fitpack/ui-web';
import { useId } from 'react';
import { SFeatureBody, SFeatureTitle, SGrid, SIntro, SSection, STile, STitle } from './styles';
import type { TFeatureGridProps } from './types';

export const FeatureGrid = ({ title, intro, features }: TFeatureGridProps) => {
  const titleId = useId();
  return (
    <SSection aria-labelledby={titleId}>
      <STitle id={titleId}>{title}</STitle>
      {intro && <SIntro>{intro}</SIntro>}
      <SGrid>
        {features.map((feature, index) => (
          <Card as="li" key={feature.title}>
            <STile $index={index} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </STile>
            <SFeatureTitle>{feature.title}</SFeatureTitle>
            <SFeatureBody>{feature.body}</SFeatureBody>
          </Card>
        ))}
      </SGrid>
    </SSection>
  );
};
