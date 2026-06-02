// src/memory/transpose.mjs
// Транспонування квадратної матриці розмірності N×N (float64).
//
// КРИТИЧНИЙ МОМЕНТ — модель пам'яті в Node.js:
//   Worker threads у Node.js НЕ мають спільної купи (heap). Кожен воркер —
//   окремий V8-ізолят зі своєю пам'яттю. Тому передача великої матриці
//   через postMessage (clone) знищила би сенс паралельності — копіювання
//   8 ГБ зайняло б більше, ніж саме транспонування.
//
//   Тому використовуємо SharedArrayBuffer + Float64Array поверх нього.
//   SAB виділяється в окремому memory pool (PartitionAlloc) і мапиться
//   одночасно у всі V8-ізоляти. Воркери бачать одні й ті самі байти.
//   Це майже точний еквівалент pthread + спільна heap у C/C++.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runWorkerPool, splitRange } from '../utils/workerPool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(__dirname, 'transpose-worker.mjs');

const BYTES_PER_F64 = 8;

/** Виділяє SAB і заповнює детермінованим патерном (index → значення). */
export function allocAndFillMatrix(n) {
  const sab = new SharedArrayBuffer(n * n * BYTES_PER_F64);
  const view = new Float64Array(sab);
  // Заповнюємо так, щоб A[i][j] = i*n + j (легко перевірити коректність).
  for (let i = 0; i < view.length; i++) view[i] = i;
  return sab;
}

export function allocEmptyMatrix(n) {
  return new SharedArrayBuffer(n * n * BYTES_PER_F64);
}

/** Послідовне транспонування. */
export function transposeSequential(srcSab, dstSab, n) {
  const src = new Float64Array(srcSab);
  const dst = new Float64Array(dstSab);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      dst[j * n + i] = src[i * n + j];
    }
  }
}

/** Паралельне транспонування: розбиваємо src по рядках між воркерами. */
export async function transposeParallel(srcSab, dstSab, n, nWorkers) {
  const chunks = splitRange(n, nWorkers);
  const tasks = chunks.map(({ start, end }) => ({
    srcSab,
    dstSab,
    n,
    rowStart: start,
    rowEnd: end,
  }));
  await runWorkerPool(WORKER, tasks);
}

/** Швидка перевірка коректності транспонування на кутових елементах. */
export function verifyTranspose(srcSab, dstSab, n) {
  const src = new Float64Array(srcSab);
  const dst = new Float64Array(dstSab);
  // Перевіряємо кутові + декілька випадкових позицій.
  const checks = [
    [0, 0], [0, n - 1], [n - 1, 0], [n - 1, n - 1],
    [n >> 1, n >> 1], [42 % n, 137 % n], [1234 % n, 5678 % n],
  ];
  for (const [i, j] of checks) {
    if (src[i * n + j] !== dst[j * n + i]) return false;
  }
  return true;
}
