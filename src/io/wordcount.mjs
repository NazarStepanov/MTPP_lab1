// src/io/wordcount.mjs
// Підрахунок слів у всіх текстових файлах піддерева директорії.
// Реалізовано три стратегії:
//
//   1. Sync       — readdirSync + readFileSync, повністю блокуючий потік
//   2. AsyncSerial — async/await послідовно (по одному await за раз)
//   3. AsyncAll   — fs.promises.readFile через Promise.all (libuv thread pool)
//   4. Workers    — worker_threads з розбиттям списку файлів
//
// Цікавий теоретичний момент: AsyncAll використовує внутрішній пул
// libuv (UV_THREADPOOL_SIZE, default 4), і вже він дає паралельність
// для I/O — без жодних worker_threads. Тобто Node.js робить
// I/O-паралельним «безкоштовно». worker_threads тут переважно додають
// overhead, а виграш дають лише коли парсинг тексту достатньо важкий.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runWorkerPool, splitArray } from '../utils/workerPool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(__dirname, 'wordcount-worker.mjs');

// ---------- Збирання списку файлів ----------

export function listFilesSync(root) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) stack.push(full);
      else if (ent.isFile() && full.endsWith('.txt')) out.push(full);
    }
  }
  return out;
}

// ---------- Підрахунок слів у одному тексті ----------

function countWords(text) {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const isSpace = c <= 32; // space, tab, newline, etc.
    if (!isSpace && !inWord) { count++; inWord = true; }
    else if (isSpace) inWord = false;
  }
  return count;
}

// ---------- Стратегії ----------

/** 1. Повністю синхронна: readdirSync + readFileSync. */
export function wordCountSync(root) {
  const files = listFilesSync(root);
  let total = 0;
  for (const f of files) {
    total += countWords(fs.readFileSync(f, 'utf-8'));
  }
  return { total, fileCount: files.length };
}

/** 2. Async з послідовним await — НЕ використовує libuv-паралелізм. */
export async function wordCountAsyncSerial(root) {
  const files = listFilesSync(root);
  let total = 0;
  for (const f of files) {
    total += countWords(await fsp.readFile(f, 'utf-8'));
  }
  return { total, fileCount: files.length };
}

/** 3. Async з Promise.all — libuv-thread-pool читає файли паралельно. */
export async function wordCountAsyncAll(root) {
  const files = listFilesSync(root);
  const counts = await Promise.all(
    files.map(async (f) => countWords(await fsp.readFile(f, 'utf-8')))
  );
  return { total: counts.reduce((a, b) => a + b, 0), fileCount: files.length };
}

/** 4. Worker pool — розділяємо список файлів між N воркерами. */
export async function wordCountWorkers(root, nWorkers) {
  const files = listFilesSync(root);
  const chunks = splitArray(files, nWorkers);
  const tasks = chunks.map((files) => ({ files }));
  const partial = await runWorkerPool(WORKER, tasks);
  const total = partial.reduce((s, x) => s + x, 0);
  return { total, fileCount: files.length };
}
