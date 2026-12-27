// Переход: завеса закрывается, показывает, что игрок получил, и открывает нового героя.
import { PODIUM, SCENE_TEXTS, T, UNITS } from '../data/texts.ts';
import type { openingSummary } from '../game/actions.ts';
import { portrait, SCENES } from '../data/scenes.ts';
import { unit } from '../game/economy.ts';
import { art } from './art.ts';
import { calm, h } from './dom.ts';
import { plural, power, short } from './format.ts';
import { play } from './sound.ts';

const wait = (ms: number) => new Promise((done) => { setTimeout(done, ms); });

function times(n: number): string {
  if (n < 2) return `${n.toFixed(1).replace('.', ',')} раза`;
  const whole = Math.floor(n);
  return `${short(whole)} ${plural(whole, ['раз', 'рази', 'разів'])}`;
}

export class Curtain {
  readonly el: HTMLElement;
  active = false;
  private card = h('div', { class: 'curtain__card' });
  private button: HTMLButtonElement | null = null;

  constructor() {
    this.el = h('div', { class: 'curtain', hidden: true },
      h('div', { class: 'curtain__half curtain__half--left' }),
      h('div', { class: 'curtain__half curtain__half--right' }), this.card);
  }

  /** here — картинки новой сцены приехали: до этого завеса не открывается. onClosed меняет сцену, пока её не видно.
   *  onOpen — праздник на новой сцене. */
  async run(summary: ReturnType<typeof openingSummary>, from: number, here: Promise<void>, onClosed: () => void, onOpen: () => void): Promise<void> {
    if (this.active) return;
    this.active = true;
    const next = from + 1;
    const oldText = SCENE_TEXTS[from]!;
    const newText = SCENE_TEXTS[next]!;

    const line = (big: string, small: string) =>
      h('li', {}, h('b', {}, big), h('span', {}, small));
    this.button = h('button', { class: 'curtain__go', type: 'button' }, T.curtainButton);
    this.card.replaceChildren(
      h('p', { class: 'curtain__top' }, (newText.enter ?? PODIUM).top),
      h('h2', {}, newText.hero),
      SCENES[next]!.silent ? h('p', { class: 'curtain__note' }, T.curtainSilent) : '',
      h('ul', {},
        line(`+1 ${UNITS[next]!.name}`, [
          `${T.curtainClick} 1000 ${UNITS[from]!.of}`,
          summary.times >= 1.3 ? T.curtainTimes(times(summary.times)) : '',
        ].filter(Boolean).join(', ')),
        summary.auto > 0
          ? line(`+${power(summary.auto * unit(from))}/с`, `${oldText.hero} ${T.curtainFarm}`)
          : line(oldText.hero, T.curtainFarmNone(oldText.rows.auto?.name ?? '')),
        summary.legacy > 0 ? line(`+${Math.round(summary.legacy * 100)}%`, T.curtainLegacy) : ''),
      this.button);
    // Портрет нового героя за завесой виден только тенью.
    this.card.style.setProperty('--shadow', `url("${art(portrait(SCENES[next]!))}")`);

    const quick = calm.matches;
    this.el.hidden = false;
    this.el.className = 'curtain';
    void this.el.offsetWidth;
    this.el.classList.add('is-closed');
    play('curtain');
    await wait(quick ? 50 : 720);
    onClosed();
    this.el.classList.add('is-reading');
    if (!quick) {
      for (let i = 0; i < this.card.querySelectorAll('li').length; i++) {
        setTimeout(() => play('stamp'), 620 + i * 380);
      }
    }
    // Кнопка появляется, когда строки уже на месте: азартный клик её не проскочит.
    await Promise.all([wait(quick ? 600 : 1900), here]);
    this.el.classList.add('is-ready');
    await new Promise<void>((done) => { this.button!.addEventListener('click', () => done(), { once: true }); });
    this.el.classList.remove('is-reading', 'is-ready', 'is-closed');
    play('fanfare');
    onOpen();
    await wait(quick ? 50 : 800);
    this.el.hidden = true;
    this.active = false;
  }

  /** Пробел или Enter на завесе. */
  press(): void {
    if (this.el.classList.contains('is-ready')) this.button?.click();
  }
}
