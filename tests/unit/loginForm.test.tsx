import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CloudContext, firstName, type CloudApi } from '../../src/cloud/cloudContext';
import { cloudErrorText } from '../../src/cloud/errors';
import { LoginForm } from '../../src/features/account/LoginForm';

function api(over: Partial<CloudApi> = {}): CloudApi {
  return {
    status: 'signedOut',
    user: null,
    restoring: false,
    syncing: false,
    lastSyncAt: null,
    syncCount: 0,
    syncError: null,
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
      <LoginForm />
    </CloudContext.Provider>,
  );

async function fillEmail() {
  await userEvent.click(screen.getByRole('button', { name: 'Continuer avec un e-mail' }));
  await userEvent.type(screen.getByLabelText('E-mail'), 'ilhem@example.com');
  await userEvent.type(screen.getByLabelText('Mot de passe'), 'secret123');
}

describe('LoginForm', () => {
  it('offers Google first', async () => {
    const a = api();
    mount(a);
    await userEvent.click(screen.getByRole('button', { name: 'Continuer avec Google' }));
    expect(a.signInGoogle).toHaveBeenCalled();
  });

  it('signs in, or creates an account, with the button pressed', async () => {
    const a = api();
    mount(a);
    await fillEmail();
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(a.signInEmail).toHaveBeenCalledWith('ilhem@example.com', 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'Créer un compte' }));
    expect(a.signUpEmail).toHaveBeenCalledWith('ilhem@example.com', 'secret123');
  });

  it('shows the message a failed sign-in returns', async () => {
    mount(
      api({ signInGoogle: vi.fn(() => Promise.reject(new Error('Pas de connexion internet.'))) }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Continuer avec Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pas de connexion internet.');
  });

  it('maps Firebase errors to French and keeps the first name', () => {
    expect(cloudErrorText({ code: 'auth/invalid-credential' })).toBe(
      'E-mail ou mot de passe incorrect.',
    );
    expect(cloudErrorText({ code: 'auth/popup-closed-by-user' })).toBe('');
    expect(firstName('Ilhem  Benali')).toBe('Ilhem');
    expect(firstName(null)).toBe('');
  });
});
