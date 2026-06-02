// src/cpu/pi.mjs
// Послідовна та паралельна реалізація обчислення π методом Монте-Карло.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { piHits } from './pi-core.mjs';
import { runWorkerPool, splitRange } from '../utils/workerPool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(__dirname, 'pi-worker.mjs');

/** Послідовна версія: один потік, увесь діапазон ітерацій. */
export function piSequential(iterations) {
  const inside = piHits(iterations, 1);
  return 4 * inside / iterations;
}

/** Паралельна версія: N воркерів, кожен — свій підпростір. */
export async function piParallel(iterations, nWorkers) {
  const chunks = splitRange(iterations, nWorkers);
  const tasks = chunks.map((c, i) => ({
    iterations: c.end - c.start,
    seed: i + 1,
  }));
  const partial = await runWorkerPool(WORKER, tasks);
  const totalInside = partial.reduce((s, h) => s + h, 0);
  return 4 * totalInside / iterations;
}
