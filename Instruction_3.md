================================================================================
BLOGSPOT HINDI SCRAPER & INGESTION SPECIFICATION FOR AI AGENT CLI
Target: Srimad Bhagavad Gita Yatharup (Hindi) -> Local SQLite DB
================================================================================

1. OBJECTIVE & SCOPE
Parse all Bhagavad Gita verses from the Blogspot archive 
(https://srimadbhagavadgitahindi.blogspot.com/) and inject Hindi Shloka, 
Shabdarth (Synonyms), Anuvad (Translation), and Tatparya (Purport) into the 
existing project database at 'public/db/vedabase.sqlite3'.

2. DATABASE SCHEMA REQUIREMENTS
Ensure data fits the standard multi-language SQLite tables:
- unit_translations:
    id: 'bg-{chapter}-{verse}-trans-hi'
    unit_id: 'bg-{chapter}-{verse}'
    language_code: 'hi'
    edition_code: 'prabhupada-yatharupa'
    translation_text: <Extracted Hindi translation>
- unit_purports:
    id: 'bg-{chapter}-{verse}-purp-hi'
    unit_id: 'bg-{chapter}-{verse}'
    language_code: 'hi'
    author_code: 'prabhupada'
    purport_content: <Semantic HTML formatted paragraphs>
- unit_synonyms:
    id: 'bg-{chapter}-{verse}-syn-hi-{index}'
    unit_id: 'bg-{chapter}-{verse}'
    sequence_index: <index>
    word_original: <Sanskrit word>
    word_transliterated: ''
    definition: <Hindi word meaning>
    target_language: 'hi'

3. INSTALLATION COMMANDS
Run in the root directory:
npm install axios cheerio better-sqlite3
npm install -D @types/axios @types/better-sqlite3 tsx

4. IMPLEMENTATION SCRIPT
Save the following code as 'scripts/scrape-blogspot-hindi.ts':

--------------------------------------------------------------------------------
import axios from 'axios';
import * as cheerio from 'cheerio';
import Database from 'better-sqlite3';
import path from 'node:path';

const DB_PATH = path.resolve('public/db/vedabase.sqlite3');
const db = new Database(DB_PATH);

// Prepared statements
const insertTranslation = db.prepare(`
  INSERT OR REPLACE INTO unit_translations 
  (id, unit_id, language_code, edition_code, translation_text) 
  VALUES (?, ?, 'hi', 'prabhupada-yatharupa', ?)
`);

const insertPurport = db.prepare(`
  INSERT OR REPLACE INTO unit_purports 
  (id, unit_id, language_code, author_code, purport_content) 
  VALUES (?, ?, 'hi', 'prabhupada', ?)
`);

const insertSynonym = db.prepare(`
  INSERT OR REPLACE INTO unit_synonyms 
  (id, unit_id, sequence_index, word_original, word_transliterated, definition, target_language) 
  VALUES (?, ?, ?, ?, '', ?, 'hi')
`);

interface ScrapedVerse {
  chapter: number;
  verse: number;
  synonyms: Array<{ word: string; def: string }>;
  translation: string;
  purportHtml: string;
}

export async function parsePostHtml(url: string, html: string): Promise<ScrapedVerse | null> {
  const $ = cheerio.load(html);
  const postBody = $('.post-body');
  if (!postBody.length) return null;

  const text = postBody.text().replace(/\u00a0/g, ' ').trim();

  // Parse chapter and verse from URL pattern or text
  const urlMatch = url.match(/(\d+)[-_](\d+)[-_]bg/i);
  const textMatch = text.match(/अध्याय\s*(\d+).*?श्लोक\s*(\d+)/i);

  const chapter = urlMatch ? parseInt(urlMatch[1], 10) : textMatch ? parseInt(textMatch[1], 10) : 0;
  const verse = urlMatch ? parseInt(urlMatch[2], 10) : textMatch ? parseInt(textMatch[2], 10) : 0;

  if (!chapter || !verse) return null;

  // Extract sections using Hindi headings
  const shabdaMatch = text.match(/शब्दार्थ\s*[:\-]([\s\S]*?)(?=अनुवाद|भावार्थ\s*[:\-]|$)/i);
  const anuvadMatch = text.match(/(?:अनुवाद|भावार्थ)\s*[:\-]([\s\S]*?)(?=तात्पर्य\s*[:\-]|$)/i);
  const tatparyaMatch = text.match(/तात्पर्य\s*[:\-]([\s\S]*)$/i);

  const synonymsPart = shabdaMatch ? shabdaMatch[1].trim() : '';
  const translation = anuvadMatch ? anuvadMatch[1].trim() : '';
  const purportRaw = tatparyaMatch ? tatparyaMatch[1].trim() : '';

  // Parse Synonyms
  const synonyms: Array<{ word: string; def: string }> = [];
  if (synonymsPart) {
    const tokens = synonymsPart.split(/[;।\n]/);
    for (const token of tokens) {
      const parts = token.split(/[-—–=:]/);
      if (parts.length >= 2) {
        const word = parts[0].trim();
        const def = parts.slice(1).join('-').trim();
        if (word && def) synonyms.push({ word, def });
      }
    }
  }

  // Format Purport HTML
  const purportHtml = purportRaw
    .split(/\n\s*\n/)
    .map(p => `<p>${p.trim()}</p>`)
    .filter(p => p !== '<p></p>')
    .join('\n');

  return { chapter, verse, synonyms, translation, purportHtml };
}

async function run() {
  const baseUrl = 'https://srimadbhagavadgitahindi.blogspot.com';
  let startIndex = 1;
  const maxResults = 50;
  let totalPosts = 1;

  console.log('Starting ingestion from Blogspot...');

  while (startIndex <= totalPosts) {
    const feedUrl = `${baseUrl}/feeds/posts/default?alt=json&start-index=${startIndex}&max-results=${maxResults}`;
    const res = await axios.get(feedUrl);
    const feed = res.data.feed;

    totalPosts = parseInt(feed.openSearch$totalResults.$t, 10);
    const entries = feed.entry || [];

    for (const entry of entries) {
      const linkObj = entry.link.find((l: any) => l.rel === 'alternate');
      if (!linkObj || !linkObj.href) continue;

      const postUrl = linkObj.href;
      try {
        const { data: html } = await axios.get(postUrl);
        const parsed = await parsePostHtml(postUrl, html);

        if (parsed) {
          const unitId = `bg-${parsed.chapter}-${parsed.verse}`;

          if (parsed.translation) {
            insertTranslation.run(`${unitId}-trans-hi`, unitId, parsed.translation);
          }
          if (parsed.purportHtml) {
            insertPurport.run(`${unitId}-purp-hi`, unitId, parsed.purportHtml);
          }
          parsed.synonyms.forEach((s, idx) => {
            insertSynonym.run(`${unitId}-syn-hi-${idx}`, unitId, idx, s.word, s.def);
          });

          console.log(`[OK] Saved ${unitId}`);
        }
      } catch (err: any) {
        console.error(`[ERR] Failed ${postUrl}: ${err.message}`);
      }
    }
    startIndex += maxResults;
  }
  console.log('Complete Ingestion finished successfully.');
}

run();
--------------------------------------------------------------------------------

5. RUN COMMAND
Execute the ingestion using tsx:
npx tsx scripts/scrape-blogspot-hindi.ts

6. VERIFICATION TEST
Verify that data has been inserted into the SQLite database:
node -e "
const db = require('better-sqlite3')('public/db/vedabase.sqlite3');
const trans = db.prepare('SELECT translation_text FROM unit_translations WHERE unit_id = ? AND language_code = ?').get('bg-1-1', 'hi');
console.log('Chapter 1 Verse 1 Hindi Translation:\n', trans?.translation_text);
"
================================================================================