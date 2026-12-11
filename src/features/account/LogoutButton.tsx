import { useState } from 'react';
import { useNavigate } from 'react-router';
import { UNSAVED, useCloud } from '../../cloud/cloudContext';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';

const A = t.account;

/**
 * « Se déconnecter » with a confirmation. Saves first; if that fails (offline)
 * it warns that unsaved answers would be lost before signing out anyway.
 */
export function LogoutButton({ className }: { className?: string }) {
  const cloud = useCloud();
  const navigate = useNavigate();
  const [step, setStep] = useState<'idle' | 'confirm' | 'unsaved'>('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const out = async (force: boolean) => {
    setBusy(true);
    setError('');
    try {
      await cloud.signOut(force);
      // the next sign-in starts from the home screen
      navigate('/', { replace: true });
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === UNSAVED) setStep('unsaved');
      else {
        setError(msg);
        setStep('idle');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        className={className}
        disabled={busy}
        onClick={() => setStep('confirm')}
      >
        {A.signOut}
      </Button>
      {error && <p role="alert">{error}</p>}
      {step === 'confirm' && (
        <ConfirmDialog
          title={A.logoutTitle}
          confirmLabel={A.signOut}
          cancelLabel={A.cancel}
          onConfirm={() => void out(false)}
          onCancel={() => setStep('idle')}
        >
          <p>{A.logoutBody}</p>
        </ConfirmDialog>
      )}
      {step === 'unsaved' && (
        <ConfirmDialog
          title={A.unsavedTitle}
          confirmLabel={A.logoutAnyway}
          cancelLabel={A.cancel}
          danger
          onConfirm={() => void out(true)}
          onCancel={() => setStep('idle')}
        >
          <p>{A.unsavedBody}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
