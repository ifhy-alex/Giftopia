import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      try {
        localStorage.setItem('giftopia-theme', 'dark');
      } catch {
        // ignore storage errors
      }
    } else {
      root.classList.remove('dark');
      try {
        localStorage.setItem('giftopia-theme', 'light');
      } catch {
        // ignore storage errors
      }
    }
  }, [dark]);

  return (
    <button
      type="button"
      onClick={() => setDark((prev) => !prev)}
      aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={dark ? 'Modo claro' : 'Modo oscuro'}
      className="group relative inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl border border-stone-200/90 bg-white/90 text-stone-700 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:text-amber-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-amber-300 dark:hover:border-amber-500/50"
    >
      <Sun
        className={`h-5 w-5 transition-all duration-300 ${
          dark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
        } absolute`}
      />
      <Moon
        className={`h-5 w-5 transition-all duration-300 ${
          dark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
        } absolute`}
      />
    </button>
  );
}
