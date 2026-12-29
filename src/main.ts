import './styles.css';
import { App } from './ui/app.ts';
import { h } from './ui/dom.ts';

// Числа рисуются на холсте, а холст сам шрифт не загружает.
void document.fonts.load('40px "Dela Gothic One"', '+123 Спокійно');

const app = new App(document.getElementById('app')!);

// ?dev — кнопки, чтобы не наигрывать пять минут ради одного перехода.
if (new URLSearchParams(location.search).has('dev')) {
  Object.assign(window, { game: app });
  document.body.append(h('div', { class: 'dev' },
    ...[90, 1000, 10_000, 100_000].map((n) => h('button', { type: 'button', onclick: () => app.debugEarn(n) }, `+${n}`)),
    h('button', { type: 'button', onclick: () => app.debugPoints(1000) }, 'очки'),
    h('button', { type: 'button', onclick: () => app.debugSoon() }, 'подія'),
    h('button', { type: 'button', onclick: () => app.debugBreak() }, 'знос'),
    h('button', { type: 'button', onclick: () => void import('./ui/place.ts').then(({ place }) => place(app.stage)) }, 'речі'),
    h('button', { type: 'button', onclick: () => app.debugGoal() }, 'до цілі'),
    h('button', { type: 'button', onclick: () => app.debugHero() }, 'герой →')));
}
