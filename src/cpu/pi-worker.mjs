// src/cpu/pi-worker.mjs
// Воркер для Монте-Карло π. Отримує { iterations, seed }, повертає
// кількість точок, що потрапили в чверть круга.

import { parentPort, workerData } from 'node:worker_threads';
import { piHits } from './pi-core.mjs';

const { iterations, seed } = workerData;
const hits = piHits(iterations, seed);
parentPort.postMessage(hits);
