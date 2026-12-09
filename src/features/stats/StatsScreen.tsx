import { t } from '../../i18n';
import { Page } from '../../ui/Page';

export default function StatsScreen() {
  return (
    <Page title={t.stats.title}>
      <p style={{ color: 'var(--text-muted)' }}>{t.stats.empty}</p>
    </Page>
  );
}
