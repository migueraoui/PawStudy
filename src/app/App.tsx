import { lazy } from 'react';
import { HashRouter, Route, Routes } from 'react-router';
import HomeScreen from '../features/home/HomeScreen';
import ReviewScreen from '../features/review/ReviewScreen';
import DecksScreen from '../features/decks/DecksScreen';
import { AppLayout } from './AppLayout';
import { SettingsProvider } from './SettingsProvider';

// Secondary screens are code-split to keep the initial bundle small.
const StatsScreen = lazy(() => import('../features/stats/StatsScreen'));
const SettingsScreen = lazy(() => import('../features/settings/SettingsScreen'));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomeScreen />} />
        <Route path="review" element={<ReviewScreen />} />
        <Route path="decks" element={<DecksScreen />} />
        <Route path="stats" element={<StatsScreen />} />
        <Route path="settings" element={<SettingsScreen />} />
        <Route path="*" element={<HomeScreen />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <SettingsProvider>
      {/* HashRouter: deep links (/#/review) work on GitHub Pages without a server. */}
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </SettingsProvider>
  );
}
