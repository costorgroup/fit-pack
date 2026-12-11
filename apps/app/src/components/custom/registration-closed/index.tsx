'use client';

import { ButtonLink, FoodIllustration } from '@fitpack/ui-web';
import { publicEnv } from '@/lib/env';
import { SLead, STitle } from '../form-layout';
import { SActions, SClosed, SPicture } from './styles';

/** Shown instead of the sign-up form while an administrator has sign-up switched off (ADR 033). */
export const RegistrationClosed = () => (
  <SClosed aria-labelledby="registration-closed">
    <SPicture>
      <FoodIllustration name="cloche" size={72} />
    </SPicture>
    <STitle id="registration-closed">Otvaranje naloga je trenutno zatvoreno</STitle>
    <SLead>
      Uskoro otvaramo vrata za nove korisnike. Ako već imate nalog, prijavite se i nastavite gde ste
      stali.
    </SLead>
    <SActions>
      <ButtonLink href="/login" size="lg" fullWidth>
        Nazad na prijavu
      </ButtonLink>
      <ButtonLink href={publicEnv.websiteUrl} variant="ghost" fullWidth>
        Početna strana
      </ButtonLink>
    </SActions>
  </SClosed>
);
