import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CloudContext, OFFLINE, type CloudApi } from '../../src/cloud/cloudContext';
import { AccountPanel } from '../../src/features/account/AccountPanel';
import { cloudErrorText } from '../../src/cloud/errors';

function api(over: Partial<CloudApi> = {}): CloudApi {
  return {
    status: 'signedOut',
    user: null,
    syncing: false,
    lastSyncAt: null,
    syncCount: 0,
    syncError: null,
    enable: vi.fn(),
    signInGoogle: vi.fn(async () => undefined),
    signInEmail: vi.fn(async () => undefined),
    signUpEmail: vi.fn(async () => undefined),
    resetPassword: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
    syncNow: vi.fn(async () => undefined),
    replaceRemote: vi.fn(async () => undefined),
    ...over,
  };
}
const mount = (a: CloudApi) =>
  render(
    <CloudContext.Provider value={a}>
      <AccountPanel />
    </CloudContext.Provider>,
  );

describe('AccountPanel', () => {
  it('signs in with email and password', async () => {
    const a = api();
    mount(a);
    expect(a.enable).toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('E-mail'), 'ilhem@example.com');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(a.signInEmail).toHaveBeenCalledWith('ilhem@example.com', 'secret123');
  });

  it('creates an account with the second button', async () => {
    const a = api();
    mount(a);
    await userEvent.type(screen.getByLabelText('E-mail'), 'ilhem@example.com');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }));
    expect(a.signUpEmail).toHaveBeenCalledWith('ilhem@example.com', 'secret123');
  });

  it('shows the error message a failed sign-in returns', async () => {
    const a = api({
      signInGoogle: vi.fn(async () => Promise.reject(new Error('Pas de connexion internet.'))),
    });
    mount(a);
    await userEvent.click(screen.getByRole('button', { name: /Continuer avec Google/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pas de connexion internet.');
  });

  it('shows the account, the last save, and offline state when signed in', () => {
    const a = api({
      status: 'signedIn',
      user: { uid: 'u1', email: 'ilhem@example.com', name: null },
      lastSyncAt: new Date().setHours(14, 32),
    });
    const { rerender } = mount(a);
    expect(screen.getByText('ilhem@example.com')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Sauvegardé à 14:32');
    rerender(
      <CloudContext.Provider value={{ ...a, syncError: OFFLINE }}>
        <AccountPanel />
      </CloudContext.Provider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Hors ligne');
  });

  it('maps Firebase error codes to French', () => {
    expect(cloudErrorText({ code: 'auth/invalid-credential' })).toBe(
      'E-mail ou mot de passe incorrect.',
    );
    expect(cloudErrorText({ code: 'auth/popup-closed-by-user' })).toBe('');
    expect(cloudErrorText({ code: 'permission-denied' })).toMatch(/règles Firestore/);
  });
});
