type Child = Node | string | null | undefined | false;

/** Короткий конструктор элементов. Обработчики: { onclick: fn }. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Record<string, unknown> = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}

/** SVG из своей же строки-шаблона. Данные игрока сюда не попадают. */
export function svg(markup: string): SVGSVGElement {
  const box = document.createElement('div');
  box.innerHTML = markup;
  return box.firstElementChild as SVGSVGElement;
}

/** Меняет текст, только если он другой: лишняя запись в DOM стоит перерисовки. */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Слова героя: «2-3 неділі», «91-го року» и «Руки-ноги» не рвутся между строками. Длинному слову с дефисом рваться можно,
 *  иначе на узком экране оно не влезет. */
export const unbroken = (text: string): (Node | string)[] => text
  .split(/(\S*\d+-[\dа-яіїєґ]+ [^\s.,!?]+|\S+-\S+)/)
  .map((bit, i) => (i % 2 && bit.length < 13 ? h('span', {}, bit) : bit))
  .filter(Boolean);

/** Игра уже на экране, можно занимать сеть музыкой и голосами. */
export const shown = new Promise<void>((done) => {
  const soon = () => setTimeout(done, 300);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
});

const CALM_KEY = 'potuzhnometr.calm';
const system = matchMedia('(prefers-reduced-motion: reduce)');
/** Что выбрал игрок в меню. null — ничего, тогда как в системе. */
let chosen: boolean | null = null;
try { const saved = localStorage.getItem(CALM_KEY); chosen = saved === null ? null : saved === '1'; } catch { /* хранилище закрыто */ }

/** Без тряски и вспышек. Стили узнают об этом по data-calm на <html>. */
export const calm = { get matches(): boolean { return chosen ?? system.matches; } };
/** Главное, чем целятся, — мышь или тачпад. Так же решают стили подсказок. */
export const cursor = matchMedia('(hover: hover) and (pointer: fine)');
const markCalm = () => { document.documentElement.toggleAttribute('data-calm', calm.matches); };
system.addEventListener('change', markCalm);
markCalm();

export function setCalm(value: boolean): void {
  chosen = value;
  try { localStorage.setItem(CALM_KEY, value ? '1' : '0'); } catch { /* хранилище закрыто */ }
  markCalm();
}

/** Перезапускает CSS-анимацию по имени класса. */
export function replay(el: Element, name: string): void {
  el.classList.remove(name);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(name);
}

export const pick = <V>(list: readonly V[]): V => list[Math.floor(Math.random() * list.length)]!;
