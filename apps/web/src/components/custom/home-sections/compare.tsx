'use client';

import { Icon } from '@fitpack/ui-web';
import { useText } from '../locale-provider';
import { TEXT } from './data';
import { SCompare, SHead, SHome, SInner, SOurs, SRow, SRows, SSection } from './styles';
import type { TCompareProps } from './types';

/** What a day of eating takes at home and with us, point by point. */
export const HomeCompare = ({ companyName }: TCompareProps) => {
  const text = useText(TEXT).compare;
  return (
    <SSection aria-labelledby="home-compare">
      <SInner>
        <SCompare>
          <SHead>
            <h2 id="home-compare">{text.title}</h2>
          </SHead>
          <SRows>
            {text.rows.map((row) => (
              <SRow key={row.topic}>
                <h3>{row.topic}</h3>
                <SHome>
                  <Icon name="close" size={18} />
                  <span>
                    <strong>{text.home}</strong> {row.home}
                  </span>
                </SHome>
                <SOurs>
                  <Icon name="check" size={18} />
                  <span>
                    <strong>{companyName}</strong> {row.ours}
                  </span>
                </SOurs>
              </SRow>
            ))}
          </SRows>
        </SCompare>
      </SInner>
    </SSection>
  );
};
