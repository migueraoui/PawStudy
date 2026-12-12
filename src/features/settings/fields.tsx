import { useId, useState, type ReactNode } from 'react';
import { t } from '../../i18n';
import styles from './SettingsScreen.module.css';
import { parseSteps } from './steps';

/** Label + hint on the left, a native checkbox styled as a switch on the right. */
export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.rowLabel}>
        {label}
        {hint && (
          <span id={`${id}-hint`} className={styles.hint}>
            {hint}
          </span>
        )}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.switch}
        aria-describedby={hint ? `${id}-hint` : undefined}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
    </div>
  );
}

/**
 * Whole number with − / + steppers. The draft is local and committed on blur or Entrée,
 * clamped to [min, max]. Mount with `key={value}` so outside changes reset the draft.
 */
export function NumberRow({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (v: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  const commit = (raw: string | number) => {
    const n = Math.round(Number(raw));
    const v = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : value;
    setDraft(String(v));
    if (v !== value) onCommit(v);
  };
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.rowLabel}>
        {label}
      </label>
      <div className={styles.stepper}>
        <button
          type="button"
          className={styles.stepBtn}
          aria-label={`${t.settings.decrease} : ${label}`}
          disabled={value <= min}
          onClick={() => commit(value - step)}
        >
          −
        </button>
        <input
          id={id}
          className={styles.number}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onBlur={(e) => commit(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget.value)}
        />
        <button
          type="button"
          className={styles.stepBtn}
          aria-label={`${t.settings.increase} : ${label}`}
          disabled={value >= max}
          onClick={() => commit(value + step)}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** Learning steps as free text, validated on blur. Mount with `key={value.join(' ')}`. */
export function StepsRow({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string[];
  onCommit: (v: string[]) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value.join(' '));
  const [error, setError] = useState(false);
  const commit = () => {
    const parsed = parseSteps(draft);
    setError(!parsed);
    if (parsed && parsed.join(' ') !== value.join(' ')) onCommit(parsed);
  };
  return (
    <div className={`${styles.row} ${styles.rowStack}`}>
      <label htmlFor={id} className={styles.rowLabel}>
        {label}
        <span id={`${id}-hint`} className={styles.hint}>
          {error ? t.settings.stepsError : t.settings.stepsHint}
        </span>
      </label>
      <input
        id={id}
        className={styles.text}
        value={draft}
        aria-invalid={error || undefined}
        aria-describedby={`${id}-hint`}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </div>
  );
}
