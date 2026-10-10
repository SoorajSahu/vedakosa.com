
# ===============================================================================
VEDIC SCRIPTURE AND LITERATURE PLATFORM (vedabase-lite)
Technical Specification and Implementation Guide for Agent CLI

1. PROJECT SUMMARY & CORE PRINCIPLES

---

Build an ultra-lightweight, offline-capable digital reading platform for Vedic
scriptures and Indic literature, modeled after the content hierarchy of Vedabase.

Key Tenets:

* Zero-JS Reading by Default: Pre-render scripture verses, word-for-word
synonyms, translations, and purports as static semantic HTML via Astro.
* Multithreaded Processing: Run background operations (SQLite FTS5 full-text
search and script transliteration) inside Web Workers over the Origin Private
File System (OPFS) to ensure zero main-thread UI blocking and low CPU usage.
* Offline-First PWA: Cache typography, chapters, SQLite database partitions,
and audio tracks using Workbox and CacheStorage so the app functions fully offline.
* Multilingual & Audio Sync: Support Devanagari, Tamil, Telugu, and Roman (IAST)
scripts, accompanied by timestamp-synchronized shloka recitation.

---

2. TECHNICAL STACK

---

* Framework: Astro (v4+ or v5+) with Islands Architecture
* UI Components (Islands): Svelte
* Styling: Tailwind CSS
* Transliteration: @indic-transliteration/sanscript
* Local Storage / FTS: @sqlite.org/sqlite-wasm (with OPFS support)
* Service Worker / PWA: @vite-pwa/astro + workbox-window
* Media API: Native HTMLAudioElement + navigator.mediaSession

---

3. RELATIONAL SCHEMA (SQLite / OPFS)

---

Save as: src/db/schema.sql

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
book_type TEXT NOT NULL DEFAULT 'scripture',
default_script TEXT NOT NULL DEFAULT 'Deva'
);

CREATE TABLE IF NOT EXISTS divisions (
id TEXT PRIMARY KEY,
book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
division_number INTEGER NOT NULL,
slug TEXT NOT NULL,
title_default TEXT NOT NULL,
UNIQUE(book_id, division_number)
);

CREATE TABLE IF NOT EXISTS chapters (
id TEXT PRIMARY KEY,
book_id TEXT REFERENCES books(id) ON DELETE CASCADE,
division_id TEXT REFERENCES divisions(id) ON DELETE CASCADE,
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
meter TEXT,
UNIQUE(unit_id, script_code)
);

CREATE TABLE IF NOT EXISTS unit_synonyms (
id TEXT PRIMARY KEY,
unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
sequence_index INTEGER NOT NULL,
word_original TEXT NOT NULL,
word_transliterated TEXT NOT NULL,
definition TEXT NOT NULL,
target_language TEXT NOT NULL DEFAULT 'en',
UNIQUE(unit_id, sequence_index, target_language)
);

CREATE TABLE IF NOT EXISTS unit_translations (
id TEXT PRIMARY KEY,
unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
language_code TEXT NOT NULL DEFAULT 'en',
edition_code TEXT NOT NULL DEFAULT 'default',
translation_text TEXT NOT NULL,
UNIQUE(unit_id, language_code, edition_code)
);

CREATE TABLE IF NOT EXISTS unit_purports (
id TEXT PRIMARY KEY,
unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
language_code TEXT NOT NULL DEFAULT 'en',
author_code TEXT NOT NULL DEFAULT 'default',
purport_content TEXT NOT NULL,
UNIQUE(unit_id, language_code, author_code)
);

CREATE TABLE IF NOT EXISTS audio_tracks (
id TEXT PRIMARY KEY,
unit_id TEXT REFERENCES units(id) ON DELETE CASCADE,
track_type TEXT NOT NULL,
language_code TEXT NOT NULL DEFAULT 'sa',
media_url TEXT NOT NULL,
mime_type TEXT NOT NULL DEFAULT 'audio/webm',
duration_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audio_markers (
id TEXT PRIMARY KEY,
audio_track_id TEXT REFERENCES audio_tracks(id) ON DELETE CASCADE,
marker_index INTEGER NOT NULL,
start_time_ms INTEGER NOT NULL,
end_time_ms INTEGER NOT NULL,
target_ref TEXT,
UNIQUE(audio_track_id, marker_index)
);

CREATE VIRTUAL TABLE IF NOT EXISTS unit_fts USING fts5(
unit_id UNINDEXED,
verse_text,
synonyms_text,
translation_text,
purport_content,
tokenize = 'unicode61 remove_diacritics 2'
);

---

4. DIRECTORY LAYOUT

---

public/
fonts/               (Self-hosted Noto Serif Devanagari, Tamil, Charis SIL)
media/               (Audio files: .opus or .mp3)
db/                  (Pre-indexed vedabase.sqlite3 file)
favicon.svg
src/
components/
islands/           (Dynamic Svelte components)
AudioSyncPlayer.svelte
ScriptSwitcher.svelte
SearchModal.svelte
OfflineManager.svelte
layout/            (Static Astro structural components)
Header.astro
Footer.astro
Breadcrumb.astro
verse/             (Static text apparatus)
VerseBox.astro
SynonymsList.astro
TranslationBox.astro
PurportBody.astro
layouts/
ReaderLayout.astro
pages/
index.astro
library/
index.astro
[book]/
index.astro
[chapter]/
index.astro
[unit].astro
offline.astro
workers/
db-worker.ts       (SQLite Wasm + OPFS + Sanscript transliteration)
lib/
db-client.ts       (RPC bridge to the worker)
translit.ts
styles/
global.css
astro.config.mjs
package.json
tailwind.config.cjs
tsconfig.json

---

5. STEP-BY-STEP AGENT INSTRUCTIONS

---

STEP 5.1: INSTALLATION COMMANDS
Execute:
npm create astro@latest ./ -- --template minimal --typescript strict --install --no-git
npx astro add svelte tailwind
npm install @indic-transliteration/sanscript @sqlite.org/sqlite-wasm
npm install -D @vite-pwa/astro workbox-window @types/indic-transliteration__sanscript

STEP 5.2: CONFIGURATION (astro.config.mjs)
Create `astro.config.mjs` with:

import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import tailwind from '@astrojs/tailwind';
import AstroPWA from '@vite-pwa/astro';

export default defineConfig({
integrations: [
svelte(),
tailwind(),
AstroPWA({
registerType: 'autoUpdate',
injectRegister: 'script',
workbox: {
globPatterns: ['/*.{html,js,css,woff2,svg,png,webp,json}'],
runtimeCaching: [
{
urlPattern: ({ request }) => request.destination === 'font',
handler: 'CacheFirst',
options: {
cacheName: 'typography-cache',
expiration: { maxEntries: 20, maxAgeSeconds: 31536000 }
}
},
{
urlPattern: ({ url }) => url.pathname.startsWith('/library/'),
handler: 'NetworkFirst',
options: {
cacheName: 'scripture-pages-cache',
networkTimeoutSeconds: 3,
expiration: { maxEntries: 500, maxAgeSeconds: 5184000 }
}
},
{
urlPattern: ({ request }) => request.destination === 'audio',
handler: 'CacheFirst',
options: {
cacheName: 'audio-recitations-cache',
rangeRequests: true,
expiration: { maxEntries: 100, maxAgeSeconds: 7776000 }
}
}
]
},
manifest: {
name: 'Vedic Literature Reader',
short_name: 'VedaReader',
theme_color: '#f3d4a5',
background_color: '#ffffff',
display: 'standalone',
icons: [
{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
]
}
})
],
vite: {
worker: {
format: 'es'
},
optimizeDeps: {
exclude: ['@sqlite.org/sqlite-wasm']
}
}
});

STEP 5.3: WEB WORKER (src/workers/db-worker.ts)
Create background worker for SQLite Wasm & Sanscript:

import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import Sanscript from '@indic-transliteration/sanscript';

let db = null;

async function initDB() {
try {
const sqlite3 = await sqlite3InitModule();
if ('opfs' in sqlite3) {
db = new sqlite3.oo1.OpfsDatabase('/vedabase.sqlite3', 'c');
} else {
db = new sqlite3.oo1.DB('/vedabase.sqlite3', 'ct');
}
self.postMessage({ type: 'READY' });
} catch (err) {
self.postMessage({ type: 'ERROR', error: err.message });
}
}

initDB();

self.onmessage = async (e) => {
const { id, action, payload } = e.data;
try {
if (action === 'SEARCH') {
const { query, limit = 20 } = payload;
const sql = `SELECT unit_id, snippet(unit_fts, 2, '<b>', '</b>', '...', 12) as snippet, bm25(unit_fts) as rank FROM unit_fts WHERE unit_fts MATCH ? ORDER BY rank LIMIT ?;`;
const results = [];
db.exec({
sql,
bind: [query, limit],
rowMode: 'object',
callback: (row) => results.push(row)
});
self.postMessage({ id, success: true, results });
} else if (action === 'TRANSLITERATE') {
const { text, from, to } = payload;
const converted = Sanscript.t(text, from, to);
self.postMessage({ id, success: true, result: converted });
}
} catch (err) {
self.postMessage({ id, success: false, error: err.message });
}
};

STEP 5.4: AUDIO SYNC ISLAND (src/components/islands/AudioSyncPlayer.svelte)
Create Svelte audio player with time-sync dispatching:

<button
on:click={toggle}
class="w-7 h-7 flex items-center justify-center rounded-full bg-amber-600 text-white hover:bg-amber-700 transition"
aria-label={isPlaying ? 'Pause' : 'Play'}

```
{#if isPlaying}
  <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
{:else}
  <svg class="w-3.5 h-3.5 fill-current ml-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
{/if}

```

STEP 5.5: SCRIPT SWITCHER ISLAND (src/components/islands/ScriptSwitcher.svelte)
Create Svelte script converter:

<select
bind:value={currentScript}
on:change={() => switchScript(currentScript)}
class="bg-stone-50 border border-stone-200 text-stone-700 rounded-md px-2 py-1 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-amber-500"

{#each supportedScripts as s}
{s.name}
{/each}


STEP 5.6: READER PAGE (src/pages/library/[book]/[chapter]/[unit].astro)
Assemble the complete reader apparatus:

---

import ReaderLayout from '../../../../layouts/ReaderLayout.astro';
import AudioSyncPlayer from '../../../../components/islands/AudioSyncPlayer.svelte';
import ScriptSwitcher from '../../../../components/islands/ScriptSwitcher.svelte';

export async function getStaticPaths() {
return [
{
params: { book: 'bg', chapter: '2', unit: '13' },
props: {
label: 'TEXT 13',
bookTitle: 'Bhagavad-gītā As It Is',
chapterTitle: 'Contents of the Gītā Summarized',
devanagari: "देहिनोऽस्मिन्यथा देहे कौमारं यौवनं जरा ।\nतथा देहान्तरप्राप्तिर्धीरस्तत्र न मुह्यति ॥ १३ ॥",
iast: "dehino 'smin yathā dehe kaumāraṁ yauvanaṁ jarā\ntathā dehāntara-prāptir dhīras tatra na muhyati",
synonyms: [
{ word: "dehinaḥ", def: "of the embodied" },
{ word: "asmin", def: "in this" },
{ word: "yathā", def: "as" },
{ word: "dehe", def: "in the body" },
{ word: "kaumāram", def: "boyhood" },
{ word: "yauvanam", def: "youth" },
{ word: "jarā", def: "old age" },
{ word: "tathā", def: "similarly" },
{ word: "deha-antara", def: "of transference of the body" },
{ word: "prāptiḥ", def: "achievement" },
{ word: "dhīraḥ", def: "the sober" },
{ word: "tatra", def: "thereupon" },
{ word: "na", def: "never" },
{ word: "muhyati", def: "is deluded" }
],
translation: "As the embodied soul continuously passes, in this body, from boyhood to youth to old age, the soul similarly passes into another body at death. A sober person is not bewildered by such a change.",
purport: "Every living entity is an individual soul, and each is changing his body every moment...",
audioUrl: "/media/bg-02-13.opus",
markers: [
{ index: 0, startMs: 500, endMs: 3400, targetRef: "pada-a" },
{ index: 1, startMs: 3500, endMs: 6500, targetRef: "pada-b" },
{ index: 2, startMs: 6700, endMs: 9800, targetRef: "pada-c" },
{ index: 3, startMs: 10000, endMs: 13500, targetRef: "pada-d" }
],
prevUnit: { label: 'TEXT 12', path: '/library/bg/2/12' },
nextUnit: { label: 'TEXT 14', path: '/library/bg/2/14' }
}
}
];
}

## const { label, bookTitle, chapterTitle, devanagari, iast, synonyms, translation, purport, audioUrl, markers, prevUnit, nextUnit } = Astro.props;

<ReaderLayout title={`${bookTitle} ${label}`}>

```
<header class="flex justify-between items-center border-b border-stone-200 pb-4 mb-8">
  <h1 class="text-2xl font-bold tracking-tight text-amber-950">{label}</h1>
  <div class="flex items-center gap-3">
    <AudioSyncPlayer client:visible audioUrl={audioUrl} title={label} markers={markers} />
    <ScriptSwitcher client:idle defaultScript="Deva" text={devanagari} iastText={iast} />
  </div>
</header>

<section class="space-y-4 text-center my-8">
  <div id="verse-devanagari" class="text-xl sm:text-2xl font-medium text-stone-900 whitespace-pre-line leading-loose">
    {devanagari}
  </div>
  <div id="verse-iast" class="text-md sm:text-lg italic text-stone-700 whitespace-pre-line leading-relaxed">
    {iast}
  </div>
</section>

<section class="my-8">
  <h2 class="text-xs uppercase font-sans tracking-widest text-amber-900 font-bold mb-3">Synonyms</h2>
  <div class="text-base text-stone-800 leading-relaxed font-sans">
    {synonyms.map((s, idx) => (
      <span class="synonym-item transition-colors duration-150" data-word-idx={idx}>
        <strong class="font-medium text-stone-900">{s.word}</strong> — {s.def}{idx < synonyms.length - 1 ? '; ' : '.'}
      </span>
    ))}
  </div>
</section>

<section class="my-8 bg-amber-50/40 border-l-4 border-amber-600 p-5 rounded-r">
  <h2 class="text-xs uppercase font-sans tracking-widest text-amber-900 font-bold mb-2">Translation</h2>
  <p class="text-lg text-stone-900 italic leading-snug">{translation}</p>
</section>

<section class="my-8">
  <h2 class="text-xs uppercase font-sans tracking-widest text-amber-900 font-bold mb-4">Purport</h2>
  <div class="prose prose-stone max-w-none text-base sm:text-lg leading-relaxed space-y-4" set:html={purport} />
</section>

<footer class="flex justify-between items-center border-t border-stone-200 pt-6 mt-12 font-sans text-sm">
  {prevUnit ? <a href={prevUnit.path} class="text-amber-700 hover:underline">&larr; {prevUnit.label}</a> : <div />}
  {nextUnit ? <a href={nextUnit.path} class="text-amber-700 hover:underline">{nextUnit.label} &rarr;</a> : <div />}
</footer>

```

---

6. ACCEPTANCE VERIFICATION

---

1. Initial page bundle sends < 20 KB JavaScript, ensuring zero CPU idle overhead.
2. Offline mode operates across cached books, search queries, and script conversions.
3. Indic script conversion executes dynamically via Sanscript in under 16 ms.
4. Audio player controls update the browser's MediaSession API and emit
synchronization cues matching verse timestamps.
================================================================================