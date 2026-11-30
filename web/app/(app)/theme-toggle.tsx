'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'react';

/**
 * Toggles [data-theme] on <html> and remembers it. The initial value is set by
 * a blocking script in the root layout, so there is no flash of the wrong theme.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark');
  }, []);

  function toggle(): void {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try {
      localStorage.setItem('ml-theme', next ? 'dark' : 'light');
    } catch {
      // Private mode: the toggle still works for this page view.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className="rounded-lg border border-line px-2.5 py-1.5 text-ink/70 hover:bg-ink/5"
    >
      <FontAwesomeIcon icon={dark ? faSun : faMoon} className="h-3.5 w-3.5" fixedWidth />
    </button>
  );
}
