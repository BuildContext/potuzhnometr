// Расстановка вещей, только в ?dev: вещь двигается мышью или пальцем, размер — колесом или кнопками, стрелки сдвигают на точку.
// Справа копятся готовые строки для data/decor.ts. В самой игре ничего не сохраняется: обновил страницу — всё как было.
import { h } from './dom.ts';
import type { Shown } from './decor.ts';
import type { Stage } from './stage.ts';

/** Числа вещи на этом экране: имена переменных стиля и как строка называется в decor.ts. */
type Place = { key: 'at' | 'phone' | 'perch' | 'table'; names: [x: string, y: string, w: string] };
const PLACES: Record<Place['key'], Place['names']> = { at: ['--x', '--y', '--w'], phone: ['--mx', '--my', '--mw'], perch: ['--px', '--pu', '--pw'], table: ['--x', '--up', '--w'] };
const upright = matchMedia('(max-aspect-ratio: 9/10)');

let stop: (() => void) | null = null;

/** Включает и выключает режим. */
export function place(stage: Stage): void {
  if (stop) { stop(); stop = null; return; }
  const lines = new Map<string, string>();
  const list = h('pre');
  const pad = h('div', { class: 'place__pad' });
  const size = (k: number) => h('button', { type: 'button', onclick: () => { if (held) change(held, 0, 0, k); } }, k > 1 ? '+' : '−');
  const panel = h('div', { class: 'place' }, h('div', {}, size(1 / 1.04), size(1.04), h('button', { type: 'button', onclick: () => void copy([...lines.values()].join('\n')) }, 'копіювати')), list);
  let held: Shown | null = null;

  const spot = ({ el, prop }: Shown): { key: Place['key']; values: [x: number, y: number, w: number] } => {
    const key = prop.table ? 'table' : !upright.matches ? 'at' : prop.perch ? 'perch' : 'phone';
    return { key, values: PLACES[key].map((name) => parseFloat(el.style.getPropertyValue(name)) || 0) as [number, number, number] };
  };
  /** Сдвиг в точках экрана, размер — во сколько раз. */
  const change = (thing: Shown, dx: number, dy: number, k = 1) => {
    const { key, values: [x, y, w] } = spot(thing);
    const unit = thing.el.offsetWidth / w;
    // На трибуне третье число — высота над крышкой, поэтому вверх это плюс.
    const lid = key === 'table' || key === 'perch';
    const next = [x + dx / unit, y + (lid ? -dy : dy) / unit, w * k];
    PLACES[key].forEach((name, i) => thing.el.style.setProperty(name, String(next[i])));
    const show = next.map((v) => (lid ? +v.toFixed(3) : Math.round(v)));
    lines.set(`${thing.prop.id} ${key}`, `${thing.prop.id.padEnd(14)} ${key}: [${(lid ? [show[0], show[2], show[1]] : show).join(', ')}]`);
    list.textContent = [...lines.values()].join('\n');
  };
  const pick = (next: Shown | null) => {
    held?.el.classList.remove('is-held');
    held = next;
    held?.el.classList.add('is-held');
  };
  let from: [number, number] | null = null;
  pad.addEventListener('pointerdown', (e) => {
    const on = [...stage.things].reverse().find(({ el, prop }) => {
      const box = el.getBoundingClientRect();
      return prop.id !== 'field' && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    });
    pick(on ?? null);
    from = on ? [e.clientX, e.clientY] : null;
    pad.setPointerCapture(e.pointerId);
  });
  pad.addEventListener('pointermove', (e) => {
    if (!from || !held) return;
    change(held, e.clientX - from[0], e.clientY - from[1]);
    from = [e.clientX, e.clientY];
  });
  pad.addEventListener('pointerup', () => { from = null; });
  pad.addEventListener('wheel', (e) => { e.preventDefault(); if (held) change(held, 0, 0, e.deltaY < 0 ? 1.02 : 1 / 1.02); }, { passive: false });
  const keys = (e: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way || !held) return;
    e.preventDefault();
    change(held, way[0]! * (e.shiftKey ? 10 : 1), way[1]! * (e.shiftKey ? 10 : 1));
  };
  addEventListener('keydown', keys);
  stage.play.append(pad);
  document.body.append(panel);
  stop = () => { pick(null); pad.remove(); panel.remove(); removeEventListener('keydown', keys); };
}

/** Буфер обмена браузер даёт только защищённой странице, а проверяют и по обычному http. */
async function copy(text: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); return; } catch { /* старым способом */ }
  const area = h('textarea');
  area.value = text;
  document.body.append(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}
