'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('theme-change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('theme-change', callback);
  };
}

function getSnapshot() {
  return localStorage.getItem('theme') === 'dark';
}

function getServerSnapshot() {
  return false;
}

export default function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    const html = document.documentElement;
    if (isDark) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [isDark]);

  const toggleTheme = () => {
    const next = !isDark;
    localStorage.setItem('theme', next ? 'dark' : 'light');
    window.dispatchEvent(new Event('theme-change'));
  };

  return (
    <button
      onClick={toggleTheme}
      type="button"
      aria-label={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      title={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      className="min-w-[44px] min-h-[44px] flex items-center justify-center
        rounded-lg border border-gray-200 dark:border-slate-700
        bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200
        hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
    >
      {isDark ? <Sun className="w-5 h-5 text-orange-400" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}
