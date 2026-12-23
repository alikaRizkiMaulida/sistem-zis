import { neon } from '@neondatabase/serverless';

/**
 * Memeriksa apakah DATABASE_URL valid dan sudah dikonfigurasi.
 * Variabel DATABASE_URL hanya boleh dibaca di sisi server (process.env).
 */
export function isNeonConfigured() {
  const url = process.env.DATABASE_URL;
  if (!url || typeof url !== 'string') return false;
  if (!url.startsWith('postgres://') && !url.startsWith('postgresql://')) return false;
  if (url.includes('USER:PASSWORD@ep-xxxx')) return false;
  return true;
}

let cachedSql = null;

/**
 * Mengembalikan instance Neon serverless SQL tagged-template client.
 * Gunakan selalu parameterized tagged template: sql`SELECT * FROM users WHERE id = ${id}`
 * untuk mencegah SQL Injection secara otomatis.
 */
export function getDb() {
  if (!isNeonConfigured()) {
    throw new Error('DATABASE_URL belum dikonfigurasi untuk Neon PostgreSQL.');
  }
  if (!cachedSql) {
    cachedSql = neon(process.env.DATABASE_URL);
  }
  return cachedSql;
}

export const sql = new Proxy(function () {}, {
  apply(_target, _thisArg, args) {
    const db = getDb();
    return db(...args);
  },
});
