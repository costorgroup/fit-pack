'use client';

import { Alert, Button, Modal } from '@fitpack/ui-web';
import type { TConfirmDialogProps } from './types';

/**
 * Confirmation before a destructive action (every delete in the catalog). The action runs
 * only from the confirm button; errors stay in the dialog so nothing closes on a failure.
 */
export const ConfirmDialog = ({
  open,
  onClose,
  title,
  description,
  confirmLabel = 'Obriši',
  onConfirm,
  pending = false,
  error,
  confirmDisabled = false,
  confirmVariant = 'danger',
  children,
}: TConfirmDialogProps) => (
  <Modal
    open={open}
    onClose={onClose}
    size="sm"
    role="alertdialog"
    title={title}
    description={description}
    actions={
      <>
        <Button variant="secondary" onClick={onClose} data-autofocus>
          Otkaži
        </Button>
        <Button
          variant={confirmVariant}
          onClick={onConfirm}
          loading={pending}
          disabled={confirmDisabled}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    {error && <Alert tone="danger">{error}</Alert>}
    {children}
  </Modal>
);
