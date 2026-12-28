// Прибор Арестовича: будильник, который звонит уже не первый месяц. Стрелка — маркер. Зашкалило — молоточек лупит по чашкам.
// Износ: облезла краска; погнуло чашку и маркер; из пробоины видно шестерёнки. Заплатки: скотч, липкая записка, картонка, карандаш.
import { tape } from './parts.ts';
import { lamp, round, shine } from './round.ts';

/** Чашка звонка. Бьётся та же сторона, что и стекло. */
const bell = (side: 'l' | 'r') => `<g transform="rotate(${side === 'l' ? -33 : 33} 200 200)"><g class="alarm__bell alarm__bell_${side}"><path d="M200 18 V2" stroke-width="14"/>
  <path d="M146 17 C146 -48 254 -48 254 17 Z" fill="#eda62b" stroke-width="8"/><path d="M161 4 C164 -16 178 -26 194 -28" stroke="#ffe3a0" stroke-width="8"/><path d="M168 13 H243" stroke="#b9791a" stroke-width="5"/><circle cx="200" cy="-34" r="7" fill="#d9d0bb" stroke-width="5"/></g></g>`;
const cog = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="#d9a53a" stroke-width="${r * 0.9}" stroke-dasharray="${(r * 0.52).toFixed(2)}"/><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="#d9a53a" stroke="none"/><circle cx="${x}" cy="${y}" r="${r * 0.28}" fill="var(--ink)" stroke="none"/>`;
const LEGS = 'M94 352 L68 408 M306 352 L332 408';

export const arestovych = round({
  id: 'alarm',
  // Ручка висит на гвозде, вбитом в полку фліпчарта.
  behind: `<path d="M118 6 C112 -66 288 -66 282 6" stroke-width="17"/><path d="M118 6 C112 -66 288 -66 282 6" stroke="#cfd3d6" stroke-width="7"/><circle cx="200" cy="-49" r="8" fill="#8b8580" stroke-width="5"/>${bell('l')}${bell('r')}
    <g class="alarm__hammer"><path d="M200 22 V-8" stroke-width="12"/><circle cx="200" cy="-14" r="13" fill="#d4482d" stroke-width="6"/><circle cx="196" cy="-18" r="3.500" fill="#fff" fill-opacity=".7" stroke="none"/></g>
    <path d="${LEGS}" stroke-width="22"/><path d="${LEGS}" stroke="#eda62b" stroke-width="9"/><circle cx="67" cy="409" r="9" fill="#eda62b" stroke-width="5"/><circle cx="333" cy="409" r="9" fill="#eda62b" stroke-width="5"/>`,
  rim: `<circle cx="200" cy="200" r="188" fill="#d4482d" stroke-width="8"/>${shine(172, 10)}<circle cx="200" cy="200" r="160" stroke="#fff0d8" stroke-opacity=".75" stroke-width="3.500"/>`,
  front: lamp(),
  hand: '<path d="M191 214 V112 H209 V214 Q200 224 191 214 Z" fill="#33302e"/><path d="M193 112 L196 92 H204 L207 112 Z" fill="#e8e0cd" stroke-width="4.500"/><path d="M196 92 L200 70 L204 92 Z" fill="#d4482d" stroke-width="4"/><path d="M191 152 H209" stroke="#d4482d" stroke-width="7"/><path d="M196 122 V142 M196 162 V196" stroke="#7b7672" stroke-width="3.500"/>',
  // Корпус треснул, из трещины течёт.
  bent: `<path d="M191 214 V152 L197 158 L202 149 L209 155 V214 Q200 224 191 214 Z" fill="#33302e"/><path d="M196 172 V196" stroke="#7b7672" stroke-width="3.500"/>
    <g transform="rotate(11 200 150)"><path d="M191 146 V112 H209 V148 L203 141 L198 150 Z" fill="#33302e"/><path d="M193 112 L196 92 H204 L207 112 Z" fill="#e8e0cd" stroke-width="4.500"/><path d="M196 92 L200 70 L204 92 Z" fill="#d4482d" stroke-width="4"/></g>
    <path d="M190 153 C180 164 183 173 189 173 C195 173 196 163 190 153 Z" fill="#d4482d" stroke-width="3.500"/>`,
  hub: '#eda62b',
  plate: (text) => `<path d="M-50 -32 H50 V27 H-50 Z" fill="#fff8ea" stroke-width="5"/><path d="M36 27 L50 13 V27 Z" fill="#e2d3ae" stroke-width="3.500"/><path d="M-50 -32 H50 V-14 H-50 Z" fill="#d4482d" stroke-width="5"/><path d="M-27 -39 V-25 M27 -39 V-25" stroke-width="9"/><path d="M-27 -38 V-26 M27 -38 V-26" stroke="#e8e0cd" stroke-width="3"/><g transform="translate(0 8)">${text}</g>`,
  hurts: [
    '<path d="M360 146 l13 4 l-5 11 l9 9 l-14 3 l-7 -13 Z M340 104 l9 3 l1 10 l-9 -3 Z" fill="#8e8a86" stroke="#7a2415" stroke-width="3"/>',
    '<path d="M30 236 l11 -4 l4 12 l-9 8 Z M44 272 l9 2 l0 10 l-10 -2 Z" fill="#8e8a86" stroke="#7a2415" stroke-width="3"/>',
    `<path d="M352 158 L368 150 L372 162 L386 166 L378 180 L388 194 L376 200 L380 216 L364 214 L356 226 L350 208 L354 190 L346 176 Z" fill="var(--ink)" stroke-width="3"/>
      ${cog(367, 180, 9)}${cog(364, 203, 6.500)}`,
  ],
  patches: [
    `${tape(292, 138, -34, 98)}${tape(306, 118, -52, 70)}`,
    // Напоминание самому себе.
    '<g transform="translate(74 104) rotate(-13)"><path d="M-33 -30 H33 V22 L22 32 H-33 Z" fill="#ffe27a" stroke-width="4.500"/><path d="M33 22 L20 20 L22 32 Z" fill="#d9b63e" stroke-width="3.500"/><path d="M-33 -30 H33 V-19 H-33 Z" fill="#f3cd52" stroke="none"/><text class="dial__note" y="14" text-anchor="middle" fill="#d4482d" stroke="none">2-3</text></g>',
  ],
  second: '<path d="M193.500 214 V104 H206.500 V214 Z" fill="#f0b93a"/><path d="M200 106 V214" stroke="#c98a1c" stroke-width="3"/><path d="M193.500 104 L200 80 L206.500 104 Z" fill="#f0dcb4"/><path d="M197.500 89 L200 80 L202.500 89 Z" fill="var(--ink)" stroke-width="3"/>',
});
