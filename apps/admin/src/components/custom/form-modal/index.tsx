'use client';

import { Alert, Button, Modal } from '@fitpack/ui-web';
import { useId } from 'react';
import { errorLines, errorMessage } from '@/lib/catalog';
import { SForm, SSecondary } from './styles';
import type { TFormModalProps } from './types';

/** Create and edit forms open here, over the list they belong to. Mount it only while open. */
export const FormModal = ({
  title,
  description,
  size = 'lg',
  onClose,
  onSubmit,
  submitLabel = 'Sačuvaj',
  submitting = false,
  submitDisabled = false,
  error,
  secondary,
  children,
}: TFormModalProps) => {
  const id = useId();
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      actions={
        <>
          {secondary && <SSecondary>{secondary}</SSecondary>}
          <Button variant="ghost" onClick={onClose}>
            Otkaži
          </Button>
          <Button type="submit" form={id} loading={submitting} disabled={submitDisabled}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <SForm
        id={id}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {!!error && (
          <Alert tone="danger">
            {typeof error === 'string'
              ? error
              : [errorMessage(error), ...errorLines(error)].join(' ')}
          </Alert>
        )}
        {children}
      </SForm>
    </Modal>
  );
};
