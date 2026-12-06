import { CalendarHeart } from 'lucide-react';
import { getEventCountdownEs } from '../../lib/format';

interface CountdownBadgeProps {
  eventDate: string;
  eventLabel?: string;
}

export function CountdownBadge({ eventDate, eventLabel }: CountdownBadgeProps) {
  const info = getEventCountdownEs(eventDate);
  const label = eventLabel?.trim() || 'Intercambio';

  return (
    <span className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-[#DDF3E4] px-3.5 py-1.5 font-mono text-xs font-bold uppercase text-coal shadow-brut-sm">
      <CalendarHeart className="h-4 w-4 shrink-0 text-[#2F855A]" aria-hidden="true" />
      <span>
        {label}: <strong>{info.formattedDate}</strong> · {info.badgeText}
      </span>
    </span>
  );
}
