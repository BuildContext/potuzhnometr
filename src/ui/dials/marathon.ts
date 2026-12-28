// Прибор телемарафона: телевизор с антенной, стрелка — микрофон. Зашкалило — горит лампочка эфира и концы антенны.
// Износ: рябь; усик и микрофон погнуты; дыра и дым. Заплатки: скотч, плоскогубцы вместо ручки, картонка, ложка.
import { arc, tape } from './parts.ts';
import { lamp, round } from './round.ts';

const horn = (side: 'l' | 'r') => {
  const x = side === 'l' ? -1 : 1;
  return `<g class="tv__horn tv__horn_${side}"><path d="M${200 + x * 10} 12 L${200 + x * 94} -58" stroke-width="13"/><path d="M${200 + x * 10} 12 L${200 + x * 94} -58" stroke="#cfd3d6" stroke-width="5"/><circle class="gauge__lit" cx="${200 + x * 96}" cy="-60" r="11" fill="#d4482d" stroke-width="6"/></g>`;
};
const knob = (x: number) => `<circle cx="${x}" cy="360" r="16" fill="#f3ead2" stroke-width="5"/>`;

export const marathon = round({
  id: 'tv',
  behind: `${horn('l')}${horn('r')}<path d="M152 20 Q200 -26 248 20 Z" fill="#1d4a5c" stroke-width="8"/><path d="M175 6 Q190 -5 208 -4" stroke="#5f9bb0" stroke-width="5"/>`,
  spring: [34, 34, -136],
  shadow: '<rect x="8" y="30" width="384" height="384" rx="64" fill="var(--ink)" stroke="none"/>',
  rim: `<rect x="8" y="12" width="384" height="384" rx="64" fill="#2f86a3" stroke-width="9"/><path d="M20 330 Q24 384 76 386 H324 Q376 384 380 330" stroke="#1f6480" stroke-width="13"/><path d="M32 84 Q32 36 84 33" stroke="#fff" stroke-opacity=".55" stroke-width="9"/><path d="M108 32 H132" stroke="#fff" stroke-opacity=".55" stroke-width="9"/>
    <circle cx="200" cy="200" r="166" fill="#1d4a5c" stroke-width="7"/><path d="${arc(159, 118, 242)}" stroke="#5f9bb0" stroke-opacity=".7" stroke-width="5"/>
    ${knob(48)}<path d="M48 360 L56 350" stroke-width="5"/><g class="tv__knob">${knob(352)}<path d="M352 360 L342 352" stroke-width="5"/></g>
    <path d="M100 379 h34 M100 387 h34 M266 379 h34 M266 387 h34" stroke="#173f50" stroke-width="4"/>`,
  front: lamp(200, 32),
  hand: '<path d="M191 214 L194 114 H206 L209 214 Q200 224 191 214 Z" fill="#33302e"/><path d="M189 101 H211 V115 H189 Z" fill="#d4482d" stroke-width="4"/><circle cx="200" cy="84" r="18" fill="#b9bdc2"/><path d="M188 77 L212 92 M186 88 L207 68 M195 101 L216 80" stroke-width="2.200"/><path d="M190 76 q3 -6 9 -6" stroke="#fff" stroke-width="3.500"/><path d="M197 124 L196 198" stroke="#7b7672" stroke-width="3.500"/>',
  bent: `<path d="M191 214 L193 158 L208 154 L209 214 Q200 224 191 214 Z" fill="#33302e"/><g transform="rotate(14 200 156)"><path d="M193 158 L194 114 H206 L207 154 Z" fill="#33302e"/><path d="M189 101 H211 V115 H189 Z" fill="#d4482d" stroke-width="4"/><circle cx="200" cy="84" r="18" fill="#b9bdc2"/><path d="M188 77 L212 92 M186 88 L207 68" stroke-width="2.200"/><path d="M206 70 l9 8 l-3 10" fill="var(--ink)" stroke-width="3"/></g>
    <path d="M192 160 l16 -5 M192 166 l16 -5" stroke="#d4482d" stroke-width="3.500"/>`,
  hub: '#5fe0ff',
  plate: (text) => `<rect x="-55" y="-21" width="110" height="42" rx="21" fill="#fff8ea" stroke-width="5"/><path d="M-38 13 H38" stroke="#dccfae" stroke-width="4"/>${text}`,
  hurts: [
    '<path d="M244 226 h22 M256 234 h26 M240 242 h17" stroke="#8fa3ab" stroke-width="4"/>',
    '<path d="M352 96 L376 108 L366 130 M376 108 L388 104" stroke-width="4"/><path d="M130 158 h20 M122 166 h22 M134 174 h15" stroke="#8fa3ab" stroke-width="4"/>',
    '<path d="M334 40 L358 30 L352 54 L378 52 L350 78 L356 58 L332 64 Z" fill="#ffd54a" stroke-width="5"/>',
  ],
  patches: [
    `${tape(300, 132, -34, 92)}${tape(368, 110, 58, 66)}`,
    // Ручка отвалилась, каналы переключают плоскогубцами. Канал всё равно один.
    `<circle cx="352" cy="360" r="17" fill="#173f50" stroke-width="5"/><circle cx="352" cy="360" r="6" fill="#cfd3d6" stroke-width="3.500"/>
      <g transform="translate(352 360) rotate(28)"><path d="M-8 -10 C-20 8 -14 24 -5 32 L-22 88 M8 -10 C20 8 14 24 5 32 L22 88" stroke-width="16"/><path d="M-7 -8 C-18 8 -12 24 -4 32 M7 -8 C18 8 12 24 4 32" stroke="#cfd3d6" stroke-width="7"/><path d="M-6 38 L-21 86 M6 38 L21 86" stroke="#d4482d" stroke-width="8"/><circle cy="32" r="6" fill="#8b8580" stroke-width="4"/></g>`,
  ],
  second: '<path d="M197 214 L196.500 112 H203.500 L203 214 Z" fill="#cfd3d6"/><path d="M200 70 C214 72 214 104 203.500 114 H196.500 C186 104 186 72 200 70 Z" fill="#e2e6e8"/><path d="M194 84 q-2 9 2 16" stroke="#fff" stroke-width="4"/>',
});
