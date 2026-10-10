================================================================================
INGESTION PIPELINE SPECIFICATION: vaniwiki/prabhupada-books
Instructions for AI Agent CLI
SOURCE REPOSITORY OVERVIEW

Repository: https://github.com/vaniwiki/prabhupada-books
Base Format: DokuWiki syntax (resembling Creole wiki syntax)
Directory Layout:
books/
bg/        (Bhagavad-gita As It Is - 18 chapter text files: 01.txt - 18.txt)
sb/        (Srimad-Bhagavatam - organized by canto subdirectories: sb/01/01.txt)
cc/        (Sri Caitanya-caritamrta - adi, madhya, antya)
...        (Additional books: nod, nok, bs, etc.)

DokuWiki Formatting Patterns to Parse:

Headings:
====== Chapter Title ====== (H1)
===== Section Heading ===== (H2: Devanagari, Verse, Synonyms, Translation, Purport)
==== Text 13 ====           (H3: Verse / Unit boundaries)

Inline Typography:
//italic text//             -> Render as italic text
bold text               -> Render as bold text

Section Tags per Unit:
===== Devanagari =====      -> Source Devanagari verse characters
===== Verse =====           -> IAST transliterated verse lines
===== Synonyms =====        -> Delimited word meanings ("//word// -- meaning;")
===== Translation =====     -> Target English synthesis
===== Purport =====         -> Rich prose commentary

SETUP COMMANDS FOR AGENT CLI

Run these shell commands in the project root:

Install SQLite database manipulation and TypeScript execution tooling
npm install better-sqlite3
npm install -D @types/better-sqlite3 tsx

Clone the data source repository into raw-data (shallow clone)
mkdir -p raw-data
git clone --depth 1 https://github.com/vaniwiki/prabhupada-books.git raw-data/prabhupada-books

PARSER MODULE (scripts/parse-dokuwiki.ts)

Create file scripts/parse-dokuwiki.ts:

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
.replace(/(.?)/g, '$1')
.replace(///(.?)///g, '$1')
.replace(/\r\n/g, '\n');

const paragraphs = html
.split(/\n\s*\n/)
.map(p => p.trim())
.filter(p => p.length > 0 && !p.startsWith('===='));

return paragraphs.map(p => <p>${p}</p>).join('\n');
}

export function parseSynonyms(synonymsBlock: string): Array<{ word: string; definition: string }> {
const cleaned = synonymsBlock
.replace(/<[^>]*>/g, '')
.replace(////g, '')
.replace(//g, '')
.replace(/\n/g, ' ')
.trim();

const entries = cleaned.split(';');
const results: Array<{ word: string; definition: string }> = [];

for (const entry of entries) {
const trimmed = entry.trim();
if (!trimmed) continue;

const splitIndex = trimmed.indexOf('--') !== -1 
  ? trimmed.indexOf('--') 
  : trimmed.indexOf(' - ');

if (splitIndex !== -1) {
  const sepLen = trimmed.indexOf('--') !== -1 ? 2 : 3;
  const word = trimmed.slice(0, splitIndex).trim();
  const definition = trimmed.slice(splitIndex + sepLen).trim().replace(/\.$/, '');
  if (word && definition) {
    results.push({ word, definition });
  }
}
}

return results;
}

SEEDER & INGESTION SCRIPT (scripts/ingest-vaniwiki.ts)

Create file scripts/ingest-vaniwiki.ts:

import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { dokuwikiToHtml, parseSynonyms } from './parse-dokuwiki.js';

const DB_PATH = path.resolve('public/db/vedabase.sqlite3');
const SOURCE_DIR = path.resolve('raw-data/prabhupada-books/books');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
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
const insertChapter = db.prepare('INSERT OR IGNORE INTO chapters VALUES (?, ?, ?, ?, ?)');
const insertUnit = db.prepare('INSERT OR REPLACE INTO units VALUES (?, ?, ?, ?, ?, ?)');
const insertScript = db.prepare('INSERT OR REPLACE INTO unit_scripts VALUES (?, ?, ?, ?)');
const insertSynonym = db.prepare('INSERT OR REPLACE INTO unit_synonyms VALUES (?, ?, ?, ?, ?, ?, ?)');
const insertTranslation = db.prepare('INSERT OR REPLACE INTO unit_translations VALUES (?, ?, ?, ?)');
const insertPurport = db.prepare('INSERT OR REPLACE INTO unit_purports VALUES (?, ?, ?, ?)');
const insertFts = db.prepare('INSERT INTO unit_fts VALUES (?, ?, ?, ?, ?)');

function processBhagavadGita() {
console.log('Ingesting Bhagavad-gita As It Is...');

insertCorpus.run('vedic-canon', 'canon', 'Canonical Vedic Literature');
insertBook.run('bg', 'vedic-canon', 'bg', 1, 'scripture');

const bgDir = path.join(SOURCE_DIR, 'bg');
if (!fs.existsSync(bgDir)) {
throw new Error(Directory not found: ${bgDir}. Confirm repository is cloned in raw-data/);
}

const files = fs.readdirSync(bgDir).filter(f => f.endsWith('.txt')).sort();

for (const file of files) {
const chapterMatch = file.match(/(\d+)/);
if (!chapterMatch) continue;

const chapterNum = parseInt(chapterMatch[1], 10);
const chapterId = `bg-${chapterNum}`;
insertChapter.run(chapterId, 'bg', chapterNum, `chapter-${chapterNum}`, `Chapter ${chapterNum}`);

const rawContent = fs.readFileSync(path.join(bgDir, file), 'utf-8');
const verseBlocks = rawContent.split(/(?====+\s*TEXT)/i);

let sequence = 1;
for (const block of verseBlocks) {
  if (!block.trim() |
| !block.includes('=== Text')) continue;

  const headerMatch = block.match(/====+\s*(TEXT\w*\s*(\d+)(?:-(\d+))?)\s*====+/i);
  if (!headerMatch) continue;

  const label = headerMatch[1].toUpperCase();
  const verseStart = parseInt(headerMatch[2], 10);
  const verseEnd = headerMatch[3] ? parseInt(headerMatch[3], 10) : verseStart;
  const unitId = `bg-${chapterNum}-${verseStart}`;

  const devanagariMatch = block.match(/=====+\s*Devanagari\s*=====+([\s\S]*?)(?====+)/i);
  const verseMatch = block.match(/=====+\s*Verse\s*=====+([\s\S]*?)(?====+)/i);
  const synonymsMatch = block.match(/=====+\s*Synonyms\s*=====+([\s\S]*?)(?====+)/i);
  const translationMatch = block.match(/=====+\s*Translation\s*=====+([\s\S]*?)(?====+)/i);
  const purportMatch = block.match(/=====+\s*Purport\s*=====+([\s\S]*?)$/i);

  const devanagariText = devanagariMatch ? devanagariMatch[1].trim() : '';
  const iastText = verseMatch ? verseMatch[1].replace(/\/\//g, '').trim() : '';
  const synonymsRaw = synonymsMatch ? synonymsMatch[1].trim() : '';
  const translationText = translationMatch 
    ? translationMatch[1].replace(/\/\//g, '').replace(/\*\*/g, '').trim() 
    : '';
  const purportHtml = purportMatch ? dokuwikiToHtml(purportMatch[1]) : '';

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
}
}

console.log('Ingestion complete: public/db/vedabase.sqlite3 generated.');
}

const run = db.transaction(() => processBhagavadGita());
run();

EXECUTION & VERIFICATION TEST

Add script runner to package.json:
"scripts": {
"db:ingest": "tsx scripts/ingest-vaniwiki.ts"
}

Run ingestion:
npm run db:ingest

Verification command:
node -e "
const db = require('better-sqlite3')('public/db/vedabase.sqlite3');
const row = db.prepare('SELECT u.unit_label, t.translation_text FROM units u JOIN unit_translations t ON u.id = t.unit_id WHERE u.id = ?').get('bg-2-13');
console.log(row);
"

Expected output:
{
unit_label: 'TEXT 13',
translation_text: 'As the embodied soul continuously passes, in this body, from boyhood to youth to old age...'
}