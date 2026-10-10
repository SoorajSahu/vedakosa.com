import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import Sanscript from '@indic-transliteration/sanscript';

let db: any = null;

async function initDB() {
  try {
    const sqlite3 = await sqlite3InitModule();

    try {
      if ('opfs' in sqlite3 && typeof navigator !== 'undefined' && navigator.storage && navigator.storage.getDirectory) {
        const root = await navigator.storage.getDirectory();
        let exists = false;
        try {
          await root.getFileHandle('vedabase.sqlite3');
          exists = true;
        } catch {
          exists = false;
        }

        if (!exists) {
          try {
            const resp = await fetch('/db/vedabase.sqlite3');
            if (resp.ok) {
              const buffer = await resp.arrayBuffer();
              const fileHandle = await root.getFileHandle('vedabase.sqlite3', { create: true });
              const writable = await fileHandle.createWritable();
              await writable.write(buffer);
              await writable.close();
            }
          } catch (fetchErr) {
            console.warn('Could not fetch prebuilt db to OPFS:', fetchErr);
          }
        }
        db = new (sqlite3 as any).oo1.OpfsDatabase('/vedabase.sqlite3', 'c');
      } else {
        db = new (sqlite3 as any).oo1.DB('/vedabase.sqlite3', 'ct');
      }
    } catch (opfsErr) {
      console.warn('OPFS initialization fallback:', opfsErr);
      db = new (sqlite3 as any).oo1.DB('/vedabase.sqlite3', 'ct');
    }

    try {
      db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS unit_fts USING fts5(
          unit_id UNINDEXED,
          verse_text,
          synonyms_text,
          translation_text,
          purport_content,
          tokenize = 'unicode61 remove_diacritics 2'
        );
      `);

      let count = 0;
      db.exec({
        sql: 'SELECT count(*) as c FROM unit_fts;',
        callback: (row: any) => {
          count = Number(row[0] || (row && row.c) || 0);
        }
      });

      if (count === 0) {
        db.exec(`
          INSERT INTO unit_fts(unit_id, verse_text, synonyms_text, translation_text, purport_content) VALUES
          (
            'bg-2-12',
            'na tv evāham jātu nāsam na tvam neme janādhipāḥ na caiva na bhaviṣyāmaḥ sarve vayam ataḥ param',
            'na tu eva aham jātu na āsam tvam ime jana-adhipāḥ ca bhaviṣyāmaḥ sarve vayam ataḥ param',
            'Never was there a time when I did not exist, nor you, nor all these kings; nor in the future shall any of us cease to be.',
            'Supreme Personality of Godhead is the maintainer of innumerable living entities eternal soul plurality'
          ),
          (
            'bg-2-13',
            'dehino smin yatha dehe kaumaram yauvanam jara tatha dehantara-praptir dhiras tatra na muhyati देहिनोऽस्मिन्यथा देहे कौमारं यौवनं जरा । तथा देहान्तरप्राप्तिर्धीरस्तत्र न मुह्यति ॥ १३ ॥',
            'dehinaḥ asmin yathā dehe kaumāram yauvanam jarā tathā deha-antara prāptiḥ dhīraḥ tatra na muhyati',
            'As the embodied soul continuously passes, in this body, from boyhood to youth to old age, the soul similarly passes into another body at death. A sober person is not bewildered by such a change.',
            'Every living entity is an individual soul, and each is changing his body every moment, manifesting sometimes as a child, sometimes as a youth, and sometimes as an old man. Yet the same spirit soul is there and does not undergo any change.'
          ),
          (
            'bg-2-14',
            'matra-sparsas tu kaunteya sitosna-sukha-duhkha-dah agamapayino nityas tams titiksasva bharata मात्रास्पर्शास्तु कौन्तेय शीतोष्णसुखदुःखदाः',
            'mātrā-sparśāḥ tu kaunteya śīta uṣṇa sukha duḥkha-dāḥ āgama apāyinaḥ anityāḥ tān titikṣasva bhārata',
            'O son of Kuntī, the nonpermanent appearance of happiness and distress, and their disappearance in due course, are like the appearance and disappearance of winter and summer seasons. They arise from sense perception, O scion of Bharata, and one must learn to tolerate them without being disturbed.',
            'In the proper discharge of duty, one has to learn to tolerate nonpermanent appearances and disappearances of happiness and distress. Tolerating dualities of life.'
          );
        `);
      }
    } catch (e) {
      console.warn('FTS5 initialization warning:', e);
    }

    self.postMessage({ type: 'READY' });
  } catch (err: any) {
    self.postMessage({ type: 'ERROR', error: err?.message || String(err) });
  }
}

initDB();

self.onmessage = async (e: MessageEvent) => {
  const { id, action, payload } = e.data;
  try {
    if (action === 'SEARCH') {
      const { query, limit = 20 } = payload;
      const sql = `SELECT unit_id, snippet(unit_fts, 2, '<b>', '</b>', '...', 12) as snippet, bm25(unit_fts) as rank FROM unit_fts WHERE unit_fts MATCH ? ORDER BY rank LIMIT ?;`;
      const results: any[] = [];
      if (db) {
        db.exec({
          sql,
          bind: [query, limit],
          rowMode: 'object',
          callback: (row: any) => results.push(row)
        });
      }
      self.postMessage({ id, success: true, results });
    } else if (action === 'TRANSLITERATE') {
      const { text, from, to } = payload;
      const converted = Sanscript.t(text, from, to);
      self.postMessage({ id, success: true, result: converted });
    }
  } catch (err: any) {
    self.postMessage({ id, success: false, error: err?.message || String(err) });
  }
};
