// src/cpu/primes-worker.mjs
import { parentPort, workerData } from 'node:worker_threads';
import { countPrimesInRange } from './primes-core.mjs';

const { lo, hi } = workerData;
parentPort.postMessage(countPrimesInRange(lo, hi));
