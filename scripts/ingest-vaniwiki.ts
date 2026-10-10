import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { dokuwikiToHtml, parseSynonyms } from './parse-dokuwiki';

const DB_PATH = path.resolve('public/db/vedabase.sqlite3');
const SOURCE_DIR = path.resolve('raw-data/prabhupada-books/books');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// Remove old database if exists to ensure clean ingestion
if (fs.existsSync(DB_PATH)) {
  try {
    fs.unlinkSync(DB_PATH);
  } catch (e) {
    // In use or ignore
  }
}

const db = new Database(DB_PATH);

// Initialize schema
db.exec(`
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS corpora (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title_default TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  corpus_id TEXT REFERENCES corpora(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  canonical_order INTEGER NOT NULL,
  book_type TEXT NOT NULL DEFAULT 'scripture'
);

CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY,
  book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL,
  slug TEXT NOT NULL,
  canonical_title TEXT NOT NULL,
  UNIQUE(book_id, chapter_number)
);

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  chapter_id TEXT REFERENCES chapters(id) ON DELETE CASCADE,
  unit_sequence INTEGER NOT NULL,
  unit_label TEXT NOT NULL,
  verse_start INTEGER,
  verse_end INTEGER,
  UNIQUE(chapter_id, unit_sequence)
);

CREATE TABLE IF NOT EXISTS unit_scripts (
  id TEXT PRIMARY KEY,
  unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
  script_code TEXT NOT NULL,
  verse_text TEXT NOT NULL,
  UNIQUE(unit_id, script_code)
);

CREATE TABLE IF NOT EXISTS unit_synonyms (
  id TEXT PRIMARY KEY,
  unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
  sequence_index INTEGER NOT NULL,
  word_original TEXT NOT NULL,
  word_transliterated TEXT NOT NULL,
  definition TEXT NOT NULL,
  target_language TEXT NOT NULL DEFAULT 'en'
);

CREATE TABLE IF NOT EXISTS unit_translations (
  id TEXT PRIMARY KEY,
  unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL DEFAULT 'en',
  translation_text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS unit_purports (
  id TEXT PRIMARY KEY,
  unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL DEFAULT 'en',
  purport_content TEXT NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS unit_fts USING fts5(
  unit_id UNINDEXED,
  verse_text,
  synonyms_text,
  translation_text,
  purport_content,
  tokenize = 'unicode61 remove_diacritics 2'
);
`);

// Prepared statement caches
const insertCorpus = db.prepare('INSERT OR IGNORE INTO corpora VALUES (?, ?, ?)');
const insertBook = db.prepare('INSERT OR IGNORE INTO books VALUES (?, ?, ?, ?, ?)');
const insertChapter = db.prepare('INSERT OR REPLACE INTO chapters VALUES (?, ?, ?, ?, ?)');
const insertUnit = db.prepare('INSERT OR REPLACE INTO units VALUES (?, ?, ?, ?, ?, ?)');
const insertScript = db.prepare('INSERT OR REPLACE INTO unit_scripts VALUES (?, ?, ?, ?)');
const insertSynonym = db.prepare('INSERT OR REPLACE INTO unit_synonyms VALUES (?, ?, ?, ?, ?, ?, ?)');
const insertTranslation = db.prepare('INSERT OR REPLACE INTO unit_translations VALUES (?, ?, ?, ?)');
const insertPurport = db.prepare('INSERT OR REPLACE INTO unit_purports VALUES (?, ?, ?, ?)');
const insertFts = db.prepare('INSERT INTO unit_fts VALUES (?, ?, ?, ?, ?)');

function processBhagavadGita() {
  console.log('Ingesting Bhagavad-gita As It Is from raw-data/prabhupada-books/books/bg...');

  insertCorpus.run('vedic-canon', 'canon', 'Canonical Vedic Literature');
  insertBook.run('bg', 'vedic-canon', 'bg', 1, 'scripture');

  const bgDir = path.join(SOURCE_DIR, 'bg');
  if (!fs.existsSync(bgDir)) {
    throw new Error(`Directory not found: ${bgDir}. Confirm repository is cloned in raw-data/`);
  }

  // Find all chapter directories (1 to 18) or single chapter files
  const entries = fs.readdirSync(bgDir, { withFileTypes: true });
  const chapterDirs = entries
    .filter((e) => e.isDirectory() && /^\d+$/.test(e.name))
    .sort((a, b) => parseInt(a.name, 10) - parseInt(b.name, 10));

  let totalVerses = 0;
  let totalChapters = 0;

  if (chapterDirs.length > 0) {
    for (const dir of chapterDirs) {
      const chapterNum = parseInt(dir.name, 10);
      const chapterId = `bg-${chapterNum}`;
      const chapterDirPath = path.join(bgDir, dir.name);

      // Extract chapter title from start.txt if available
      let chapterTitle = `Chapter ${chapterNum}`;
      const startFile = path.join(chapterDirPath, 'start.txt');
      if (fs.existsSync(startFile)) {
        const startContent = fs.readFileSync(startFile, 'utf-8');
        const jsonMatch = startContent.match(/---json\s*([\s\S]*?)\s*---/);
        if (jsonMatch) {
          try {
            const meta = JSON.parse(jsonMatch[1]);
            if (meta.h1) chapterTitle = meta.h1;
            else if (meta.title) chapterTitle = meta.title;
          } catch (e) {
            // ignore
          }
        }
        if (chapterTitle === `Chapter ${chapterNum}`) {
          const h1Match = startContent.match(/======\s*(.+?)\s*======/);
          if (h1Match) chapterTitle = h1Match[1].trim();
        }
      }

      insertChapter.run(chapterId, 'bg', chapterNum, `chapter-${chapterNum}`, chapterTitle);
      totalChapters++;

      // Read verse files
      const verseFiles = fs
        .readdirSync(chapterDirPath)
        .filter((f) => f.endsWith('.txt') && f !== 'start.txt')
        .sort((a, b) => {
          const numA = parseInt(a, 10);
          const numB = parseInt(b, 10);
          return numA - numB;
        });

      const chapterVerses: string[] = [];
      let sequence = 1;
      for (const file of verseFiles) {
        const filePath = path.join(chapterDirPath, file);
        const rawContent = fs.readFileSync(filePath, 'utf-8');

        // Extract metadata from JSON frontmatter
        const jsonMatch = rawContent.match(/---json\s*([\s\S]*?)\s*---/);
        let meta: any = {};
        if (jsonMatch) {
          try {
            meta = JSON.parse(jsonMatch[1]);
          } catch (e) {
            // ignore
          }
        }

        // Determine verse range and label
        const baseNumMatch = file.replace(/\.txt$/, '').match(/(\d+)(?:-(\d+))?/);
        const verseStart = baseNumMatch ? parseInt(baseNumMatch[1], 10) : sequence;
        const verseEnd = baseNumMatch && baseNumMatch[2] ? parseInt(baseNumMatch[2], 10) : verseStart;
        const label = meta.label ? meta.label.toUpperCase() : `TEXT ${verseStart}${verseEnd > verseStart ? `-${verseEnd}` : ''}`;
        const unitId = `bg-${chapterNum}-${verseStart}`;

        // Devanagari verse
        let devanagariText = '';
        const devMatch = rawContent.match(/======[^\n]+======([\s\S]*?)=====\s*(?:Text|Verse)\s*=====/i);
        if (devMatch) {
          devanagariText = devMatch[1]
            .split('\n')
            .map((l) => l.replace(/^>\s*/, '').trim())
            .filter((l) => l && !l.startsWith('=====') && !l.startsWith('======'))
            .join('\n');
        }

        // IAST / Text
        let iastText = '';
        const textMatch = rawContent.match(/=====\s*(?:Text|Verse)\s*=====([\s\S]*?)=====\s*Synonyms\s*=====/i);
        if (textMatch) {
          iastText = textMatch[1]
            .split('\n')
            .map((l) => l.replace(/^>\s*/, '').trim())
            .filter((l) => l && !l.startsWith('=====') && !l.startsWith('======'))
            .join('\n');
        }

        // Synonyms
        let synonymsRaw = '';
        const synMatch = rawContent.match(/=====\s*Synonyms\s*=====([\s\S]*?)=====\s*Translation\s*=====/i);
        if (synMatch) {
          synonymsRaw = synMatch[1].trim();
        }

        // Translation
        let translationText = '';
        const transMatch = rawContent.match(/=====\s*Translation\s*=====([\s\S]*?)=====\s*Purport\s*=====/i);
        if (transMatch) {
          translationText = transMatch[1]
            .replace(/\*\*/g, '')
            .replace(/\/\//g, '')
            .trim();
        } else if (meta.description) {
          translationText = meta.description.trim();
        }

        // Purport
        let purportHtml = '';
        const purpMatch = rawContent.match(/=====\s*Purport\s*=====([\s\S]*)$/i);
        if (purpMatch) {
          purportHtml = dokuwikiToHtml(purpMatch[1]);
        }

        insertUnit.run(unitId, chapterId, sequence++, label, verseStart, verseEnd);

        if (devanagariText) {
          insertScript.run(`${unitId}-deva`, unitId, 'Deva', devanagariText);
        }
        if (iastText) {
          insertScript.run(`${unitId}-iast`, unitId, 'Latn-IAST', iastText);
        }
        if (synonymsRaw) {
          const parsedSyns = parseSynonyms(synonymsRaw);
          parsedSyns.forEach((syn, idx) => {
            insertSynonym.run(`${unitId}-syn-${idx}`, unitId, idx, syn.word, syn.word, syn.definition, 'en');
          });
        }
        if (translationText) {
          insertTranslation.run(`${unitId}-trans-en`, unitId, 'en', translationText);
        }
        if (purportHtml) {
          insertPurport.run(`${unitId}-purp-en`, unitId, 'en', purportHtml);
        }

        insertFts.run(unitId, `${devanagariText}\n${iastText}`, synonymsRaw, translationText, purportHtml);
        chapterVerses.push(String(verseStart));
        totalVerses++;

        const parsedSyns = synonymsRaw ? parseSynonyms(synonymsRaw) : [];
        const devaLines = devanagariText.split('\n').filter(Boolean);
        const padas = [];
        if (devaLines.length >= 2) {
          padas.push({ id: 'pada-a', deva: devaLines[0] });
          padas.push({ id: 'pada-b', deva: devaLines[1] });
          if (devaLines[2]) padas.push({ id: 'pada-c', deva: devaLines[2] });
          if (devaLines[3]) padas.push({ id: 'pada-d', deva: devaLines[3] });
        }

        allVerses.push({
          label,
          bookSlug: 'bg',
          chapterNum: String(chapterNum),
          unit: String(verseStart),
          bookTitle: 'Bhagavad-gītā As It Is',
          chapterTitle,
          devanagari: devanagariText,
          iast: iastText,
          padas,
          synonyms: parsedSyns,
          translation: translationText,
          purport: purportHtml,
          audioUrl: `/media/bg-${String(chapterNum).padStart(2, '0')}-${String(verseStart).padStart(2, '0')}.opus`,
          markers: [
            { index: 0, startMs: 500, endMs: 3400, targetRef: 'pada-a' },
            { index: 1, startMs: 3500, endMs: 6500, targetRef: 'pada-b' },
            { index: 2, startMs: 6700, endMs: 9800, targetRef: 'pada-c' },
            { index: 3, startMs: 10000, endMs: 13500, targetRef: 'pada-d' }
          ]
        });
      }

      catalogChapters.push({
        num: chapterNum,
        title: chapterTitle,
        totalVerses: verseFiles.length,
        verses: chapterVerses
      });
    }
  }

  // Set previous and next unit links across all verses
  for (let i = 0; i < allVerses.length; i++) {
    if (i > 0) {
      allVerses[i].prevUnit = {
        label: `${allVerses[i - 1].chapterNum > 1 ? `Ch ${allVerses[i - 1].chapterNum} ` : ''}${allVerses[i - 1].label}`,
        path: `/library/bg/${allVerses[i - 1].chapterNum}/${allVerses[i - 1].unit}`
      };
    }
    if (i < allVerses.length - 1) {
      allVerses[i].nextUnit = {
        label: `${allVerses[i + 1].chapterNum > 1 ? `Ch ${allVerses[i + 1].chapterNum} ` : ''}${allVerses[i + 1].label}`,
        path: `/library/bg/${allVerses[i + 1].chapterNum}/${allVerses[i + 1].unit}`
      };
    }
  }

  console.log(`Ingestion complete! Successfully ingested ${totalChapters} chapters and ${totalVerses} verses into ${DB_PATH}.`);

  // Write catalog to src/data/chapters.json and src/data/verses.json
  const dataDir = path.resolve('src/data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(
    path.join(dataDir, 'chapters.json'),
    JSON.stringify(catalogChapters, null, 2),
    'utf-8'
  );
  fs.writeFileSync(
    path.join(dataDir, 'verses.json'),
    JSON.stringify(allVerses, null, 2),
    'utf-8'
  );
  console.log(`Generated src/data/chapters.json and src/data/verses.json (${allVerses.length} verses).`);
}

const catalogChapters: any[] = [];
const allVerses: any[] = [];

const run = db.transaction(() => processBhagavadGita());
run();
db.close();
