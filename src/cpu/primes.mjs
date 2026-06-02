// src/cpu/primes.mjs
// Підрахунок простих чисел у заданому діапазоні.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countPrimesInRange } from './primes-core.mjs';
import { runWorkerPool, splitRange } from '../utils/workerPool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(__dirname, 'primes-worker.mjs');

export function primesSequential(lo, hi) {
  return countPrimesInRange(lo, hi);
}

export async function primesParallel(lo, hi, nWorkers) {
  const total = hi - lo + 1;
  // КРИТИЧНИЙ МОМЕНТ: рівномірне розбиття діапазону НЕ дає рівномірного
  // навантаження, бо щільність простих чисел падає логарифмічно (теорема
  // про розподіл простих). Для CPU-bound лабораторії така нерівномірність
  // навпаки корисна — ілюструє проблему load imbalance.
  const chunks = splitRange(total, nWorkers).map(({ start, end }) => ({
    lo: lo + start,
    hi: lo + end - 1,
  }));
  const partial = await runWorkerPool(WORKER, chunks);
  return partial.reduce((s, c) => s + c, 0);
}
