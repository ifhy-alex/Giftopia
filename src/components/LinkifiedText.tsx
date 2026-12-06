import { ExternalLink } from 'lucide-react';
import { getFriendlyDomain, tokenizeTextWithUrls } from '../../lib/linkify';

interface LinkifiedTextProps {
  text: string;
  className?: string;
}

/**
 * Renderiza texto de usuario escapado de forma segura y convierte URLs http(s)://
 * en botones limpios sin capturar comillas ni signos de puntuación finales.
 */
export function LinkifiedText({ text, className = '' }: LinkifiedTextProps) {
  const tokens = tokenizeTextWithUrls(text);

  return (
    <p className={`whitespace-pre-wrap break-words ${className}`}>
      {tokens.map((token, idx) => {
        if (token.type === 'url') {
          return (
            <span key={idx}>
              <a
                href={token.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="mx-0.5 inline-flex items-center gap-1 rounded-lg border-2 border-coal bg-card px-2 py-0.5 font-sans text-xs font-extrabold text-cobalt shadow-[2px_2px_0_0_#1B1A17] transition hover:-translate-y-0.5 dark:text-mustard"
              >
                <span>{getFriendlyDomain(token.url)}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
              {token.trailing}
            </span>
          );
        }
        return <span key={idx}>{token.value}</span>;
      })}
    </p>
  );
}
