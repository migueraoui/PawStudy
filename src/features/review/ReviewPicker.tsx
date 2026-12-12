import { useParams, useSearchParams } from 'react-router';
import { useSettings } from '../../app/settingsContext';
import { useCatalog } from '../../content/useContent';
import { fmt, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { DrPaw } from '../../mascot/DrPaw';
import { Page } from '../../ui/Page';
import { useProfileName } from '../account/useProfileName';
import { ModeSwitch } from '../catalog/CatalogParts';
import { ModuleCourses } from '../catalog/ModuleCourses';
import { ModuleList } from '../catalog/ModuleList';
import { isOpen } from '../catalog/useCatalogData';
import { useProfile } from '../gamification/useProfile';
import styles from './ReviewPicker.module.css';

const P = t.picker;

/** « Séance du jour » or « Révision libre », kept in the address (?mode=cram). */
function useMode() {
  const [params, setParams] = useSearchParams();
  const cram = params.get('mode') === 'cram';
  const setCram = (m: boolean) => setParams(m ? { mode: 'cram' } : {}, { replace: true });
  return [cram, setCram] as const;
}

/** Réviser: pick a module (then a course) and study or free review before the session starts. */
export default function ReviewPicker() {
  const [cram, setCram] = useMode();
  const name = useProfileName();
  const profile = useProfile();
  const { settings } = useSettings();
  const animated = settings.mascotAnimated && !settings.reduceMotion && !prefersReducedMotion();

  return (
    <Page title={t.nav.review}>
      <header className={styles.hero}>
        <DrPaw state="curious" level={profile.level} size={88} animated={animated} />
        <p className={styles.bubble}>
          <strong>{name ? fmt(P.titleName, { name }) : P.title}</strong>
          <span>{P.sub}</span>
        </p>
      </header>
      <ModeSwitch cram={cram} onChange={setCram} />
      <ModuleList kind="study" cram={cram} />
    </Page>
  );
}

/** Réviser → a module: its courses, each one starts a session. */
export function ReviewModuleScreen() {
  const [cram, setCram] = useMode();
  const { moduleId = '' } = useParams();
  const mod = useCatalog().modules.find((m) => m.id === moduleId);
  const back = { to: cram ? '/study?mode=cram' : '/study', label: t.nav.review };
  if (!mod || !isOpen(mod)) {
    return (
      <Page title={t.nav.review} back={back}>
        <p>{t.catalog.moduleNotFound}</p>
      </Page>
    );
  }
  return (
    <Page title={mod.title} back={back}>
      <ModeSwitch cram={cram} onChange={setCram} />
      <ModuleCourses key={mod.id} kind="study" mod={mod} cram={cram} />
    </Page>
  );
}
