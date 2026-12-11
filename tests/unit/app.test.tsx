import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AppRoutes } from '../../src/app/App';
import { SettingsProvider } from '../../src/app/SettingsProvider';
import { db } from '../../src/db/db';
import { CloudContext, type CloudApi } from '../../src/cloud/cloudContext';

/** Signed-in cloud stand-in: unit tests never talk to Firebase. */
const offlineCloud: CloudApi = {
  status: 'signedIn',
  user: { uid: 'u1', email: 'ilhem@example.com', name: 'Ilhem' },
  restoring: false,
  syncing: false,
  lastSyncAt: null,
  syncCount: 0,
  syncError: null,
  signInGoogle: async () => undefined,
  signInEmail: async () => undefined,
  signUpEmail: async () => undefined,
  resetPassword: async () => undefined,
  signOut: async () => undefined,
  syncNow: async () => undefined,
  replaceRemote: async () => undefined,
};

function renderAt(path: string) {
  return render(
    <SettingsProvider>
      <CloudContext.Provider value={offlineCloud}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </CloudContext.Provider>
    </SettingsProvider>,
  );
}

describe('app shell', () => {
  it('shows the 5 tabs in the main navigation', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    for (const label of ['Accueil', 'Réviser', 'Decks', 'Stats', 'Réglages']) {
      expect(nav).toHaveTextContent(label);
    }
    expect(screen.getByRole('link', { name: 'Réviser maintenant' })).toBeInTheDocument();
  });

  it('navigates to the lazy settings screen and switches theme live', async () => {
    await db.settings.clear();
    const user = userEvent.setup();
    renderAt('/');
    await user.click(screen.getByRole('link', { name: 'Réglages' }));

    const pastel = await screen.findByRole('radio', { name: 'Douceur Pastel' });
    await user.click(pastel);

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('douceur-pastel'));
    expect(pastel).toBeChecked();
    expect(screen.getByText('Made by Dr. Ilhem & Dev. Ilyes')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Nuit Rubis' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('nuit-rubis'));
  });

  it('lists Neurologique and greyed « Bientôt » modules', () => {
    renderAt('/decks');
    expect(screen.getByText('Neurologique')).toBeInTheDocument();
    expect(screen.getAllByText('Bientôt')).toHaveLength(2);
  });
});
