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

/** Игра уже на экране, можно занимать сеть музыкой и голосами. */
export const shown = new Promise<void>((done) => {
  const soon = () => setTimeout(done, 300);
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
});

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Перезапускает CSS-анимацию по имени класса. */
export function replay(el: Element, name: string): void {
  el.classList.remove(name);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(name);
}

export const pick = <V>(list: readonly V[]): V => list[Math.floor(Math.random() * list.length)]!;
