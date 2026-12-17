import { useAuth } from '@/lib/auth';
import { useLegalStatus } from '@/lib/legal';
import { LegalReview, LegalStatusError } from './index';

/** Over every screen while signed in: the required review, if something is outstanding. */
export const LegalGateHost = () => {
  const auth = useAuth();
  const status = useLegalStatus(auth.status === 'signedIn');
  if (auth.status !== 'signedIn' || status.isPending) return null;
  if (status.isError) {
    return (
      <LegalStatusError
        onRetry={() => void status.refetch()}
        onSignOut={() => void auth.signOut()}
      />
    );
  }
  if (status.data.allowed) return null;
  return <LegalReview items={status.data.outstanding} onSignOut={() => void auth.signOut()} />;
};
