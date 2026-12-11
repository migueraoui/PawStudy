import { useId, useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useSettings } from '../../app/settingsContext';
import { firstName, useCloud } from '../../cloud/cloudContext';
import { setProfileName } from '../../db/profile';
import { DrPaw } from '../../mascot/DrPaw';
import { Kitten } from '../../mascot/Kitten';
import type { ThemeId } from '../../db/types';
import { t } from '../../i18n';
import { THEMES } from '../../theme/resolveTheme';
import { Button } from '../../ui/Button';
import styles from './WelcomeScreen.module.css';

type Step = 'name' | 'theme' | 0 | 1 | 2;

/**
 * After the first sign-in: « Comment tu t'appelles ? », then « Choisis ton
 * ambiance » and a 3-step skippable tour. `needIntro` is false when only the
 * name is missing (the rest was already seen, or came back from the cloud).
 */
export default function WelcomeScreen({
  needName,
  needIntro,
}: {
  needName: boolean;
  needIntro: boolean;
}) {
  const { settings, update, activeTheme } = useSettings();
  const cloud = useCloud();
  const [step, setStep] = useState<Step>(needName ? 'name' : 'theme');
  const [dir, setDir] = useState(1);
  const [name, setName] = useState(() => firstName(cloud.user?.name));
  const followId = useId();
  const nameId = useId();

  // The app shell shows the app as soon as the name is set and the intro seen.
  const finish = async () => {
    await update({ hasSeenWelcome: true });
  };
  const go = (next: Step, d = 1) => {
    setDir(d);
    setStep(next);
  };
  const choose = (theme: ThemeId) => void update({ theme, followSystem: false });

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    // the intro comes first so the shell does not switch away mid-way
    if (needIntro) go('theme');
    await setProfileName(name);
  };

  if (step === 'name') {
    return (
      <main className={styles.screen}>
        <div className={styles.nameArt} aria-hidden>
          <DrPaw state="wink" level={2} size={150} />
        </div>
        <h1 className={styles.title}>{t.account.nameTitle}</h1>
        <p className={styles.sub}>{t.account.nameSub}</p>
        <form className={styles.nameForm} onSubmit={(e) => void saveName(e)}>
          <label htmlFor={nameId} className="visually-hidden">
            {t.account.nameLabel}
          </label>
          <input
            id={nameId}
            className={styles.nameInput}
            placeholder={t.account.nameLabel}
            autoComplete="given-name"
            autoCapitalize="words"
            maxLength={40}
            required
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <Button type="submit" block disabled={!name.trim()}>
            {t.account.nameSave}
          </Button>
        </form>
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
