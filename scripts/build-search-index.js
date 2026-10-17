import fs from 'fs';
import path from 'path';

const versesPath = path.resolve('src/data/verses.json');
const outputPath = path.resolve('public/search-index.json');

const raw = fs.readFileSync(versesPath, 'utf8');
const verses = JSON.parse(raw);

console.log(`Processing ${verses.length} verses...`);

const searchIndex = verses.map((v) => {
  const cleanIast = (v.iast || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\n+/g, ' ')
    .trim();
  
  const cleanDeva = (v.devanagari || '')
    .replace(/\n+/g, ' ')
    .trim();

  const cleanTrans = (v.translation || '')
    .replace(/\n+/g, ' ')
    .trim();

  const cleanTransHi = (v.translationHi || '')
    .replace(/\n+/g, ' ')
    .trim();

  // Full purport snippet for keyword searching
  const cleanPurport = (v.purport || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\n+/g, ' ')
    .trim()
    .substring(0, 400);

  // Extract verse range from label (e.g. "TEXT 16-18" -> "16-18")
  let displayUnit = String(v.unit);
  const rangeMatch = v.label ? v.label.match(/(\d+\s*-\s*\d+)/) : null;
  if (rangeMatch) {
    displayUnit = rangeMatch[1].replace(/\s+/g, '');
  }

  // Extract individual verse aliases for range (e.g. "16-18" -> ["16", "17", "18"])
  const aliases = [];
  if (rangeMatch) {
    const [start, end] = rangeMatch[1].split('-').map((n) => parseInt(n.trim(), 10));
    if (!isNaN(start) && !isNaN(end)) {
      for (let i = start; i <= end; i++) {
        aliases.push(String(i));
      }
    }
  }

  const bookName = v.bookTitle ? v.bookTitle.replace(/ As It Is/gi, '').trim() : 'Bhagavad-gītā';
  const shortPrefix = v.bookSlug ? v.bookSlug.toUpperCase() : 'BG';

  return {
    id: `${v.bookSlug}-${v.chapterNum}-${v.unit}`,
    slug: v.bookSlug,
    chapter: String(v.chapterNum),
    unit: String(v.unit),
    displayUnit,
    aliases,
    ref: `${bookName} ${v.chapterNum}.${displayUnit}`,
    shortRef: `${shortPrefix} ${v.chapterNum}.${displayUnit}`,
    chapterTitle: v.chapterTitle || '',
    deva: cleanDeva,
    iast: cleanIast,
    translation: cleanTrans,
    translationHi: cleanTransHi,
    purportSnippet: cleanPurport
  };
});

fs.writeFileSync(outputPath, JSON.stringify(searchIndex));
console.log(`Successfully generated ${outputPath}`);
console.log(`File size: ${(fs.statSync(outputPath).size / 1024).toFixed(1)} KB`);
