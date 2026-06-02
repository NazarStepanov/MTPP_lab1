# MTPP Lab 1 — Бенчмарк: послідовне vs паралельне виконання в Node.js

Студент: Степанов Назарій, ІМ-51мн.

Дослідження ефективності `worker_threads` та libuv-пулу для трьох типів
задач: **CPU-bound** (Монте-Карло π, факторизація, прості числа),
**Memory-bound** (транспонування 4000×4000), **I/O-bound** (підрахунок
слів у 1000 файлах).

## Вимоги

- **Node.js ≥ 20.0** (потрібен `availableParallelism`, ES-modules, `worker_threads` без флагів).
  Перевірка: `node --version`.
- Жодних npm-залежностей. Усе на стандартній бібліотеці Node.

## Швидкий старт

```bash
cd code
node src/benchmark.mjs
```

Стандартні параметри:
- `WORKERS=1,2,4,8` — sweep кількості воркерів для CPU/Memory задач
- `IO_WORKERS=1,2,4,8,16,32` — те саме для I/O (понад N ядер навмисно)
- `REPEATS=3` — повторів кожного сценарію
- `PI_ITER=5e7` — ітерацій Монте-Карло
- `FACT_COUNT=24` — кількість чисел для факторизації
- `PRIMES_HI=2000000` — верхня межа діапазону простих
- `MATRIX_N=4000` — розмір квадратної матриці (4000² × 8 байт = 128 МБ × 2 буфери)
- `IO_FILES=1000`, `IO_FSIZE=4096` — параметри генерації I/O-тесту

## Параметризований запуск

```bash
# Швидко (smoke-перевірка):
PI_ITER=1e6 FACT_COUNT=4 PRIMES_HI=100000 MATRIX_N=1000 \
  IO_FILES=100 WORKERS=1,2 IO_WORKERS=1,2 REPEATS=1 \
  node src/benchmark.mjs

# На потужній машині (8+ ядер):
WORKERS=1,2,4,8,16 IO_WORKERS=1,2,4,8,16,32 REPEATS=5 \
  PI_ITER=2e8 FACT_COUNT=48 PRIMES_HI=5000000 MATRIX_N=8000 \
  node src/benchmark.mjs
```

## Що в результаті

Усі дані пишуться у `results/benchmark_results.json` — структурований JSON
із параметрами середовища (CPU, RAM, Node version) та таймінгами всіх
сценаріїв (min, max, mean, median, всі сирі вимірювання). Цей JSON
відправляється на побудову графіків.

Загальний час прогону зі стандартними параметрами:
- 1 vCPU: ~5–8 хвилин
- 2 vCPU (Colab): ~3–5 хвилин
- 8 vCPU: ~1–2 хвилини

## Структура проєкту

```
code/
├── package.json
└── src/
    ├── benchmark.mjs           # головний оркестратор
    ├── cpu/
    │   ├── pi-core.mjs         # ядро Монте-Карло
    │   ├── pi.mjs              # послідовний + паралельний рантайми
    │   ├── pi-worker.mjs       # воркер
    │   ├── factor-core.mjs     # факторизація методом пробних ділень
    │   ├── factor.mjs
    │   ├── factor-worker.mjs
    │   ├── primes-core.mjs     # підрахунок простих у діапазоні
    │   ├── primes.mjs
    │   └── primes-worker.mjs
    ├── memory/
    │   ├── transpose.mjs       # SharedArrayBuffer + Float64Array
    │   └── transpose-worker.mjs
    ├── io/
    │   ├── gen-files.mjs       # генератор дерева текстових файлів
    │   ├── wordcount.mjs       # 4 стратегії: sync / async-serial / Promise.all / workers
    │   └── wordcount-worker.mjs
    └── utils/
        ├── timing.mjs          # hrtime + статистика
        └── workerPool.mjs      # створення пулу + розбиття діапазону
```
