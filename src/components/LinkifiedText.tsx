import { ExternalLink } from 'lucide-react';

const URL_SPLIT_REGEX = /(https?:\/\/[^\s<>"']+)/gi;

function cleanTrailingPunctuation(rawUrl: string): { cleanUrl: string; trailing: string } {
  const match = rawUrl.match(/^(.*?)([.,;:!?)]*)$/);
  if (!match) return { cleanUrl: rawUrl, trailing: '' };
  return { cleanUrl: match[1] ?? rawUrl, trailing: match[2] ?? '' };
}

function getFriendlyDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return 'Ver enlace';
  }
}

interface LinkifiedTextProps {
  text: string;
  className?: string;
}

/**
 * Renderiza texto de usuario escapado de forma segura y convierte URLs http(s)://
 * en botones limpios por dominio (ej. "amazon.com ↗") sin usar dangerouslySetInnerHTML.
 */
export function LinkifiedText({ text, className = '' }: LinkifiedTextProps) {
  const parts = text.split(URL_SPLIT_REGEX);

  return (
    <p className={`whitespace-pre-wrap break-words ${className}`}>
      {parts.map((part, idx) => {
        if (/^https?:\/\//i.test(part)) {
          const { cleanUrl, trailing } = cleanTrailingPunctuation(part);
          return (
            <span key={idx}>
              <a
                href={cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="mx-0.5 inline-flex items-center gap-1 rounded-lg border-2 border-coal bg-card px-2 py-0.5 font-sans text-xs font-extrabold text-cobalt shadow-[2px_2px_0_0_#1B1A17] transition hover:-translate-y-0.5 dark:text-mustard"
              >
                <span>{getFriendlyDomain(cleanUrl)}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
              {trailing}
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}
