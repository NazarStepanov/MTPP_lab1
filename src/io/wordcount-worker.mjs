// src/io/wordcount-worker.mjs
import { parentPort, workerData } from 'node:worker_threads';
import fsp from 'node:fs/promises';

function countWords(text) {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const isSpace = c <= 32;
    if (!isSpace && !inWord) { count++; inWord = true; }
    else if (isSpace) inWord = false;
  }
  return count;
}

const { files } = workerData;
// Усередині воркера теж використовуємо Promise.all — щоб libuv-pool
// цього воркера задіяв паралельне читання своїх файлів.
const counts = await Promise.all(
  files.map(async (f) => countWords(await fsp.readFile(f, 'utf-8')))
);
parentPort.postMessage(counts.reduce((a, b) => a + b, 0));
