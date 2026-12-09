import styled from '@emotion/styled';

export const SScan = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing[3]};

  > :first-of-type {
    flex: 1 1 240px;
  }
`;

export const SLabels = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));

  @media print {
    grid-template-columns: repeat(2, 90mm);
  }
`;

/** Only the labels are printed (shell, navigation and controls are hidden). */
export const SPrintArea = styled.section`
  @media print {
    position: fixed;
    inset: 0;
    z-index: 9999;
    padding: 8mm;
    background: #ffffff;
    overflow: visible;
  }
`;

export const SPrintHide = styled.div`
  @media print {
    display: none;
  }
`;

export const SAllergyNote = styled.p`
  color: ${({ theme }) => theme.colors.danger.text};
  font-weight: ${({ theme }) => theme.typography.weights.semibold};
  font-size: ${({ theme }) => theme.typography.sizes.sm};
`;
