import axios from 'axios';
import * as cheerio from 'cheerio';
import Database from 'better-sqlite3';
import path from 'node:path';
import https from 'node:https';
import fs from 'node:fs';

const DB_PATH = path.resolve('public/db/vedabase.sqlite3');
const db = new Database(DB_PATH);

// Ensure schema matches multi-language requirements
try {
  db.exec("ALTER TABLE unit_translations ADD COLUMN edition_code TEXT NOT NULL DEFAULT 'default'");
} catch {
  // column already exists
}

try {
  db.exec("ALTER TABLE unit_purports ADD COLUMN author_code TEXT NOT NULL DEFAULT 'default'");
} catch {
  // column already exists
}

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

const deleteOldSynonyms = db.prepare(`
  DELETE FROM unit_synonyms WHERE unit_id = ? AND target_language = 'hi'
`);

const findUnitRow = db.prepare(`
  SELECT id FROM units WHERE id = ? OR (chapter_id = ? AND verse_start <= ? AND verse_end >= ?)
`);

function resolveUnitId(chapter: number, verse: number): string {
  const directId = `bg-${chapter}-${verse}`;
  const chapterId = `bg-${chapter}`;
  const row = findUnitRow.get(directId, chapterId, verse, verse) as { id: string } | undefined;
  return row ? row.id : directId;
}

export interface ScrapedVerse {
  chapter: number;
  verse: number;
  synonyms: Array<{ word: string; def: string }>;
  translation: string;
  purportHtml: string;
}

export async function parsePostHtml(url: string, html: string): Promise<ScrapedVerse | null> {
  const $ = cheerio.load(html);
  const postBody = $('.post-body').length ? $('.post-body') : $.root();
  if (!postBody.length) return null;

  const text = postBody.text().replace(/\u00a0/g, ' ').replace(/\r\n/g, '\n').trim();

  // Parse chapter and verse from text or URL pattern
  // Check combined URL patterns first: e.g. bg-1-16-18 or /1-1-16-18
  const combinedUrlMatch = url.match(/bg[-_](\d+)[-_](\d+)/i) ||
                           url.match(/\/(\d+)[-_](?:\d+)[-_](\d+)/i);
  const textMatch = text.match(/अध्याय\s*(\d+).*?श्लोक\s*(?:\d+\s*[-_]\s*)?(\d+)/i) ||
                    text.match(/श्लोक\s*(\d+)\s*[\.\-]\s*(\d+)/i) ||
                    text.match(/अध्याय\s*(\d+).*?श्लोक\s*(\d+)/i);
  const urlMatch = combinedUrlMatch ||
                   url.match(/(?:bg[-_])?(\d+)[-_](\d+)[-_]bg/i) ||
                   url.match(/(\d+)[-_](\d+)[-_]bg/i) ||
                   url.match(/(\d+)[-_](\d+)\.html/i);

  const chapter = textMatch ? parseInt(textMatch[1], 10) : urlMatch ? parseInt(urlMatch[1], 10) : 0;
  const verse = textMatch ? parseInt(textMatch[2], 10) : urlMatch ? parseInt(urlMatch[2], 10) : 0;

  if (!chapter || !verse) return null;

  // Extract sections using Hindi headings (matching colon, hyphen, dash, or newline)
  const anuvadIndex = text.search(/(?:अनुवाद|भावार्थ)(?:\s*[:\-–—]|\s*\n|$)/i);
  const tatparyaIndex = text.search(/तात्पर्य(?:\s*[:\-–—]|\s*\n|$)/i);
  const shabdaIndex = text.search(/शब्दार्थ(?:\s*[:\-–—]|\s*\n|$)/i);

  let synonymsPart = '';
  let translation = '';
  let purportRaw = '';

  if (anuvadIndex !== -1) {
    if (tatparyaIndex !== -1 && tatparyaIndex > anuvadIndex) {
      translation = text.slice(anuvadIndex, tatparyaIndex).replace(/^(?:अनुवाद|भावार्थ)[\s:\-–—]*/i, '').trim();
      purportRaw = text.slice(tatparyaIndex).replace(/^तात्पर्य[\s:\-–—]*/i, '').trim();
    } else {
      translation = text.slice(anuvadIndex).replace(/^(?:अनुवाद|भावार्थ)[\s:\-–—]*/i, '').trim();
    }

    if (translation) {
      translation = translation
        .replace(/(\s*\n+\s*|\s+)(1\s+2\s+3\s+4\s+5|<<\s*©|©\s*सर्वाधिकार|Note\s*:[\s\S]*BBT)[\s\S]*$/i, '')
        .replace(/<<[\s\S]*$/i, '')
        .replace(/Note\s*:[\s\S]*$/i, '')
        .replace(/©[\s\S]*$/i, '')
        .replace(/For Spreading The Message[\s\S]*$/i, '')
        .replace(/1\s+2\s+3\s+4\s+5[\s\S]*$/, '')
        .trim();
    }
  } else if (tatparyaIndex !== -1) {
    purportRaw = text.slice(tatparyaIndex).replace(/^तात्पर्य[\s:\-–—]*/i, '').trim();
  }

  // Synonyms extraction: either under शब्दार्थ or directly between shloka ending and भावार्थ
  if (shabdaIndex !== -1 && (anuvadIndex === -1 || shabdaIndex < anuvadIndex)) {
    const end = anuvadIndex !== -1 ? anuvadIndex : (tatparyaIndex !== -1 ? tatparyaIndex : text.length);
    synonymsPart = text.slice(shabdaIndex, end).replace(/^शब्दार्थ[\s:\-–—]*/i, '').trim();
  } else if (anuvadIndex !== -1) {
    const beforeAnuvad = text.slice(0, anuvadIndex);
    const dandaIndex = Math.max(beforeAnuvad.lastIndexOf('||'), beforeAnuvad.lastIndexOf('॥'));
    if (dandaIndex !== -1) {
      synonymsPart = beforeAnuvad.slice(dandaIndex).replace(/^[\s\S]*?(?:\|\||॥)\s*[\d०-९]*\s*(?:\|\||॥)?/, '').trim();
    } else {
      const lines = beforeAnuvad.split('\n').map(l => l.trim()).filter(Boolean);
      const synLines = lines.filter(l => 
        (l.includes(';') || (l.match(/[-—–]/g) || []).length >= 2) && 
        !l.includes('श्लोक') && !l.includes('अध्याय')
      );
      if (synLines.length > 0) {
        synonymsPart = synLines.join(' ');
      }
    }
  }

  // Clean purport from footer notices and pagination
  if (purportRaw) {
    purportRaw = purportRaw
      .replace(/<<[\s\S]*$/i, '')
      .replace(/Note\s*:[\s\S]*$/i, '')
      .replace(/©[\s\S]*$/i, '')
      .replace(/For Spreading The Message[\s\S]*$/i, '')
      .trim();
  }

  // Parse Synonyms
  const synonyms: Array<{ word: string; def: string }> = [];
  if (synonymsPart) {
    const tokens = synonymsPart.split(/[;।\n]/);
    for (const token of tokens) {
      let parts = token.split(/\s+[-—–=]\s+/);
      if (parts.length < 2) {
        parts = token.split(/[-—–=:]/);
      }
      if (parts.length >= 2) {
        const word = parts[0].trim();
        const def = parts.slice(1).join(' - ').trim();
        if (word && def && word.length < 50 && def.length < 250) {
          synonyms.push({ word, def });
        }
      }
    }
  }

  // Format Purport HTML
  const purportHtml = purportRaw
    ? purportRaw
        .split(/\n\s*\n/)
        .map(p => p.trim())
        .filter(p => p.length > 0 && !/^[\d\s]+$/.test(p))
        .map(p => `<p>${p}</p>`)
        .join('\n')
    : '';

  return { chapter, verse, synonyms, translation, purportHtml };
}

async function run() {
  const baseUrl = 'https://srimadbhagavadgitahindi.blogspot.com';
  let startIndex = 1;
  const maxResults = 50;
  let totalPosts = 1;

  // Use HTTPS agent to bypass local SSL certificate issues on Windows
  const httpsAgent = new https.Agent({ rejectUnauthorized: false });
  const client = axios.create({ httpsAgent });

  console.log('Starting ingestion from Blogspot...');

  let savedCount = 0;
  const hindiDataMap = new Map<string, { translation: string; purport: string; synonyms: any[] }>();

  while (startIndex <= totalPosts) {
    const feedUrl = `${baseUrl}/feeds/posts/default?alt=json&start-index=${startIndex}&max-results=${maxResults}`;
    const res = await client.get(feedUrl);
    const feed = res.data.feed;

    totalPosts = parseInt(feed.openSearch$totalResults.$t, 10);
    const entries = feed.entry || [];

    for (const entry of entries) {
      const linkObj = entry.link.find((l: any) => l.rel === 'alternate');
      if (!linkObj || !linkObj.href) continue;

      const postUrl = linkObj.href;
      try {
        let html: string = entry.content?.$t || '';
        if (!html) {
          const { data } = await client.get(postUrl);
          html = data;
        }

        const parsed = await parsePostHtml(postUrl, html);

        if (parsed) {
          const unitId = resolveUnitId(parsed.chapter, parsed.verse);

          if (parsed.translation) {
            insertTranslation.run(`${unitId}-trans-hi`, unitId, parsed.translation);
          }
          if (parsed.purportHtml) {
            insertPurport.run(`${unitId}-purp-hi`, unitId, parsed.purportHtml);
          }
          if (parsed.synonyms.length > 0) {
            deleteOldSynonyms.run(unitId);
            parsed.synonyms.forEach((s, idx) => {
              insertSynonym.run(`${unitId}-syn-hi-${idx}`, unitId, idx, s.word, s.def);
            });
          }

          hindiDataMap.set(unitId, {
            translation: parsed.translation,
            purport: parsed.purportHtml,
            synonyms: parsed.synonyms
          });

          savedCount++;
          console.log(`[OK] Saved ${unitId}`);
        }
      } catch (err: any) {
        console.error(`[ERR] Failed ${postUrl}: ${err.message}`);
      }
    }
    startIndex += maxResults;
  }

  console.log(`Complete Ingestion finished successfully. Total saved verses: ${savedCount}`);

  // Also synchronize into src/data/verses.json so frontend readers can display Hindi
  const versesJsonPath = path.resolve('src/data/verses.json');
  if (fs.existsSync(versesJsonPath)) {
    try {
      const versesData = JSON.parse(fs.readFileSync(versesJsonPath, 'utf-8'));
      let syncedCount = 0;
      for (const v of versesData) {
        const uId = `bg-${v.chapterNum}-${v.unit}`;
        const hi = hindiDataMap.get(uId);
        if (hi) {
          v.translationHi = hi.translation;
          v.purportHi = hi.purport;
          v.synonymsHi = hi.synonyms;
          syncedCount++;
        }
      }
      fs.writeFileSync(versesJsonPath, JSON.stringify(versesData, null, 2), 'utf-8');
      console.log(`Synchronized Hindi translations into ${versesJsonPath} (${syncedCount} verses updated).`);
    } catch (e: any) {
      console.warn('Could not sync into verses.json:', e.message);
    }
  }
}

run();
