import { useParams } from 'react-router';
import { useCatalog } from '../../content/useContent';
import { t } from '../../i18n';
import { Page } from '../../ui/Page';
import { ModuleCourses } from '../catalog/ModuleCourses';
import { ModuleList } from '../catalog/ModuleList';
import { isOpen } from '../catalog/useCatalogData';

/** Decks tab: the modules, with a search across modules, courses and sections. */
export default function DecksScreen() {
  return (
    <Page title={t.decks.title}>
      <ModuleList kind="decks" />
    </Page>
  );
}

/** One module's courses (Decks tab). */
export function DecksModuleScreen() {
  const { moduleId = '' } = useParams();
  const mod = useCatalog().modules.find((m) => m.id === moduleId);
  const back = { to: '/decks', label: t.catalog.allModules };
  if (!mod || !isOpen(mod)) {
    return (
      <Page title={t.decks.title} back={back}>
        <p>{t.catalog.moduleNotFound}</p>
      </Page>
    );
  }
  return (
    <Page title={mod.title} back={back}>
      <ModuleCourses key={mod.id} kind="decks" mod={mod} />
    </Page>
  );
}
