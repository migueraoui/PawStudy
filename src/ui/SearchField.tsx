import { useRef } from 'react';
import { t } from '../i18n';
import { CloseIcon, SearchIcon } from './icons';
import styles from './SearchField.module.css';

/** Rounded search box with a clear button, sized for thumbs. */
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.field}>
      <SearchIcon className={styles.icon} width={20} height={20} />
      <input
        ref={input}
        type="search"
        className={styles.input}
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
          // « Rechercher » on the phone keyboard: hide the keyboard to show the results
          if (e.key === 'Enter') input.current?.blur();
        }}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
      {value && (
        <button
          type="button"
          className={styles.clear}
          aria-label={t.catalog.clear}
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
        >
          <CloseIcon width={18} height={18} />
        </button>
      )}
    </div>
  );
}
