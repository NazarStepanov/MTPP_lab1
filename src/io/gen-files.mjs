// src/io/gen-files.mjs
// Генерує дерево директорій з випадковими текстовими файлами.
//
// Параметри (можна перевизначити через CLI):
//   --root   — куди генерувати   (default: ./test-files)
//   --files  — скільки файлів    (default: 1000)
//   --dirs   — скільки підкаталогів (default: 20, файли розкидаються по них)
//   --size   — приблизний розмір кожного файлу в байтах (default: 4096)

import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const VOCAB = [
  'паралельні', 'обчислення', 'потоки', 'процеси', 'воркери', 'пам\'ять',
  'процесор', 'ядро', 'кеш', 'синхронізація', 'мютекс', 'семафор',
  'затримка', 'overhead', 'speedup', 'efficiency', 'Amdahl', 'Gustafson',
  'thread', 'pool', 'queue', 'lock', 'race', 'condition', 'deadlock',
  'CPU', 'IO', 'memory', 'bound', 'task', 'job', 'event', 'loop',
  'libuv', 'worker', 'shared', 'array', 'buffer', 'atomic', 'fence',
  'NUMA', 'cache', 'line', 'false', 'sharing', 'pipeline', 'SIMD',
  'векторизація', 'компілятор', 'оптимізація', 'профайлер', 'бенчмарк',
];

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = seed;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export async function genFileTree({
  root = './test-files',
  nFiles = 1000,
  nDirs = 20,
  fileSize = 4096,
  seed = 42,
} = {}) {
  if (existsSync(root)) await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });

  const rand = mulberry32(seed);

  // Створюємо ієрархію: root/dir_{i}/subdir_{j}/file_{k}.txt
  const dirs = [];
  for (let i = 0; i < nDirs; i++) {
    const d = path.join(root, `dir_${String(i).padStart(3, '0')}`);
    await mkdir(d, { recursive: true });
    dirs.push(d);
    // Половина каталогів — з вкладеним підкаталогом
    if (i % 2 === 0) {
      const sd = path.join(d, `nested_${i}`);
      await mkdir(sd, { recursive: true });
      dirs.push(sd);
    }
  }

  for (let i = 0; i < nFiles; i++) {
    const dir = dirs[Math.floor(rand() * dirs.length)];
    const filename = path.join(dir, `file_${String(i).padStart(4, '0')}.txt`);

    // Генеруємо ~fileSize байт випадкових слів зі словника.
    const chunks = [];
    let bytes = 0;
    while (bytes < fileSize) {
      const w = VOCAB[Math.floor(rand() * VOCAB.length)];
      chunks.push(w);
      bytes += Buffer.byteLength(w) + 1;
      // Випадкові переходи рядка для реалістичності
      if (rand() < 0.1) chunks.push('\n');
    }
    await writeFile(filename, chunks.join(' '));
  }

  return { root, nFiles, nDirs: dirs.length };
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = Object.fromEntries(
    process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))
  );
  const opts = {
    root: args.root ?? './test-files',
    nFiles: Number(args.files ?? 1000),
    nDirs: Number(args.dirs ?? 20),
    fileSize: Number(args.size ?? 4096),
  };
  const t0 = Date.now();
  const res = await genFileTree(opts);
  console.log(`Згенеровано: ${res.nFiles} файлів у ${res.nDirs} каталогах за ${Date.now() - t0} мс`);
}
