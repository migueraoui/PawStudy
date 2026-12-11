import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { HashRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import HomeScreen from '../features/home/HomeScreen';
import DecksScreen from '../features/decks/DecksScreen';
import { Splash } from '../features/splash/Splash';
import { DEFAULT_DECK_ID, loadDeck } from '../content/loader';
import { setHapticsEnabled } from '../lib/haptics';
import { setSoundEnabled } from '../lib/sound';
import { PawTapLayer } from '../ui/PawTapLayer';
import { AppLayout } from './AppLayout';
import { SettingsProvider } from './SettingsProvider';
import { CloudProvider } from '../cloud/CloudProvider';
import { useSettings } from './settingsContext';

// Secondary screens are code-split to keep the initial bundle small.
const DeckScreen = lazy(() => import('../features/decks/DeckScreen'));
const BrowseScreen = lazy(() => import('../features/decks/BrowseScreen'));
const StatsScreen = lazy(() => import('../features/stats/StatsScreen'));
const SettingsScreen = lazy(() => import('../features/settings/SettingsScreen'));
const LabScreen = lazy(() => import('../features/lab/LabScreen'));
const WelcomeScreen = lazy(() => import('../features/welcome/WelcomeScreen'));
const loadReview = () => import('../features/review/ReviewScreen');
const ReviewScreen = lazy(loadReview);
// The review screen is the next thing most people open: fetch it once the app is idle.
if (typeof window !== 'undefined') {
  const prefetch = () => void loadReview();
  if ('requestIdleCallback' in window) window.requestIdleCallback(prefetch, { timeout: 3000 });
  else setTimeout(prefetch, 1500);
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="welcome"
        element={
          <Suspense fallback={<div className="screen-fallback" aria-busy="true" />}>
            <WelcomeScreen />
          </Suspense>
        }
      />
      <Route
        path="review"
        element={
          <Suspense fallback={<div className="screen-fallback" aria-busy="true" />}>
            <ReviewScreen />
          </Suspense>
        }
      />
      <Route element={<AppLayout />}>
        <Route index element={<HomeScreen />} />
        <Route path="decks" element={<DecksScreen />} />
        <Route path="decks/:deckId" element={<DeckScreen />} />
        <Route path="decks/:deckId/browse" element={<BrowseScreen />} />
        <Route path="stats" element={<StatsScreen />} />
        <Route path="settings" element={<SettingsScreen />} />
        <Route path="lab" element={<LabScreen />} />
        <Route path="*" element={<HomeScreen />} />
      </Route>
    </Routes>
  );
}

function readFlag(storage: 'local' | 'session', key: string): boolean {
  try {
    return (storage === 'local' ? localStorage : sessionStorage).getItem(key) === '1';
  } catch {
    return false;
  }
}

/** Sends first-time users to the theme picker once the splash is gone. */
function FirstLaunchGate({ active }: { active: boolean }) {
  const { settings, loaded } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const done = useRef(false);
  useEffect(() => {
    if (!active || !loaded || done.current) return;
    done.current = true; // decide once per launch
    if (!settings.hasSeenWelcome && location.pathname !== '/welcome')
      navigate('/welcome', { replace: true });
  }, [active, loaded, settings.hasSeenWelcome, location.pathname, navigate]);
  return null;
}

function Shell() {
  const { settings, loaded } = useSettings();
  const [firstLaunch] = useState(() => !readFlag('local', 'ps.hasSeenWelcome'));
  const [splashDone, setSplashDone] = useState(() => readFlag('session', 'ps.skipSplash'));
  const [tasks, setTasks] = useState({ deck: false, fonts: false });

  // Real loading work the splash bar reports on.
  useEffect(() => {
    loadDeck(DEFAULT_DECK_ID)
      .catch(() => undefined)
      .finally(() => setTasks((s) => ({ ...s, deck: true })));
    const fonts = document.fonts?.ready ?? Promise.resolve();
    void fonts.then(() => setTasks((s) => ({ ...s, fonts: true })));
  }, []);

  useEffect(() => {
    setHapticsEnabled(settings.haptics);
    setSoundEnabled(settings.sound);
  }, [settings.haptics, settings.sound]);

  // Pause decorative loops while the tab is hidden.
  useEffect(() => {
    const onVis = () => (document.documentElement.dataset.hidden = String(document.hidden));
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const done = [loaded, tasks.deck, tasks.fonts].filter(Boolean).length;
  const onSplashDone = useCallback(() => setSplashDone(true), []);

  return (
    <>
      <AppRoutes />
      <FirstLaunchGate active={splashDone} />
      <PawTapLayer enabled={!settings.reduceMotion} />
      {!splashDone && (
        <Splash
          firstLaunch={firstLaunch}
          progress={done / 3}
          ready={done === 3}
          onDone={onSplashDone}
        />
      )}
    </>
  );
}

function MotionSettings({ children }: { children: React.ReactNode }) {
  const { settings } = useSettings();
  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
      {children}
    </MotionConfig>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <CloudProvider>
        <LazyMotion features={domMax} strict>
          <MotionSettings>
            {/* HashRouter: deep links (/#/review) work on GitHub Pages without a server. */}
            <HashRouter>
              <Shell />
            </HashRouter>
          </MotionSettings>
        </LazyMotion>
      </CloudProvider>
    </SettingsProvider>
  );
}
