import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CloudContext, firstName, OFFLINE, type CloudApi } from '../../src/cloud/cloudContext';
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

describe('LoginForm', () => {
  it('signs in with Google only', async () => {
    const a = api();
    mount(a);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continuer avec Google' }));
    expect(a.signInGoogle).toHaveBeenCalledOnce();
  });

  it('shows the message a failed sign-in returns', async () => {
    mount(
      api({ signInGoogle: vi.fn(() => Promise.reject(new Error('Pas de connexion internet.'))) }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Continuer avec Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pas de connexion internet.');
  });

  it('says a connection is needed when Firebase could not load', () => {
    mount(api({ syncError: OFFLINE }));
    expect(screen.getByRole('alert')).toHaveTextContent('connexion internet est nécessaire');
  });

  it('maps Firebase errors to French and keeps the first name', () => {
    expect(cloudErrorText({ code: 'auth/popup-blocked' })).toMatch(/bloquée/);
    expect(cloudErrorText({ code: 'auth/popup-closed-by-user' })).toBe('');
    expect(firstName('Ilhem  Benali')).toBe('Ilhem');
    expect(firstName(null)).toBe('');
  });
});
