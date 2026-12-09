import type { ReactNode } from 'react';
import { AuthGate } from '@/components/custom/auth-gate';

/** Signed-in screens without the dashboard navigation (onboarding: no distractions). */
const FocusLayout = ({ children }: { children: ReactNode }) => <AuthGate>{children}</AuthGate>;

export default FocusLayout;
