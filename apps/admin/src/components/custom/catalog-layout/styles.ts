import styled from '@emotion/styled';
import Link from 'next/link';

/** Layout primitives shared by the catalog screens (ingredients, suppliers, recipes). */

export const SStack = styled.div<{ $gap?: 3 | 4 | 5 | 6 }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme, $gap = 6 }) => theme.spacing[$gap]};
  min-width: 0;

  /* A lone select above a list (kitchen, city) is a filter, not a full-width field. */
  > [data-field]:has(select) {
    width: 100%;
    max-width: 360px;
  }
`;

export const SRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};

  /* A labelled field (Input, Select, Textarea, PinInput) next to a button: line the button up with
     the field's box, not with label + box. */
  &:has(> [data-field]) {
    align-items: flex-end;
  }
`;

export const SGrid = styled.div<{ $min?: number }>`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
  grid-template-columns: repeat(auto-fill, minmax(min(${({ $min = 220 }) => $min}px, 100%), 1fr));
  align-items: start;
`;

export const SSplit = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  /* Side-by-side only when the analysis column can be ≥ 460px next to the sidebar. */
  @media (min-width: 1560px) {
    grid-template-columns: minmax(0, 1.25fr) minmax(460px, 1fr);
  }
`;

export const SSticky = styled.div`
  @media (min-width: 1560px) {
    position: sticky;
    top: 88px;
  }
`;

export const SSectionTitle = styled.h2`
  font-size: ${({ theme }) => theme.typography.sizes.xl};
`;

export const SSectionHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};

  p {
    color: ${({ theme }) => theme.colors.text.secondary};
    font-size: ${({ theme }) => theme.typography.sizes.sm};
  }
`;

export const SToolbar = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};

  > :first-of-type {
    flex: 1 1 260px;
  }
`;

export const SNum = styled.span`
  font-family: ${({ theme }) => theme.typography.fontFamilyNumeric};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

export const SMuted = styled.span`
  font-weight: ${({ theme }) => theme.typography.weights.regular};
  color: ${({ theme }) => theme.colors.text.secondary};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;

export const SRowLink = styled(Link)`
  color: ${({ theme }) => theme.colors.text.primary};
  font-weight: ${({ theme }) => theme.typography.weights.bold};
  text-decoration: none;

  &:hover {
    color: ${({ theme }) => theme.colors.accent.text};
    text-decoration: underline;
  }
`;

export const SBigNumber = styled.p`
  font-family: ${({ theme }) => theme.typography.fontFamilyDisplay};
  font-size: ${({ theme }) => theme.typography.sizes['2xl']};
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
`;

export const SDefinitionList = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.typography.sizes.sm};

  dt {
    color: ${({ theme }) => theme.colors.text.secondary};
  }
  dd {
    font-weight: ${({ theme }) => theme.typography.weights.semibold};
  }
`;

export const SPager = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[4]};
`;
