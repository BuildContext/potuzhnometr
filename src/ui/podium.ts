// Трибуна героя: картинка и слова на ней. Букв на картинках нет, модель пишет их с ошибками, поэтому их ставит игра.
import { PODIUMS, type PodiumName } from '../data/podiums.ts';
import { PODIUM_TEXTS as W } from '../data/texts.ts';
import { art } from './art.ts';
import { h, svg } from './dom.ts';

/** Слово: середина строки, размер, наклон. */
const word = (text: string, x: number, y: number, size: number, more = '', turn = 0) =>
  `<text class="podium__word" text-anchor="middle" font-size="${size}" transform="translate(${x} ${y}) rotate(${turn})" ${more}>${text}</text>`;
/** Срок, который не сбылся: зачёркнут маркером. */
const missed = (x: number, y: number, turn: number, size = 42) => `${word(W.weeks, x, y, size, 'fill="#33302e"', turn)}
  <path d="M${-size * 1.12} ${size * 0.02} L${size * 1.1} ${-size * 0.6}" transform="translate(${x} ${y - size * 0.06}) rotate(${turn})" stroke="#d4482d" stroke-width="${size * 0.2}"/>`;

/** Что нарисовано поверх картинки, в точках трибуны. */
const WORDS: Partial<Record<PodiumName, string>> = {
  // Трафарет на ящиках сапёра.
  podium_patron: `<g fill="#f6efd9" fill-opacity=".93">${word(W.mines, 783, 264, 50)}${word(W.cheese, 106, 589, 42)}</g>`,
  // Прогнозы. Стрелку слева дорисовывает ui/arrow.ts, когда куплен «Маркер».
  podium_arestovych: `${missed(766, 176, 5)}${missed(136, 580, 4)}${missed(770, 566, -5)}${missed(134, 664, -4)}
    ${missed(196, 760, 5, 50)}${missed(366, 752, -4, 50)}${missed(536, 762, 3, 50)}
    <g fill="#d4482d">${word(W.more, 768, 656, 38, '', 4)}${word(W.more, 706, 766, 54, '', -5)}</g>
    <path d="M734 476 L760 414 L782 444 L812 352 M786 366 L813 349 L824 380" stroke="#d4482d" stroke-width="12"/>`,
  podium_marathon: word(W.air, 108, 187, 34, 'fill="#fff8ea"', 4),
  // Бирка на верёвочке.
  podium_partners: `<path d="M104 86 C95 102 101 112 108 122" stroke="#e8dcb8" stroke-width="5"/>
    <g transform="rotate(-7 150 158)"><path d="M104 114 H222 Q230 114 230 122 V202 Q230 210 222 210 H84 Q76 210 76 202 V140 Z" fill="#dcb878" stroke="var(--ink)" stroke-width="8"/><circle cx="100" cy="133" r="7" fill="#fff8ea" stroke="var(--ink)" stroke-width="5"/>
    <g fill="var(--ink)">${word(W.helmets, 160, 176, 34)}${word(W.pieces, 160, 200, 22)}</g></g>`,
};

export class Podium {
  private img = h('img', { alt: '', draggable: 'false', decoding: 'sync' });
  readonly el = h('div', { class: 'podium', 'aria-hidden': 'true' }, this.img);
  private name: PodiumName | '' = '';

  /** Картинка уже скачана, можно ставить. */
  put(name: PodiumName): void {
    if (name === this.name) return;
    this.name = name;
    const [x, y, w] = PODIUMS[name];
    this.img.setAttribute('style', `--x:${x};--y:${y};--w:${w}`);
    this.img.src = art(name);
    const words = WORDS[name];
    this.el.replaceChildren(this.img, ...(words ? [svg(`<svg class="podium__words" viewBox="0 0 900 900"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${words}</g></svg>`)] : []),
      // Бегущая строка: новость одна, поэтому бежит по кругу без шва. Половина строки длиннее кромки, иначе в конце круга дыра.
      ...(name === 'podium_marathon' ? [h('div', { class: 'ticker' }, h('span', {}, `${W.news} · `.repeat(6)))] : []));
  }
}
