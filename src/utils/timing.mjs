// src/utils/timing.mjs
// Точне вимірювання часу виконання (process.hrtime.bigint, нс),
// з повторами та обчисленням min / median / mean.

import { hrtime } from 'node:process';

/**
 * Виконує функцію fn() repeats разів, повертає масив тривалостей у мс.
 * Перший прогін — warmup (відкидається).
 */
export async function measure(fn, { repeats = 3, warmup = true } = {}) {
  if (warmup) {
    await fn();
  }
  const samples = [];
  for (let i = 0; i < repeats; i++) {
    const t0 = hrtime.bigint();
    await fn();
    const t1 = hrtime.bigint();
    samples.push(Number(t1 - t0) / 1e6); // ms
  }
  return samples;
}

export function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  return {
    min: sorted[0],
    max: sorted[n - 1],
    mean,
    median,
    samples: sorted,
  };
}

export function fmt(ms) {
  if (ms < 1) return `${(ms * 1000).toFixed(2)} мкс`;
  if (ms < 1000) return `${ms.toFixed(2)} мс`;
  return `${(ms / 1000).toFixed(3)} с`;
}
