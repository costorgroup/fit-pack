'use client';

import { useText } from '../locale-provider';
import { TEXT } from './data';
import { SCompare, SHead, SInner, SSection, STable } from './styles';
import type { TCompareProps } from './types';

/** What a day of eating takes at home and with us, side by side. */
export const HomeCompare = ({ companyName }: TCompareProps) => {
  const text = useText(TEXT).compare;
  return (
    <SSection aria-labelledby="home-compare">
      <SInner>
        <SCompare>
          <SHead>
            <h2 id="home-compare">{text.title}</h2>
          </SHead>
          {/* The roles keep it a table for screen readers where CSS lays the rows out as a grid. */}
          <STable role="table" aria-labelledby="home-compare">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">
                  <span>{text.topic}</span>
                </th>
                <th role="columnheader" scope="col">
                  {text.home}
                </th>
                <th role="columnheader" scope="col">
                  {companyName}
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {text.rows.map((row) => (
                <tr role="row" key={row.topic}>
                  <th role="rowheader" scope="row">
                    {row.topic}
                  </th>
                  <td role="cell">{row.home}</td>
                  <td role="cell">{row.ours}</td>
                </tr>
              ))}
            </tbody>
          </STable>
        </SCompare>
      </SInner>
    </SSection>
  );
};
