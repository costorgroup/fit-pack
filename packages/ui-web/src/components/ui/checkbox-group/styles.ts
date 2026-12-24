import styled from '@emotion/styled';
import { SDot } from '../radio-group/styles';

/** The radio mark with square corners: several cards can be chosen. */
export const SMark = styled(SDot)`
  border-radius: 6px;
  &::after {
    border-radius: 3px;
  }
`;
