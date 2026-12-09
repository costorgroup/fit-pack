import type { TBatch } from '@fitpack/api-client';

export type TBatchBoardProps = {
  planId: string;
};

export type TBatchCardProps = {
  batch: TBatch;
  onChanged: () => void;
};
