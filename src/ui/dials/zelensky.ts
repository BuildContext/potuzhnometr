// Прибор Зеленського: щитовой вольтметр со стены. Стрелка качается вокруг нижней точки, пределы — на чёрной планке:
// на шкале стрелка закрывала бы их у обоих краёв.
// Износ: трещина; стекло пожелтело, стрелка погнута, винт выпал; дыра, дым и выключенный тумблер.
// Чинят его синей изолентой: дважды. Потом картонка поверх планки и вторая стрелка — стержень от ручки.
import { DIAL_TEXTS as W } from '../../data/texts.ts';
import { canvas, cardboard, crack, hole, hurt, number, patch, smoke, spread, type Dial } from './parts.ts';

const SPAN = 50;
const angle = spread(SPAN);
const PIVOT = [200, 296] as const;
const spot = (r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [PIVOT[0] + r * Math.cos(a), PIVOT[1] + r * Math.sin(a)];
};
const at = (r: number, deg: number) => spot(r, deg).map((n) => n.toFixed(1)).join(' ');
const arc = (r: number, from: number, to: number) => `M${at(r, from)} A${r} ${r} 0 0 1 ${at(r, to)}`;

const GLASS = 'M20 256 V88 Q20 44 64 44 H336 Q380 44 380 88 V256 Z';
const zone = (from: number, to: number, color: string) => `<path d="${arc(203, angle(from), angle(to))}" stroke="${color}" stroke-width="22" stroke-linecap="butt"/>`;
const screw = (x: number, y: number, turn: number) => `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="10.500" fill="#d9d0bb" stroke-width="4.500"/><path d="M-5.500 0 H5.500" stroke-width="4"/></g>`;
const isolenta = (x: number, y: number, turn: number, w: number) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M${-w / 2} -13 H${w / 2} V13 H${-w / 2} Z" fill="#2f6fb5" stroke-width="4"/><path d="M${-w / 2 + 6} -5 H${w / 2 - 8}" stroke="#8fc0ec" stroke-width="4"/></g>`;

function draw(): string {
  const ticks = Array.from({ length: 21 }, (_, i) =>
    `<path d="M${at(188, angle(i / 20))} L${at(i % 5 ? 179 : 170, angle(i / 20))}" stroke-width="${i % 5 ? 3 : 5}"/>`).join('');
  return canvas(`<g transform="translate(40 2)">${hurt(3, smoke(-52, 20, -132))}</g><rect x="-24" y="26" width="448" height="392" rx="30" fill="var(--ink)" stroke="none"/>`, `
    <rect x="-24" y="6" width="448" height="392" rx="30" fill="#33302e" stroke-width="9"/><rect x="-9" y="21" width="418" height="362" rx="20" stroke="#5d5650" stroke-width="4"/>
    <path d="M-6 330 V352 Q-6 380 22 380 H378 Q406 380 406 352 V330" stroke="#1d1a18" stroke-width="7"/><path d="M-6 74 V48 Q-6 24 18 24 H96" stroke="#fff" stroke-opacity=".32" stroke-width="7"/>
    <text class="meter__grade" x="304" y="38" text-anchor="middle" fill="#c9bda4" stroke="none">${W.grade}</text>
    ${screw(2, 32, 35)}${screw(398, 32, 80)}${screw(2, 372, 10)}${screw(398, 372, 125)}
    <clipPath id="meter-glass"><path d="${GLASS}"/></clipPath>
    <path class="gauge__glass" d="${GLASS}" stroke-width="9"/><path d="M26 96 V88 Q26 50 64 50 H336 Q374 50 374 88 V96" stroke="var(--ink)" stroke-opacity=".12" stroke-width="10"/>
    <path d="${arc(203, -SPAN - 0.9, SPAN + 0.9)}" stroke-width="31" stroke-linecap="butt"/>${zone(0, 0.3, '#8d9247')}${zone(0.3, 0.58, '#eda62b')}${zone(0.58, 0.82, '#e57a2c')}${zone(0.82, 1, '#d4482d')}${ticks}
    ${number('mid', 'class="gauge__mid" x="200" y="152"')}
    <text class="meter__unit" x="200" y="201" text-anchor="middle" fill="var(--ink)" stroke="none">${W.unit}</text>
    <text class="gauge__word" x="102" y="238" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
    <g clip-path="url(#meter-glass)">${patch(4, '<g class="gauge__second"><path d="M194 296 L196 122 H204 L206 296 Z" fill="#6fa3cf" stroke-width="4"/><path d="M200 130 V290" stroke="#2f55a4" stroke-width="3"/><path d="M196 122 L200 98 L204 122 Z" fill="#d9a53a" stroke-width="3.500"/></g>')}
      <g class="gauge__needle" fill="#d4482d" stroke-width="4.500"><path class="gauge__straight" d="M192 296 L197 88 Q200 78 203 88 L208 296 Z"/><path class="gauge__bent" d="M192 296 L194 196 L212 164 L202 104 L211 98 L225 166 L208 200 L208 296 Z"/></g></g>
    <path d="M40 90 Q40 62 68 62 H132 L104 124 Q66 138 40 160 Z" fill="#fff" fill-opacity=".4" stroke="none"/>
    <g class="gauge__hurt"><g transform="translate(6 -14)">${hurt(1, crack('M318 128 L292 134 L284 152 L262 158 M292 134 L280 118 M284 152 L298 166'))}
      ${hurt(2, `${crack('M262 158 L244 176 M280 118 L286 100 M298 166 L322 170')}${crack('M44 236 L68 225 L72 207 L96 199 M68 225 L81 237')}<circle cx="392" cy="46" r="12" fill="#0d0a09" stroke-width="4"/>`)}
      ${hurt(3, `${hole()}${crack('M96 199 L110 181')}`)}</g></g>
    <path d="M20 253 H380 V284 H20 Z" fill="#2b1c12" stroke-width="6"/><path d="M148 284 Q200 218 252 284 Z" fill="#2b1c12" stroke-width="6"/><circle cx="200" cy="265" r="8" fill="#d9d0bb" stroke-width="4"/>
    <g class="gauge__plates">${number('min', 'x="83" y="276"')}${number('max', 'x="317" y="276"')}</g>
    ${patch(1, `${isolenta(355, 83, 40, 106)}${isolenta(359, 105, 36, 80)}`)}
    ${patch(2, `${isolenta(45, 83, -40, 106)}${isolenta(41, 105, -36, 80)}${isolenta(-4, 214, 93, 88)}`)}
    <rect x="106" y="304" width="188" height="56" rx="10" fill="#17100b" stroke-width="6"/><path d="M116 313 H284" stroke="#4a4038" stroke-width="3"/><text class="gauge__total" x="200" y="345" text-anchor="middle" fill="#ffc34d" stroke="none">0</text>
    <g transform="translate(54 333)"><circle r="27" fill="#d9d0bb" stroke-width="6"/><circle r="18" stroke="#8b8272" stroke-width="4" stroke-dasharray="3 5"/><path d="M-3 -24 H3 V4 H-3 Z" transform="rotate(38)" fill="#d4482d" stroke-width="4"/></g>
    <g transform="translate(346 333)"><rect x="-26" y="-28" width="52" height="56" rx="9" fill="#d9d0bb" stroke-width="6"/><path d="M-10 18 V-14 H10 V18 Z" fill="#2b1c12" stroke-width="3"/><path class="meter__switch" d="M-7 -12 V2 H7 V-12 Z" fill="#d4482d" stroke-width="4"/></g>
    ${patch(3, cardboard(330, 262), 'gauge__card')}
    <g class="gauge__lamp"><circle class="gauge__glow" cx="200" cy="25" r="20" fill="#ffd45e" stroke="none"/><circle cx="200" cy="25" r="10" stroke-width="5"/></g>`);
}

export const zelensky: Dial = {
  id: 'meter',
  draw,
  full: 1.02,
  hands: [
    { part: 'gauge__needle', from: -SPAN, to: SPAN, pivot: PIVOT, spring: [190, 15], kick: 115, beyond: [2.5, 3.5], nerve: 0.42, slip: -340 },
    { part: 'gauge__second', from: -SPAN, to: SPAN, pivot: PIVOT, spring: [48, 4.5], behind: 6, nerve: -0.42, since: 4 },
  ],
};
