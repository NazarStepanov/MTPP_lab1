// src/cpu/factor.mjs
// Послідовна та паралельна факторизація списку чисел.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { factorize } from './factor-core.mjs';
import { runWorkerPool, splitArray } from '../utils/workerPool.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(__dirname, 'factor-worker.mjs');

export function factorSequential(numbers) {
  return numbers.map((n) => factorize(n));
}

export async function factorParallel(numbers, nWorkers) {
  const chunks = splitArray(numbers, nWorkers);
  const tasks = chunks.map((nums) => ({ numbers: nums }));
  const partial = await runWorkerPool(WORKER, tasks);
  return partial.flat();
}
