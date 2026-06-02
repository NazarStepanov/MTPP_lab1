// src/cpu/pi-core.mjs
// Ядро Монте-Карло π: генерує iterations випадкових точок у [0,1]²,
// рахує, скільки з них потрапили в чверть одиничного круга.
// Повертає кількість «влучань» (inside). Оцінка π = 4 * inside / iterations.

export function piHits(iterations, seed = 0) {
  // Простий лінійний конгруентний генератор для відтворюваності.
  // Math.random() не дає змоги задати seed і повільніший за LCG.
  let state = (seed ^ 0x9e3779b9) >>> 0;
  let inside = 0;
  for (let i = 0; i < iterations; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const x = state / 0x100000000;
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const y = state / 0x100000000;
    if (x * x + y * y <= 1) inside++;
  }
  return inside;
}
