import { Link } from 'react-router-dom';

interface BrandMarkProps {
  subtitle?: string;
  to?: string;
}

export function BrandMark({ subtitle, to = '/' }: BrandMarkProps) {
  const content = (
    <div className="group inline-flex items-center gap-3">
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-rose-600 to-pink-700 text-white shadow-[0_8px_20px_-4px_rgba(225,29,72,0.5)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
        {/* Caja de regalo ilustrada */}
        <svg className="h-6 w-6" viewBox="0 0 32 32" fill="none">
          <rect x="5" y="14" width="22" height="14" rx="3" fill="#FFF1F2" />
          <rect x="3.5" y="10" width="25" height="5.5" rx="2" fill="#FFE4E6" />
          <rect x="14.25" y="10" width="3.5" height="18" fill="#E11D48" />
          <path
            d="M16 10C12.5 10 8.5 8.5 8.5 5.8C8.5 4 10.2 3 11.8 3C14 3 15.4 5.8 16 10Z"
            stroke="#FDE68A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M16 10C19.5 10 23.5 8.5 23.5 5.8C23.5 4 21.8 3 20.2 3C18 3 16.6 5.8 16 10Z"
            stroke="#FDE68A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
        <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950 shadow-sm">
          ✦
        </span>
      </div>

      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-white">
            Giftopia
          </span>
          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            Amigo Secreto
          </span>
        </div>
        {subtitle && (
          <p className="text-xs font-medium text-stone-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
    </div>
  );

  return (
    <Link to={to} className="rounded-2xl">
      {content}
    </Link>
  );
}
