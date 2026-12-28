// Прибор ТЦК: колесо от буса на ножках, стрелка — жезл, таблички — номерные знаки. Зашкалило — мигает маячок.
// Износ: гвоздь в шине; шина вздулась, жезл погнут; пробило, свистит воздух. Заплатки: латка, проволока, картонка, свёрнутая повістка.
import { arc, around, at, point } from './parts.ts';
import { round } from './round.ts';

const stripe = (y: number) => `<path d="M192 ${y} H208 V${y + 18} H192 Z" fill="#2b1c12" stroke="none"/>`;

export const tck = round({
  id: 'wheel',
  rim: `<circle cx="200" cy="200" r="188" fill="#3d3a38" stroke-width="8"/><circle cx="200" cy="200" r="181" stroke="#5f5a55" stroke-width="9" stroke-dasharray="13 9.300"/><circle cx="200" cy="200" r="171" stroke="#2a2725" stroke-width="3"/>
    <path d="${arc(172, 118, 242)}" stroke="#000" stroke-opacity=".3" stroke-width="16"/><path d="${arc(170, -72, -24)}" stroke="#fff" stroke-opacity=".3" stroke-width="9"/>
    <circle cx="200" cy="200" r="157" stroke="var(--ink)" stroke-width="19"/><circle cx="200" cy="200" r="157" stroke="#a3a65c" stroke-width="11"/>${around(10, 157, () => '<circle r="3.600" fill="#5d6134" stroke-width="2.600"/>', 18)}`,
  // Маячок.
  front: `<circle class="gauge__glow" cx="200" cy="20" r="38" fill="#7fc4ff" stroke="none"/><path d="M168 40 H232 V52 H168 Z" fill="#8b8580" stroke-width="6"/><path class="wheel__beacon" d="M177 40 V26 C177 -2 223 -2 223 26 V40 Z" stroke-width="7"/><path d="M187 32 V24 Q188 13 197 11" stroke="#fff" stroke-opacity=".75" stroke-width="5"/>`,
  hand: `<path d="M192 214 V78 Q192 68 200 68 Q208 68 208 78 V214 Q200 224 192 214 Z" fill="#fff8ea"/>${stripe(92)}${stripe(128)}${stripe(164)}<path d="M192 214 V78 Q192 68 200 68 Q208 68 208 78 V214 Q200 224 192 214 Z"/>`,
  bent: `<path d="M192 214 V152 L208 146 V214 Q200 224 192 214 Z" fill="#fff8ea"/>${stripe(170)}<path d="M192 214 V152 L208 146 V214 Q200 224 192 214 Z"/>
    <g transform="rotate(15 200 150)"><path d="M192 150 V78 Q192 68 200 68 Q208 68 208 78 V148 Z" fill="#fff8ea"/>${stripe(92)}${stripe(126)}<path d="M192 150 V78 Q192 68 200 68 Q208 68 208 78 V148 Z"/></g>`,
  hub: '#a3a65c',
  plate: (text) => `<rect x="-60" y="-20" width="120" height="40" rx="6" fill="#fff" stroke-width="5"/><path d="M-57.500 -17.500 H-43 V17.500 H-57.500 Z" fill="#3a6fc0" stroke="none"/><path d="M-57.500 6 H-43 V17.500 H-57.500 Z" fill="#ffd54a" stroke="none"/><path d="M-43 -17 V17" stroke-width="2.500"/><g transform="translate(8 0)">${text}</g>`,
  hurts: [
    // Гвоздь торчит из шины, рядом ещё один.
    `<g transform="translate(${point(181, 62).map((n) => n.toFixed(0)).join(' ')}) rotate(48)"><path d="M0 6 V-20" stroke-width="10"/><path d="M0 6 V-20" stroke="#cfd3d6" stroke-width="4"/><path d="M-10 -21 H10" stroke-width="11"/><path d="M-9 -21 H9" stroke="#cfd3d6" stroke-width="5"/></g>`,
    // Грыжа.
    `<path d="M${at(186, 66)} Q${at(216, 78)} ${at(186, 91)} Z" fill="#4d4946" stroke-width="7"/><path d="M${at(193, 72)} Q${at(203, 77)} ${at(194, 83)}" stroke="#8b8580" stroke-width="5"/>`,
    `<path d="M${at(190, 283)} L${at(166, 287)} L${at(176, 291)} L${at(163, 296)} L${at(178, 299)} L${at(170, 304)} L${at(191, 306)} Z" fill="#0d0705" stroke="#8b8580" stroke-width="4"/>
      <path d="M-4 128 q-22 -8 -34 4 M2 146 q-22 0 -32 14 M-2 112 q-16 -14 -30 -8" stroke="#fff" stroke-opacity=".85" stroke-width="6"/>`,
  ],
  patches: [
    // Латка от камеры, прикручена крест-накрест.
    '<g transform="translate(300 128) rotate(-32)"><rect x="-44" y="-22" width="88" height="44" rx="9" fill="#d4763a" stroke-width="5"/><rect x="-36" y="-14" width="72" height="28" rx="5" stroke="#8a4316" stroke-width="3" stroke-dasharray="6 5"/><path d="M-7 -7 L7 7 M7 -7 L-7 7" stroke-width="5"/></g>',
    // Проволока вокруг обода.
    `${[-47, -42, -37].map((deg) => `<path d="M${at(192, deg)} L${at(149, deg + 2)}" stroke-width="10"/><path d="M${at(191, deg)} L${at(150, deg + 2)}" stroke="#d5d8da" stroke-width="4.500"/>`).join('')}<path d="M${at(160, -52)} q-14 -16 -28 -4 q-6 10 6 12" stroke-width="9"/><path d="M${at(160, -52)} q-14 -16 -28 -4 q-6 10 6 12" stroke="#d5d8da" stroke-width="4"/>`,
  ],
  // Свёрнутая повістка с печатью.
  second: '<path d="M192 214 V84 Q200 76 208 84 V214 Q200 222 192 214 Z" fill="#fffdf6"/><path d="M200 84 V212" stroke="#d8cdb2" stroke-width="3"/><path d="M191 128 H209 V139 H191 Z" fill="#d4482d" stroke-width="3.500"/><circle cx="200" cy="133.500" r="8" fill="#2f55a4" stroke-width="3.500"/>',
});
