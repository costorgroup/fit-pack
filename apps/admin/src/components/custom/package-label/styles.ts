import styled from '@emotion/styled';

/** Labels print black on white whatever the screen theme. */
export const SLabel = styled.article`
  display: grid;
  gap: 4px;
  width: 100%;
  max-width: 90mm;
  padding: 10px 12px;
  border: 1px dashed #6b6b6b;
  border-radius: 6px;
  background: #ffffff;
  color: #111111;
  font-size: 12px;
  line-height: 1.35;
  break-inside: avoid;

  strong {
    font-size: 15px;
  }
`;

export const SLabelMeta = styled.p`
  margin: 0;
`;

export const SBarcode = styled.svg`
  width: 100%;
  height: 44px;
  fill: #000000;
`;
