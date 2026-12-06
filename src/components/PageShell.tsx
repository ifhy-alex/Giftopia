import type { ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import { Doodles } from './Doodles';
import { ThemeToggle } from './ThemeToggle';

interface PageShellProps {
  children: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageShell({ children, subtitle, actions }: PageShellProps) {
  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Doodles />
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <BrandMark subtitle={subtitle} />
        <div className="flex items-center gap-2.5">
          {actions}
          <ThemeToggle />
        </div>
      </header>
      {children}
    </div>
  );
}
