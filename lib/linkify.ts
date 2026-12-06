const URL_SPLIT_REGEX = /(https?:\/\/[^\s<>"'“”«»`]+)/gi;

export interface ParsedUrlToken {
  cleanUrl: string;
  trailing: string;
}

export function splitUrlTrailingPunctuation(rawUrl: string): ParsedUrlToken {
  const match = rawUrl.match(/^(.*?)([.,;:!?)"'”»\]}*]*)$/);
  if (!match) {
    return { cleanUrl: rawUrl, trailing: '' };
  }
  return {
    cleanUrl: match[1] ?? rawUrl,
    trailing: match[2] ?? '',
  };
}

export function tokenizeTextWithUrls(
  text: string,
): Array<{ type: 'text'; value: string } | { type: 'url'; url: string; trailing: string }> {
  const rawParts = text.split(URL_SPLIT_REGEX);
  return rawParts
    .filter((p) => p.length > 0)
    .map((part) => {
      if (/^https?:\/\//i.test(part)) {
        const { cleanUrl, trailing } = splitUrlTrailingPunctuation(part);
        return { type: 'url' as const, url: cleanUrl, trailing };
      }
      return { type: 'text' as const, value: part };
    });
}

export function getFriendlyDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return 'Ver enlace';
  }
}
