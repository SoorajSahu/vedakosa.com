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

  return {
    id: `${v.bookSlug}-${v.chapterNum}-${v.unit}`,
    slug: v.bookSlug,
    chapter: String(v.chapterNum),
    unit: String(v.unit),
    ref: `Bhagavad-gītā ${v.chapterNum}.${v.unit}`,
    shortRef: `BG ${v.chapterNum}.${v.unit}`,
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
