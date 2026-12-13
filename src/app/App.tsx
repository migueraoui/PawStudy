import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import HomeScreen from '../features/home/HomeScreen';
import DecksScreen, { DecksModuleScreen } from '../features/decks/DecksScreen';
import { Splash } from '../features/splash/Splash';
import { DEFAULT_DECK_ID, loadDeck } from '../content/loader';
import { setHapticsEnabled } from '../lib/haptics';
import { setSoundEnabled } from '../lib/sound';
import { PawTapLayer } from '../ui/PawTapLayer';
import { AppLayout } from './AppLayout';
import { SettingsProvider } from './SettingsProvider';
import { CloudProvider } from '../cloud/CloudProvider';
import { useSettings } from './settingsContext';
import { useCloud } from '../cloud/cloudContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

// Secondary screens are code-split to keep the initial bundle small.
const DeckScreen = lazy(() => import('../features/decks/DeckScreen'));
const BrowseScreen = lazy(() => import('../features/decks/BrowseScreen'));
const StatsScreen = lazy(() => import('../features/stats/StatsScreen'));
const SettingsScreen = lazy(() => import('../features/settings/SettingsScreen'));
const LabScreen = lazy(() => import('../features/lab/LabScreen'));
const ReviewPicker = lazy(() => import('../features/review/ReviewPicker'));
const ReviewModuleScreen = lazy(() =>
  import('../features/review/ReviewPicker').then((m) => ({ default: m.ReviewModuleScreen })),
);
const WelcomeScreen = lazy(() => import('../features/welcome/WelcomeScreen'));
const LoginScreen = lazy(() => import('../features/login/LoginScreen'));
const RestoringScreen = lazy(() =>
  import('../features/login/LoginScreen').then((m) => ({ default: m.RestoringScreen })),
);
const loadReview = () => import('../features/review/ReviewScreen');
const ReviewScreen = lazy(loadReview);
const BossScreen = lazy(() => import('../features/boss/BossScreen'));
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
        path="review"
        element={
          <Suspense fallback={<div className="screen-fallback" aria-busy="true" />}>
            <ReviewScreen />
          </Suspense>
        }
      />
      <Route
        path="boss/:deckId"
        element={
          <Suspense fallback={<div className="screen-fallback" aria-busy="true" />}>
            <BossScreen />
          </Suspense>
        }
      />
      <Route element={<AppLayout />}>
        <Route index element={<HomeScreen />} />
        <Route path="study" element={<ReviewPicker />} />
        <Route path="study/:moduleId" element={<ReviewModuleScreen />} />
        <Route path="decks" element={<DecksScreen />} />
        <Route path="decks/m/:moduleId" element={<DecksModuleScreen />} />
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

type View = 'loading' | 'login' | 'restoring' | 'welcome' | 'app';

/**
 * What the whole screen shows. The app needs an account: nobody signed in →
 * login; just signed in on this phone → wait for the progress to come back;
 * no name yet or intro not seen → welcome; otherwise the app.
 */
function useView(): { view: View; needName: boolean; needIntro: boolean } {
  const { settings, loaded } = useSettings();
  const cloud = useCloud();
  const name = useLiveQuery(async () => (await db.profile.get('me'))?.name ?? '', []);
  const needName = !name;
  const needIntro = !settings.hasSeenWelcome;
  let view: View = 'app';
  if (!loaded || cloud.status === 'loading' || name === undefined) view = 'loading';
  else if (cloud.status !== 'signedIn') view = 'login';
  else if (cloud.restoring) view = 'restoring';
  else if (needName || needIntro) view = 'welcome';
  return { view, needName, needIntro };
}

const fallback = <div className="screen-fallback" aria-busy="true" />;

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

  const { view, needName, needIntro } = useView();
  const done = [loaded, tasks.deck, tasks.fonts, view !== 'loading'].filter(Boolean).length;
  const onSplashDone = useCallback(() => setSplashDone(true), []);

  return (
    <>
      <Suspense fallback={fallback}>
        {view === 'loading' && fallback}
        {view === 'login' && <LoginScreen />}
        {view === 'restoring' && <RestoringScreen />}
        {view === 'welcome' && <WelcomeScreen needName={needName} needIntro={needIntro} />}
        {view === 'app' && <AppRoutes />}
      </Suspense>
      <PawTapLayer enabled={!settings.reduceMotion} />
      {!splashDone && (
        <Splash
          firstLaunch={firstLaunch}
          progress={done / 4}
          ready={done === 4}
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
