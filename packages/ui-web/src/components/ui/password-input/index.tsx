'use client';

import { forwardRef, useState } from 'react';
import { Input } from '../input';
import { SToggle } from './styles';
import type { TPasswordInputProps } from './types';

const EYE = 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z';
const PUPIL = 'M12 14.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5Z';

/** Password field with a show/hide toggle (`aria-pressed`), never auto-revealed. */
export const PasswordInput = forwardRef<HTMLInputElement, TPasswordInputProps>(
  ({ showLabel = 'Prikaži lozinku', hidePasswordLabel = 'Sakrij lozinku', ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    return (
      <Input
        {...props}
        ref={ref}
        type={visible ? 'text' : 'password'}
        endAdornment={
          <SToggle
            type="button"
            aria-label={visible ? hidePasswordLabel : showLabel}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={EYE} />
              <path d={PUPIL} />
              {visible && <path d="M4 4l16 16" />}
            </svg>
          </SToggle>
        }
      />
    );
  },
);

PasswordInput.displayName = 'PasswordInput';
