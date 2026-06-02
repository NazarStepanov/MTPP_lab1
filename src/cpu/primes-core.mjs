// src/cpu/primes-core.mjs
// Підрахунок простих чисел у діапазоні [lo, hi] пробним діленням.
// Не Решето Ератосфена — навмисно, бо нам потрібна CPU-bound задача
// з рівномірним навантаженням, що добре ділиться на воркери.

export function isPrime(n) {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

export function countPrimesInRange(lo, hi) {
  let count = 0;
  // Нормалізуємо межі.
  if (lo < 2) lo = 2;
  if (lo === 2) {
    count++;
    lo = 3;
  } else if (lo % 2 === 0) {
    lo++;
  }
  for (let n = lo; n <= hi; n += 2) {
    if (isPrime(n)) count++;
  }
  return count;
}
