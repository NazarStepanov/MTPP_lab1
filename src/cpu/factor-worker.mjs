// src/cpu/factor-worker.mjs
import { parentPort, workerData } from 'node:worker_threads';
import { factorize } from './factor-core.mjs';

const { numbers } = workerData;
const result = numbers.map((n) => factorize(n));
parentPort.postMessage(result);
