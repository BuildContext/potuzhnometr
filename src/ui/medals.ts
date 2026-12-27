// Страница медалей: что уже есть, а до чего сколько осталось. Правила — game/medals.ts.
import { MEDAL_TEXTS, T } from '../data/texts.ts';
import { MEDALS } from '../game/medals.ts';
import type { GameState } from '../game/state.ts';
import { art } from './art.ts';
import { h, unbroken } from './dom.ts';
import { full } from './format.ts';
import type { Sheet } from './paper.ts';

export function medalsSheet(state: GameState): Omit<Sheet, 'actions'> {
  // Сначала свои, потом те, до которых ближе.
  const rows = MEDALS.map((medal) => ({ ...medal, ours: state.medals.includes(medal.id), got: Math.min(medal.have(state), medal.need) }))
    .sort((a, b) => Number(b.ours) - Number(a.ours) || b.got / b.need - a.got / a.need);
  return {
    icon: 'medal', label: T.medals, title: T.medalsCount(state.medals.length, MEDALS.length), text: T.medalsNote, long: true,
    extra: h('ul', { class: 'medals' }, ...rows.map(({ id, icon, ours, got, need }) => {
      const { title, text } = MEDAL_TEXTS[id];
      return h('li', { class: `medal${ours ? ' is-ours' : ''}` },
        h('span', { class: 'medal__pic' }, h('img', { src: art('medal'), alt: '' }), h('img', { class: 'medal__icon', src: art(icon), alt: '' })),
        h('b', {}, title), h('small', {}, ...unbroken(text)),
        ours || need === 1 ? '' : h('span', { class: 'medal__left' }, `${full(got)} / ${full(need)}`));
    })),
  };
}
