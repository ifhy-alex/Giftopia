interface MarqueeProps {
  items: string[];
  className?: string;
}

function Star() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
    </svg>
  );
}

/** Cinta con texto en movimiento continuo. */
export function Marquee({ items, className = '' }: MarqueeProps) {
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden}>
      {[...items, ...items].map((text, i) => (
        <span
          key={`${text}-${i}`}
          className="flex items-center gap-5 pr-5 font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl"
        >
          {text}
          <Star />
        </span>
      ))}
    </div>
  );

  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`}>
      <div className="flex w-max animate-marquee">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
