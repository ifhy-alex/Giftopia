import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('giftopia-theme', dark ? 'dark' : 'light');
    } catch {
      // ignorar errores de almacenamiento
    }
  }, [dark]);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      onClick={() => setDark((prev) => !prev)}
      className="relative h-9 w-[4.25rem] shrink-0 rounded-full border-2 border-ink bg-mustard shadow-brut-sm transition-colors dark:bg-cobalt"
    >
      <span
        className={`absolute left-0.5 top-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-card text-ink transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          dark ? 'translate-x-8' : 'translate-x-0'
        }`}
      >
        {dark ? (
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}
