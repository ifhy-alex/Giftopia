export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-festive-dots"
    >
      {/* Orbe superior carmesí */}
      <div className="animate-float-slow absolute -left-24 -top-28 h-80 w-80 rounded-full bg-rose-400/20 blur-3xl sm:h-[28rem] sm:w-[28rem] dark:bg-rose-600/15" />

      {/* Orbe derecho dorado champán */}
      <div
        style={{ animationDelay: '-4s' }}
        className="animate-float-slow absolute -right-24 top-28 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl sm:h-96 sm:w-96 dark:bg-amber-500/10"
      />

      {/* Orbe inferior pino esmeralda */}
      <div
        style={{ animationDelay: '-7s' }}
        className="animate-float-slow absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl sm:h-[26rem] sm:w-[26rem] dark:bg-emerald-500/10"
      />

      {/* Estrellas de 4 puntas sutiles */}
      <svg
        className="animate-pulse-soft absolute left-[12%] top-[18%] hidden h-5 w-5 text-amber-500/45 sm:block dark:text-amber-300/40"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
      </svg>
      <svg
        style={{ animationDelay: '-1.2s' }}
        className="animate-pulse-soft absolute right-[15%] top-[24%] hidden h-4 w-4 text-rose-500/40 sm:block dark:text-rose-400/35"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
      </svg>
      <svg
        style={{ animationDelay: '-2.1s' }}
        className="animate-pulse-soft absolute bottom-[22%] right-[20%] hidden h-5 w-5 text-emerald-500/35 lg:block dark:text-emerald-400/30"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
      </svg>
    </div>
  );
}
