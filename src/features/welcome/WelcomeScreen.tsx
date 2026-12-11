import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, m } from 'motion/react';
import { useSettings } from '../../app/settingsContext';
import { useCloud } from '../../cloud/cloudContext';
import { AccountPanel } from '../account/AccountPanel';
import { DrPaw } from '../../mascot/DrPaw';
import { Kitten } from '../../mascot/Kitten';
import type { ThemeId } from '../../db/types';
import { t } from '../../i18n';
import { THEMES } from '../../theme/resolveTheme';
import { Button } from '../../ui/Button';
import styles from './WelcomeScreen.module.css';

type Step = 'theme' | 'account' | 0 | 1 | 2;

/** First launch: « Choisis ton ambiance » then a 3-step skippable onboarding. */
export default function WelcomeScreen() {
  const { settings, update, activeTheme } = useSettings();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('theme');
  const [dir, setDir] = useState(1);
  const followId = useId();
  const cloud = useCloud();

  const finish = async () => {
    await update({ hasSeenWelcome: true });
    navigate('/', { replace: true });
  };
  const go = (next: Step, d = 1) => {
    setDir(d);
    setStep(next);
  };
  const choose = (theme: ThemeId) => void update({ theme, followSystem: false });

  // Signed in from « J'ai déjà un compte » and the first sync brought the progress back: go home.
  const restored = step === 'account' && cloud.status === 'signedIn' && cloud.syncCount > 0;
  useEffect(() => {
    if (restored) void finish();
    // finish only navigates and saves a flag; run once when restored flips on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restored]);

  if (step === 'account') {
    return (
      <main className={styles.screen}>
        <h1 className={styles.title}>{t.account.welcomeTitle}</h1>
        <p className={styles.sub}>{t.account.welcomeSub}</p>
        <AccountPanel />
        <Button variant="ghost" block onClick={() => go(0)}>
          {t.account.welcomeSkip}
        </Button>
      </main>
    );
  }

  if (step === 'theme') {
    return (
      <main className={styles.screen}>
        <h1 className={styles.title}>{t.welcome.chooseTitle}</h1>
        <p className={styles.sub}>{t.welcome.chooseSub}</p>
        <fieldset className={styles.themes}>
          <legend className="visually-hidden">{t.settings.theme}</legend>
          {THEMES.map((id) => (
            <label key={id} className={styles.themeCard} data-theme={id}>
              <input
                type="radio"
                name="welcome-theme"
                className="visually-hidden"
                checked={settings.followSystem ? activeTheme === id : settings.theme === id}
                onChange={() => choose(id)}
              />
              <span className={styles.preview} aria-hidden>
                <span className={styles.miniCard}>
                  <span className={styles.miniQ}>{t.welcome.sampleQuestion}</span>
                  <span className={styles.miniBtn}>{t.review.show}</span>
                </span>
                <DrPaw state="idle" level={2} size={70} />
              </span>
              <span className={styles.themeName}>{t.themes[id]}</span>
            </label>
          ))}
        </fieldset>
        <label htmlFor={followId} className={styles.follow}>
          <input
            id={followId}
            type="checkbox"
            checked={settings.followSystem}
            onChange={(e) => void update({ followSystem: e.currentTarget.checked })}
          />
          {t.settings.followSystem}
        </label>
        <Button block className={styles.start} onClick={() => go(0)}>
          {t.welcome.start}{' '}
          <span className={styles.pawPress} aria-hidden>
            🐾
          </span>
        </Button>
        <Button variant="ghost" block onClick={() => go('account')}>
          {t.account.welcomeLink}
        </Button>
      </main>
    );
  }

  const slides = [
    {
      title: t.welcome.s1Title,
      body: t.welcome.s1Body,
      art: (
        <div className={styles.art}>
          <div className={styles.flipDemo} aria-hidden>
            <span className={styles.flipFront}>?</span>
            <span className={styles.flipBack}>✓</span>
          </div>
          <DrPaw state="thinking" level={2} size={110} />
        </div>
      ),
    },
    {
      title: t.welcome.s2Title,
      body: t.welcome.s2Body,
      art: (
        <ul className={styles.ratings} aria-hidden>
          <li data-r="again">← {t.ratings.again}</li>
          <li data-r="hard">↓ {t.ratings.hard}</li>
          <li data-r="good">→ {t.ratings.good}</li>
          <li data-r="easy">↑ {t.ratings.easy}</li>
        </ul>
      ),
    },
    {
      title: t.welcome.s3Title,
      body: t.welcome.s3Body,
      art: (
        <div className={styles.levels} aria-hidden>
          <DrPaw state="idle" level={1} size={64} />
          <Kitten pose="walk" coat="ginger" size={44} />
          <DrPaw state="idle" level={3} size={72} />
          <Kitten pose="run" coat="cream" size={44} />
          <DrPaw state="levelUp" level={7} size={84} />
        </div>
      ),
    },
  ] as const;
  const slide = slides[step];

  return (
    <main className={styles.screen}>
      <button type="button" className={styles.skip} onClick={() => void finish()}>
        {t.welcome.skip}
      </button>
      <div className={styles.slideArea}>
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <m.section
            key={step}
            className={styles.slide}
            custom={dir}
            initial={{ x: dir * 80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: dir * -80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.4}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60 && step < 2) go((step + 1) as Step, 1);
              else if (info.offset.x > 60 && step > 0) go((step - 1) as Step, -1);
            }}
            aria-roledescription={t.welcome.slide}
            aria-label={`${step + 1} / 3`}
          >
            {slide.art}
            <h1 className={styles.title}>{slide.title}</h1>
            <p className={styles.sub}>{slide.body}</p>
          </m.section>
        </AnimatePresence>
      </div>
      <div className={styles.dots} aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} data-active={i === step} />
        ))}
      </div>
      <Button block onClick={() => (step === 2 ? void finish() : go((step + 1) as Step))}>
        {step === 2 ? t.welcome.letsGo : t.welcome.next}
      </Button>
    </main>
  );
}
