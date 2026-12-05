// Chạy test RLS Đề 03 trên PGlite (Postgres chạy trong Node, không cần Docker).
// Cài một lần trong repo: npm i -D @electric-sql/pglite
// Chạy:                   node supabase/tests/run-pglite.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

const db = new PGlite();
await db.exec(read('tests/00_supabase_shim.sql'));
await db.exec(read('migrations/20261130104207_lifequest_initial_schema.sql'));
await db.exec(read('migrations/20261203000000_de03_party.sql'));
await db.exec(read('migrations/20261204000000_de03_party_plus.sql'));
console.log('OK   migration');

// Chạy theo từng mục "-- ===== N. ... =====" để biết mục nào hỏng
const chunks = read('tests/de03_party_rls_test.sql').split(/^(?=-- ===== )/m);
for (const chunk of chunks) {
  const title = (chunk.match(/^-- ===== (.*?) =====/) || [, 'chuẩn bị'])[1];
  try {
    await db.exec(chunk);
    console.log('OK  ', title);
  } catch (e) {
    console.log('FAIL', title, '\n     ', e.message);
    process.exit(1);
  }
}
console.log('ALL TESTS PASSED');