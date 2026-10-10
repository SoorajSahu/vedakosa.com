export interface ParsedVerse {
  unitLabel: string;
  verseNumberStart: number;
  verseNumberEnd: number;
  devanagari?: string;
  transliteration?: string;
  synonyms: Array<{ word: string; definition: string }>;
  translation: string;
  purportHtml: string;
}

export function dokuwikiToHtml(wikiText: string): string {
  let html = wikiText
    .replace(/\r\n/g, '\n')
    // Remove wiki macro tags
    .replace(/<masonry>[\s\S]*?<\/masonry>/gi, '')
    .replace(/<card>[\s\S]*?<\/card>/gi, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    // Wiki links [[target|text]] or [[target]]
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    // Bold and italic
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\/\/(.*?)\/\//g, '<em>$1</em>')
    // Em-dashes
    .replace(/---/g, '—')
    .replace(/--/g, '—');

  const paragraphs = html
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !p.startsWith('====') && !p.startsWith('====='));

  return paragraphs.map((p) => `<p>${p}</p>`).join('\n');
}

export function parseSynonyms(synonymsBlock: string): Array<{ word: string; definition: string }> {
  const cleaned = synonymsBlock
    // Resolve [[synonyms:...:word]] or [[synonyms:word]] to word
    .replace(/\[\[(?:[^|\]]*:)?([^|\]]+)\]\]/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/\/\//g, '')
    .replace(/\*\*/g, '')
    .replace(/\r\n/g, ' ')
    .replace(/\n/g, ' ')
    .trim();

  const entries = cleaned.split(';');
  const results: Array<{ word: string; definition: string }> = [];

  for (const entry of entries) {
    const trimmed = entry.trim();
    if (!trimmed) continue;

    let splitIndex = -1;
    let sepLen = 0;

    if (trimmed.indexOf('---') !== -1) {
      splitIndex = trimmed.indexOf('---');
      sepLen = 3;
    } else if (trimmed.indexOf('--') !== -1) {
      splitIndex = trimmed.indexOf('--');
      sepLen = 2;
    } else if (trimmed.indexOf(' — ') !== -1) {
      splitIndex = trimmed.indexOf(' — ');
      sepLen = 3;
    } else if (trimmed.indexOf('—') !== -1) {
      splitIndex = trimmed.indexOf('—');
      sepLen = 1;
    } else if (trimmed.indexOf(' - ') !== -1) {
      splitIndex = trimmed.indexOf(' - ');
      sepLen = 3;
    }

    if (splitIndex !== -1) {
      const word = trimmed.slice(0, splitIndex).trim();
      const definition = trimmed.slice(splitIndex + sepLen).trim().replace(/\.$/, '');
      if (word && definition) {
        results.push({ word, definition });
      }
    }
  }

  return results;
}
