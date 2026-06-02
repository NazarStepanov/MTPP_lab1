// src/utils/workerPool.mjs
// Простий пул воркерів на базі worker_threads.
// Створює N воркерів, кожному передає свій chunk даних, чекає всіх,
// агрегує результати. Воркери — короткоживучі (spawn + join), що для
// лабораторної демонструє overhead створення потоків. Для production
// варто було б використовувати довгоживучий пул із чергою задач.

import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Запускає N паралельних воркерів зі скриптом workerScript.
 * @param {string} workerScript — абсолютний шлях до .mjs файлу воркера
 * @param {Array}  workItems    — масив завдань (по одному на воркера)
 * @returns {Promise<Array>}    — масив результатів у тому ж порядку
 */
export function runWorkerPool(workerScript, workItems) {
  return Promise.all(
    workItems.map(
      (workerData, idx) =>
        new Promise((resolve, reject) => {
          const w = new Worker(workerScript, { workerData });
          w.once('message', (msg) => resolve(msg));
          w.once('error', reject);
          w.once('exit', (code) => {
            if (code !== 0) reject(new Error(`worker ${idx} exited with code ${code}`));
          });
        })
    )
  );
}

/**
 * Ділить діапазон [0, total) на nWorkers майже рівних шматків.
 * Повертає масив об'єктів { start, end }.
 */
export function splitRange(total, nWorkers) {
  const chunks = [];
  const base = Math.floor(total / nWorkers);
  const rem = total % nWorkers;
  let start = 0;
  for (let i = 0; i < nWorkers; i++) {
    const size = base + (i < rem ? 1 : 0);
    chunks.push({ start, end: start + size });
    start += size;
  }
  return chunks;
}

/**
 * Ділить масив на nWorkers майже рівних підмасивів.
 */
export function splitArray(arr, nWorkers) {
  return splitRange(arr.length, nWorkers).map(({ start, end }) => arr.slice(start, end));
}
