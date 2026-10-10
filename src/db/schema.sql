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
