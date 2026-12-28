// Значки очков среди слов: сердечко гідності и щит незламності. Одни и те же в списке, на карточках, бумажках и полоске событий.
import { T } from '../data/texts.ts';
import type { Points } from '../game/economy.ts';
import { art } from './art.ts';
import { h } from './dom.ts';

const NAMED = /гідн|незламн/i;
/** Место значка, число или слово сразу за ним и название очков перед ним: «гідність {hidnist}−0,1/с». */
const PLACE = /((?:(?:гідн|незламн)[а-яіїєґ]* )?\{\w+\}\S*)/i;

/** Слова, где вместо {hidnist} и {nezlamnist} стоит значок. Название, значок и число уходят на новую строку вместе,
 *  а если строка совсем узкая, первым отрывается название. */
export function marked(text: string): (Node | string)[] {
  // Самих очков рядом словом нет — за него говорит подпись картинки.
  const named = NAMED.test(text);
  return text.split(PLACE).map((bit, i) => {
    if (!(i % 2)) return bit;
    const [word, id, tail] = bit.split(/\{(\w+)\}/) as [string, Points, string];
    const img = h('img', { class: 'mark', src: art(`icon_${id}`), alt: named ? '' : T[id], draggable: 'false' });
    return h('span', { class: 'marked' }, word, h('span', {}, img, tail));
  }).filter(Boolean);
}

/** То же для попапов: там число стоит раньше слова, и значок встаёт перед словом. «−5% гідності» → «−5% 💙 гідності». */
export const pointed = (text: string): (Node | string)[] =>
  marked(text.replace(/незламн[а-яіїєґ]*/gi, '{nezlamnist}$&').replace(/гідн[а-яіїєґ]*/gi, '{hidnist}$&'));
