import { randomUUID } from 'node:crypto';

export type TFiscalItem = { label: string; amount: string; vatRatePercent: string };

export type TFiscalRequest = {
  documentId: string;
  type: 'ADVANCE_SALE' | 'ADVANCE_REFUND' | 'NORMAL_SALE' | 'NORMAL_REFUND';
  orderNumber: string;
  amount: string;
  paymentMethod: string;
  items: TFiscalItem[];
};

export type TFiscalReceipt = {
  receiptNumber: string;
  verificationUrl: string | null;
  issuedAt: Date;
};

/**
 * Fiscalization port (spec §13.4): an approved ESIR / e-fiscalization integration issues
 * receipts with the tax administration. Only the development adapter exists until a provider
 * and the accountant's scheme (advances, final invoices, refunds) are agreed.
 */
export interface IFiscalProvider {
  readonly name: string;
  readonly label: string;
  issue(request: TFiscalRequest): Promise<TFiscalReceipt>;
}

export const FISCAL_PROVIDER = Symbol('FISCAL_PROVIDER');

/**
 * DEVELOPMENT adapter — issues nothing to the tax administration. Receipt numbers start with
 * "DEV-" and have no verification link. Production configuration refuses it.
 */
export class DevelopmentFiscalProvider implements IFiscalProvider {
  readonly name = 'development';
  readonly label = 'Razvojna fiskalizacija (bez slanja Poreskoj upravi)';

  async issue(request: TFiscalRequest): Promise<TFiscalReceipt> {
    return {
      receiptNumber: `DEV-${request.type.slice(0, 3)}-${randomUUID().slice(0, 8).toUpperCase()}`,
      verificationUrl: null,
      issuedAt: new Date(),
    };
  }
}
