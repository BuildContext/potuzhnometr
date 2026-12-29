// Числа и слова на экране. Десятичная запятая, тысячи через неразрывный пробел.
import { UNITS } from '../data/texts.ts';

const STEPS: [number, string][] = [
  [1e33, ' дцлн'], [1e30, ' нонлн'], [1e27, ' октлн'], [1e24, ' сптлн'],
  [1e21, ' скстлн'], [1e18, ' квнтлн'], [1e15, ' квдрлн'], [1e12, ' трлн'], [1e9, ' млрд'], [1e6, ' млн'], [1e3, ' тис.'],
];

/** 999,5 тис. — это уже «1 млн», а не «1000 тис.». */
const NEXT = 0.9995;
/** Дальше слов нет. */
const WORDLESS = 1e36 * NEXT;
const exponent = (n: number) => n.toExponential(1).replace('.', ',').replace('e+', '·10^');

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
/** 0.05 → «0,05», 2.50 → «2,5». */
export const comma = (n: number, digits = 2) =>
  (digits ? n.toFixed(digits).replace(/\.?0+$/, '') : n.toFixed(0)).replace('.', ',');

/** Коротко: 7,5 · 1 234 · 12,3 тис. · 2,5 млн. digits — знаков после запятой у тысяч и миллионов. */
export function short(n: number, digits = 1): string {
  if (n < 10) return comma(Math.round(n * 10) / 10, 1);
  if (n < 9999.5) return group(Math.round(n));
  if (n >= WORDLESS) return exponent(n);
  const [step, word] = STEPS.find(([limit]) => n >= limit * NEXT)!;
  const value = n / step;
  return (comma(value, value < 100 ? digits : 0) + word).replace(' ', '\u00a0');
}

/** Сила клика и автофарм: сразу в тысячах и миллионах, без единицы сцены. 14 · 1,4к · 14к · 2,5 млн */
export function power(n: number, digits = 0): string {
  if (n >= WORDLESS) return exponent(n);
  const [step, word] = n < 999.5 ? [1, ''] : STEPS.find(([limit]) => n >= limit * NEXT)!;
  const value = n / step;
  return comma(value, value < 9.95 ? 1 : digits) + (step === 1e3 ? 'к' : word.replace(' ', '\u00a0'));
}

/** Главный счётчик: до миллиона все цифры, чтобы каждый клик было видно. */
export const full = (n: number) => (n < 1e6 ? group(Math.floor(n)) : short(n));

/** 1 раз, 2 рази, 5 разів, 2,5 рази, 12 тис. разів. */
export function plural(n: number, [one, few, many]: readonly [string, string, string]): string {
  if (n >= 9999.5) return many;
  const shown = n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
  if (!Number.isInteger(shown)) return few;
  const tens = shown % 100;
  const ones = shown % 10;
  if (tens >= 11 && tens <= 14) return many;
  if (ones === 1) return one;
  return ones >= 2 && ones <= 4 ? few : many;
}

export const withUnit = (n: number, scene: number) =>
  `${short(n)}\u00a0${UNITS[scene]!.of}`;

/** Сколько есть из скольки: «1,24 млн / 1,25 млн мегапотуг». Цель не округляем, накопленное — с той же точностью. */
export function outOf(have: number, need: number, scene: number): string {
  const digits = short(need, 2) === short(need) ? 1 : 2;
  return `${short(have, digits)} / ${short(need, digits)}\u00a0${UNITS[scene]!.of}`;
}

export const percent = (share: number) => `${comma(share * 100, share < 0.1 ? 1 : 0)}%`;

/** Обратный отсчёт: «2:05», а в последнюю минуту «48 с». */
export function clock(seconds: number): string {
  const left = Math.ceil(seconds);
  return left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${left}\u00a0с`;
}

export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return `${Math.round(seconds)} с`;
  if (minutes < 60) return `${minutes} хв`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} год${rest ? ` ${rest} хв` : ''}`;
}
