'use client';

import styled from '@emotion/styled';
import { AlertCenter } from '@/components/custom/alert-center';
import { DashboardSummary } from '@/components/custom/dashboard-summary';
import { PageHeader } from '@/components/custom/page-header';
import { SystemStatus } from '@/components/custom/system-status';

const SGrid = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[6]};
  ${({ theme }) => theme.media.xl} {
    grid-template-columns: 2fr 1fr;
    align-items: start;
  }
`;

export const DashboardView = () => (
  <>
    <PageHeader
      title="Kontrolna tabla"
      description="Šta čeka odluku, stanje sistema i osnovni pokazatelji. Detalji su u Analitici."
    />
    <SGrid>
      <DashboardSummary />
      <div>
        <AlertCenter />
        <SystemStatus />
      </div>
    </SGrid>
  </>
);
