// Круглый прибор: стекло, шкала в четыре цвета, слово и табло. Он у шести героев один, а корпус, стрелку, таблички
// и то, как всё это ломается и чем чинится, у каждого свои: patron.ts, arestovych.ts и дальше.
import { arc, at, canvas, cardboard, crack, hole, hurt, number, patch, smoke, spread, type Dial } from './parts.ts';

const SWEEP = 118;
const angle = spread(SWEEP);

export interface Shell {
  id: string;
  /** Позади корпуса: колокольчики, антенны. */
  behind?: string;
  /** Тень под корпусом, если он не круглый. */
  shadow?: string;
  /** Откуда выскакивает пружина, если не слева сверху: точка и угол. */
  spring?: readonly [x: number, y: number, turn: number];
  /** Корпус вокруг стекла. Стекло закроет всё, что ближе 150 к середине. */
  rim: string;
  /** Поверх корпуса: пряжка, лампочка. */
  front?: string;
  /** Стрелка: смотрит вверх, ось в 200;200, до шкалы ей 66. */
  hand: string;
  /** Она же после двух поломок. */
  bent: string;
  /** Середина оси. */
  hub: string;
  /** Табличка с пределом, середина в нуле. text — само число. */
  plate: (text: string) => string;
  /** Что ломается в самом корпусе, по стадиям. Стекло бьётся у всех одинаково. */
  hurts: readonly [string, string, string];
  /** Две первые заплатки. Третья у всех картонка с новым числом. */
  patches: readonly [string, string];
  /** Четвёртая: вторая стрелка из того, что было под рукой. */
  second: string;
}

const zone = (from: number, to: number, color: string) =>
  `<path d="${arc(122, angle(from), angle(to))}" stroke="${color}" stroke-width="24" stroke-linecap="butt"/>`;
const SCALE = zone(0, 0.3, '#8d9247') + zone(0.3, 0.58, '#eda62b') + zone(0.58, 0.82, '#e57a2c') + zone(0.82, 1, '#d4482d')
  + Array.from({ length: 21 }, (_, i) => `<path d="M${at(107, angle(i / 20))} L${at(i % 5 ? 99 : 92, angle(i / 20))}" stroke-width="${i % 5 ? 3 : 5}"/>`).join('');

const draw = (shell: Shell) => canvas(`${hurt(3, smoke(...(shell.spring ?? [])))}${shell.behind ?? ''}${shell.shadow ?? '<circle cx="200" cy="216" r="192" fill="var(--ink)" stroke="none"/>'}`, `
  ${shell.rim}
  <circle class="gauge__glass" cx="200" cy="200" r="150" stroke-width="7"/>
  <path d="${arc(142, -86, 86)}" stroke="var(--ink)" stroke-opacity=".1" stroke-width="10"/>
  <path d="${arc(122, -SWEEP - 1.5, SWEEP + 1.5)}" stroke-width="33" stroke-linecap="butt"/>${SCALE}
  ${number('mid', 'class="gauge__mid" x="200" y="134"')}
  <text class="gauge__word" x="200" y="276" text-anchor="middle" fill="var(--ink)" stroke="none"></text>
  <rect x="128" y="288" width="144" height="37" rx="9" fill="#2b1c12" stroke-width="5"/>
  <text class="gauge__total" x="200" y="315" text-anchor="middle" fill="#ffc34d" stroke="none">0</text>
  ${patch(4, `<g class="gauge__second" stroke-width="4">${shell.second}</g>`)}
  <g class="gauge__needle" stroke-width="5"><g class="gauge__straight">${shell.hand}</g><g class="gauge__bent">${shell.bent}</g></g>
  <circle cx="200" cy="200" r="19" fill="var(--ink)" stroke="none"/><circle cx="200" cy="200" r="8" fill="${shell.hub}" stroke="none"/><circle cx="197.500" cy="197.500" r="2.4" fill="#fff" fill-opacity=".7" stroke="none"/>
  <path d="${arc(136, -64, -8)} L${at(118, -14)} A118 118 0 0 0 ${at(118, -58)} Z" fill="#fff" fill-opacity=".32" stroke="none"/>
  <g class="gauge__hurt">${hurt(1, crack('M318 128 L292 134 L284 152 L262 158 M292 134 L280 118 M284 152 L298 166') + shell.hurts[0])}
    ${hurt(2, `${crack('M262 158 L244 176 M280 118 L286 100 M298 166 L322 170')}${crack('M82 246 L106 235 L110 217 L134 209 M106 235 L119 247')}${shell.hurts[1]}`)}
    ${hurt(3, hole() + crack('M134 209 L148 191') + shell.hurts[2])}</g>
  ${patch(1, shell.patches[0])}
  ${patch(2, shell.patches[1])}
  <g class="gauge__plates"><g transform="translate(50 306)">${shell.plate(number('min', 'y="8"'))}</g><g transform="translate(350 306)">${shell.plate(number('max', 'y="8"'))}</g></g>
  ${patch(3, cardboard(350, 306), 'gauge__card')}
  ${shell.front ?? ''}`);

export const round = (shell: Shell): Dial => ({
  id: shell.id,
  draw: () => draw(shell),
  full: 1.03,
  hands: [
    { part: 'gauge__needle', from: -SWEEP, to: SWEEP, spring: [190, 17], kick: 260, beyond: [8, 11], nerve: 1, slip: -820 },
    { part: 'gauge__second', from: -SWEEP, to: SWEEP, spring: [48, 4.5], behind: 13, nerve: -1, since: 4 },
  ],
});

/** Лампочка на корпусе: горит, когда зашкаливает, и мигает, когда прибор разбит. */
export const lamp = (x = 200, y = 31) => `<g class="gauge__lamp"><circle class="gauge__glow" cx="${x}" cy="${y}" r="22" fill="#ffd45e" stroke="none"/><circle cx="${x}" cy="${y}" r="11" stroke-width="5"/></g>`;
/** Блик и тень на ободе: без них он плоский. */
export const shine = (r = 174, width = 9, light = 0.45) => `<path d="${arc(r, 118, 242)}" stroke="var(--ink)" stroke-opacity=".17" stroke-width="${width * 1.7}"/><path d="${arc(r, -72, -22)}" stroke="#fff" stroke-opacity="${light}" stroke-width="${width}"/>`;
