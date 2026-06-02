// src/memory/transpose-worker.mjs
// Воркер транспонування. Працює зі своєю смугою рядків [rowStart, rowEnd).
// Використовує спільні Float64Array поверх SharedArrayBuffer — без копіювання.

import { parentPort, workerData } from 'node:worker_threads';

const { srcSab, dstSab, n, rowStart, rowEnd } = workerData;
const src = new Float64Array(srcSab);
const dst = new Float64Array(dstSab);

for (let i = rowStart; i < rowEnd; i++) {
  for (let j = 0; j < n; j++) {
    dst[j * n + i] = src[i * n + j];
  }
}
parentPort.postMessage('done');
