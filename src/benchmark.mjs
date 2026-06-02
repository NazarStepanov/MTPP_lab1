// src/benchmark.mjs
// Головний оркестратор: запускає всі задачі (sequential + parallel
// з різною кількістю воркерів), збирає результати, зберігає у JSON.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { availableParallelism, cpus } from 'node:os';

import { measure, stats, fmt } from './utils/timing.mjs';
import { piSequential, piParallel } from './cpu/pi.mjs';
import { factorSequential, factorParallel } from './cpu/factor.mjs';
import { makeHardNumbers } from './cpu/factor-core.mjs';
import { primesSequential, primesParallel } from './cpu/primes.mjs';
import {
  allocAndFillMatrix, allocEmptyMatrix,
  transposeSequential, transposeParallel, verifyTranspose,
} from './memory/transpose.mjs';
import { genFileTree } from './io/gen-files.mjs';
import {
  wordCountSync, wordCountAsyncSerial, wordCountAsyncAll, wordCountWorkers,
} from './io/wordcount.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = path.resolve(__dirname, '..', 'results');
fs.mkdirSync(RESULTS_DIR, { recursive: true });

// ---------------------------------------------------------------
// Параметри (можна переоприділити через CLI: PI_ITER=2e7 ...).
// ---------------------------------------------------------------

const PARAMS = {
  pi: {
    iterations: Number(process.env.PI_ITER ?? 2e7),
  },
  factor: {
    count: Number(process.env.FACT_COUNT ?? 16),
  },
  primes: {
    lo: Number(process.env.PRIMES_LO ?? 1),
    hi: Number(process.env.PRIMES_HI ?? 1_500_000),
  },
  transpose: {
    n: Number(process.env.MATRIX_N ?? 4000),   // 4000² × 8 = 128 МБ × 2 = 256 МБ
  },
  io: {
    nFiles: Number(process.env.IO_FILES ?? 1000),
    fileSize: Number(process.env.IO_FSIZE ?? 4096),
  },
  workerCounts: (process.env.WORKERS ?? '1,2,4,8').split(',').map(Number),
  ioWorkerCounts: (process.env.IO_WORKERS ?? '1,2,4,8,16,32').split(',').map(Number),
  repeats: Number(process.env.REPEATS ?? 3),
};

// ---------------------------------------------------------------
// Інформація про середовище
// ---------------------------------------------------------------

function envInfo() {
  return {
    timestamp: new Date().toISOString(),
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    osRelease: os.release(),
    osType: os.type(),
    cpuModel: cpus()[0]?.model ?? 'unknown',
    cpuCount: cpus().length,
    availableParallelism: availableParallelism(),
    totalMemMB: Math.round(os.totalmem() / 1024 / 1024),
    freeMemMB: Math.round(os.freemem() / 1024 / 1024),
  };
}

// ---------------------------------------------------------------
// Один бенчмарк = один сценарій × N повторів
// ---------------------------------------------------------------

async function bench(label, fn, repeats = PARAMS.repeats) {
  process.stdout.write(`  ${label}... `);
  const samples = await measure(fn, { repeats, warmup: false });
  const s = stats(samples);
  console.log(`min=${fmt(s.min)}, median=${fmt(s.median)}`);
  return { label, samples, ...s };
}

// ---------------------------------------------------------------
// Сценарії
// ---------------------------------------------------------------

async function benchPi() {
  console.log('\n── CPU-bound: Монте-Карло π');
  const iters = PARAMS.pi.iterations;
  console.log(`  iterations = ${iters.toExponential()}`);

  const results = [];
  results.push({
    nWorkers: 0,
    kind: 'sequential',
    ...(await bench('sequential', () => piSequential(iters))),
  });
  for (const w of PARAMS.workerCounts) {
    results.push({
      nWorkers: w,
      kind: 'parallel',
      ...(await bench(`parallel × ${w}`, () => piParallel(iters, w))),
    });
  }
  return { task: 'pi', params: PARAMS.pi, results };
}

async function benchFactor() {
  console.log('\n── CPU-bound: Факторизація');
  const numbers = makeHardNumbers(PARAMS.factor.count);
  console.log(`  count = ${numbers.length}, sample = ${numbers[0]}`);

  const results = [];
  results.push({
    nWorkers: 0,
    kind: 'sequential',
    ...(await bench('sequential', () => factorSequential(numbers))),
  });
  for (const w of PARAMS.workerCounts) {
    results.push({
      nWorkers: w,
      kind: 'parallel',
      ...(await bench(`parallel × ${w}`, () => factorParallel(numbers, w))),
    });
  }
  return { task: 'factor', params: { ...PARAMS.factor, sample: numbers[0] }, results };
}

async function benchPrimes() {
  console.log('\n── CPU-bound: Прості числа в діапазоні');
  const { lo, hi } = PARAMS.primes;
  console.log(`  range = [${lo}, ${hi}]`);

  const results = [];
  results.push({
    nWorkers: 0,
    kind: 'sequential',
    ...(await bench('sequential', () => primesSequential(lo, hi))),
  });
  for (const w of PARAMS.workerCounts) {
    results.push({
      nWorkers: w,
      kind: 'parallel',
      ...(await bench(`parallel × ${w}`, () => primesParallel(lo, hi, w))),
    });
  }
  return { task: 'primes', params: PARAMS.primes, results };
}

async function benchTranspose() {
  console.log('\n── Memory-bound: Транспонування матриці');
  const { n } = PARAMS.transpose;
  const mb = (n * n * 8) / 1024 / 1024;
  console.log(`  N = ${n} (матриця ~${mb.toFixed(0)} МБ × 2 буфери)`);

  const srcSab = allocAndFillMatrix(n);
  const dstSab = allocEmptyMatrix(n);

  const results = [];
  results.push({
    nWorkers: 0,
    kind: 'sequential',
    ...(await bench('sequential', () => transposeSequential(srcSab, dstSab, n))),
  });

  // Перевіряємо коректність після першого прогону.
  if (!verifyTranspose(srcSab, dstSab, n)) {
    throw new Error('Transpose verification failed!');
  }

  for (const w of PARAMS.workerCounts) {
    results.push({
      nWorkers: w,
      kind: 'parallel',
      ...(await bench(`parallel × ${w}`, () => transposeParallel(srcSab, dstSab, n, w))),
    });
  }
  return { task: 'transpose', params: { ...PARAMS.transpose, sizeMB: mb }, results };
}

async function benchIO() {
  console.log('\n── I/O-bound: Підрахунок слів у дереві файлів');
  const root = path.resolve(__dirname, '..', 'test-files');
  console.log(`  Генерація ${PARAMS.io.nFiles} файлів (~${PARAMS.io.fileSize} Б кожен)...`);
  const tg0 = Date.now();
  await genFileTree({
    root,
    nFiles: PARAMS.io.nFiles,
    fileSize: PARAMS.io.fileSize,
    nDirs: 20,
  });
  console.log(`  Згенеровано за ${Date.now() - tg0} мс`);

  const results = [];
  results.push({
    nWorkers: 0,
    kind: 'sync',
    ...(await bench('sync (blocking)', () => wordCountSync(root))),
  });
  results.push({
    nWorkers: 0,
    kind: 'async-serial',
    ...(await bench('async serial', async () => await wordCountAsyncSerial(root))),
  });
  results.push({
    nWorkers: 0,
    kind: 'async-all',
    ...(await bench('async Promise.all', async () => await wordCountAsyncAll(root))),
  });
  for (const w of PARAMS.ioWorkerCounts) {
    results.push({
      nWorkers: w,
      kind: 'workers',
      ...(await bench(`workers × ${w}`, async () => await wordCountWorkers(root, w))),
    });
  }

  // Прибираємо за собою (test-files не лізе в архів).
  await fs.promises.rm(root, { recursive: true, force: true });

  return { task: 'wordcount', params: PARAMS.io, results };
}

// ---------------------------------------------------------------
// main
// ---------------------------------------------------------------

const env = envInfo();
console.log('Середовище:');
console.log(`  Node:    ${env.nodeVersion}`);
console.log(`  OS:      ${env.osType} ${env.osRelease} (${env.arch})`);
console.log(`  CPU:     ${env.cpuModel}`);
console.log(`  Cores:   ${env.cpuCount} (availableParallelism: ${env.availableParallelism})`);
console.log(`  RAM:     ${env.totalMemMB} МБ (вільно ${env.freeMemMB} МБ)`);
console.log(`Параметри бенчмарка:`);
console.log(`  workers = ${PARAMS.workerCounts.join(', ')}`);
console.log(`  io workers = ${PARAMS.ioWorkerCounts.join(', ')}`);
console.log(`  repeats = ${PARAMS.repeats}`);

const tasks = [];
tasks.push(await benchPi());
tasks.push(await benchFactor());
tasks.push(await benchPrimes());
tasks.push(await benchTranspose());
tasks.push(await benchIO());

const outFile = path.join(RESULTS_DIR, 'benchmark_results.json');
fs.writeFileSync(outFile, JSON.stringify({ env, params: PARAMS, tasks }, null, 2));
console.log(`\nРезультати збережено: ${outFile}`);
