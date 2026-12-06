import { Link } from 'react-router-dom';

interface BrandMarkProps {
  subtitle?: string;
  to?: string;
}

export function BrandMark({ subtitle, to = '/' }: BrandMarkProps) {
  return (
    <Link to={to} className="group inline-flex items-center gap-2.5">
      <svg
        className="h-11 w-11 shrink-0 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105"
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
      >
        {/* Pino navideño estilizado sobre sello */}
        <rect
          x="3"
          y="5"
          width="38"
          height="36"
          rx="10"
          strokeWidth="2.5"
          className="fill-mint stroke-ink"
        />
        <polygon
          points="22,9 33,24 27,24 35,34 9,34 17,24 11,24"
          strokeWidth="2.3"
          strokeLinejoin="round"
          className="fill-[#2F855A] stroke-ink"
        />
        <rect
          x="19.5"
          y="34"
          width="5"
          height="4.5"
          strokeWidth="2"
          className="fill-mustard stroke-ink"
        />
        <circle cx="22" cy="8.5" r="3" strokeWidth="2" className="fill-mustard stroke-ink" />
        <circle cx="19" cy="22" r="1.7" className="fill-tomato" />
        <circle cx="25.5" cy="29" r="1.7" className="fill-mustard" />
      </svg>

      <span className="leading-none">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
            Christmas Mystery
          </span>
          <span className="hidden -rotate-2 rounded-md border-2 border-ink bg-mustard px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-coal shadow-brut-sm sm:inline-block">
            familia
          </span>
        </span>
        {subtitle && (
          <span className="mt-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink/55">
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  );
}
