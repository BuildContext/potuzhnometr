// Поле перед каждой областью: игрок показывает, Патрон нюхает. Правила — game/field.ts, здесь только показ.
// Ничего не взрывается, и проиграть нельзя: чего не нашёл игрок, Патрон находит сам.
import { FIELD } from '../data/balance.ts';
import { FIELD_TEXTS, T } from '../data/texts.ts';
import { heatAt, isDone, newField, sniff, type Field, type Find } from '../game/field.ts';
import { art } from './art.ts';
import { h, pick, replay, setText } from './dom.ts';
import { Crew, partsOf } from './puppet.ts';
import { ready } from './ready.ts';
import { play, playVoice } from './sound.ts';

/** Поле встаёт под палец: первые мгновения не нажимается. */
const LOCK_MS = 700;
/** Через сколько Патрон откапывает следующую мину, которую не нашёл игрок. */
const REST_MS = 420;
const DOG = 'patron';
const FINDS: Exclude<Find, 'mine'>[] = ['bone', 'boot', 'can'];

export class Minefield {
  private dog = new Crew();
  private words = h('span');
  private region = h('small');
  private found = h('b');
  private tries = h('b');
  /** Что получит тот, кто найдёт все мины сам. Видно сразу, загорается вместе с последней. */
  private prize = h('p', { class: 'field__prize' });
  private grid = h('div', { class: 'field__grid' });
  private next = h('button', { class: 'curtain__go', type: 'button', onclick: () => this.finish() }, T.fieldDone);
  private skip = h('button', { class: 'field__skip', type: 'button', onclick: () => this.finish() }, T.fieldSkip);
  private bg = h('img', { class: 'field__bg', alt: '', draggable: 'false' });
  readonly el = h('div', { class: 'field', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': T.fieldTitle, tabindex: -1 },
    this.bg,
    h('div', { class: 'field__box', style: `--cols: ${FIELD.cols}; --rows: ${FIELD.rows}` },
      h('header', { class: 'field__head' }, h('div', {}, this.region, h('h2', {}, T.fieldTitle)), h('p', { class: 'field__count' }, this.found, this.tries), this.prize),
      this.grid,
      h('div', { class: 'field__low' }, h('div', { class: 'field__dog' }, ...this.dog.els), h('p', { class: 'field__words' }, this.words),
        this.next, this.skip, h('p', { class: 'field__real' }, T.fieldReal))));
  private field: Field = newField(Math.random);
  private cells: { el: HTMLButtonElement; img: HTMLImageElement; heat: HTMLElement }[] = [];
  private readyAt = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private onDone: (field: Field) => void = () => {};

  get open(): boolean { return !this.el.hidden; }

  /** Картинки поля грузятся, когда игрок дошёл до карты: раньше они ни к чему, а в первую же ямку нужны сразу. */
  prepare(): void {
    this.bg.src = art('bg_field');
    void ready(['bg_field', 'mine_mound', 'mine_hole', 'mine_found', ...FINDS.map((find) => `mine_${find}`), ...partsOf(DOG)]);
  }

  run(region: string, onDone: (field: Field) => void): void {
    this.field = newField(Math.random);
    this.onDone = onDone;
    this.readyAt = performance.now() + LOCK_MS;
    this.region.textContent = region;
    this.cells = this.field.cells.map((_, i) => {
      const img = h('img', { src: art('mine_mound'), alt: '', draggable: 'false' });
      const heat = h('b', { class: 'field__heat' });
      return { img, heat, el: h('button', { class: 'field__cell', type: 'button', 'aria-label': `${i + 1}`, onclick: () => this.dig(i) }, img, heat) };
    });
    this.grid.replaceChildren(...this.cells.map(({ el }) => el));
    this.dog.dress(DOG, DOG);
    this.next.hidden = true;
    this.skip.hidden = false;
    this.prize.className = 'field__prize';
    this.prize.textContent = T.fieldPrize(FIELD.mult);
    this.say(T.fieldRule);
    this.count();
    this.el.hidden = false;
    this.dog.enter();
    this.el.focus({ preventScroll: true });
  }

  /** Пробел: только «Йдемо далі», чтобы случайно не бросить поле. */
  press(): void { if (!this.next.hidden) this.finish(); }

  private say(text: string): void {
    this.words.textContent = text;
    replay(this.words.parentElement!, 'is-pop');
  }

  private count(): void {
    setText(this.found, T.fieldFound(this.field.found, FIELD.mines));
    setText(this.tries, T.fieldTries(this.field.tries));
  }

  private dig(at: number): void {
    if (performance.now() < this.readyAt) return;
    const find = sniff(this.field, at);
    if (!find) return;
    this.show(at, find === 'nothing' ? null : find);
    this.dog.nod(1.4);
    const heat = heatAt(this.field, at);
    const said = FIELD_TEXTS.said[find === 'nothing' ? heat : find];
    if (find === 'mine') {
      play('full');
      this.dog.jump(1.2);
      playVoice('crit', DOG, said[0]!, this.dog.mouth);
    } else play(find === 'nothing' ? 'cardboard' : 'reveal');
    this.count();
    this.heats();
    if (isDone(this.field)) this.end(); else this.say(pick(said));
  }

  private show(at: number, find: Find | null): void {
    const { el, img } = this.cells[at]!;
    img.src = art(find === 'mine' ? 'mine_found' : find ? `mine_${find}` : 'mine_hole');
    el.classList.add('is-open', find ? `is-${find}` : 'is-empty');
    replay(el, 'is-dug');
  }

  /** Нашли мину — остальные подсказки меняются: старое «гаряче» не должно путать. */
  private heats(): void {
    const left = this.field.found < FIELD.mines;
    this.cells.forEach(({ el, heat }, i) => {
      const { open, find } = this.field.cells[i]!;
      const word = open && left && find !== 'mine' ? heatAt(this.field, i) : null;
      el.dataset.heat = word ?? '';
      setText(heat, word ? FIELD_TEXTS.heat[word] : '');
    });
  }

  private end(): void {
    const rest = this.field.cells.flatMap(({ find, open }, i) => (find === 'mine' && !open ? [i] : []));
    this.skip.hidden = true;
    this.say(rest.length ? FIELD_TEXTS.rest : FIELD_TEXTS.all);
    this.dog.laugh(900);
    this.prize.classList.add(rest.length ? 'is-lost' : 'is-won');
    if (!rest.length) {
      this.prize.textContent = T.fieldWon(FIELD.mult);
      play('fanfare');
    }
    rest.forEach((at, i) => this.timers.push(setTimeout(() => { this.show(at, 'mine'); play('stamp'); this.dog.nod(1); }, (i + 1) * REST_MS)));
    // Кнопка встаёт, когда палец уже не ищет.
    this.timers.push(setTimeout(() => { this.next.hidden = false; }, LOCK_MS + rest.length * REST_MS));
  }

  private finish(): void {
    if (this.el.hidden || performance.now() < this.readyAt) return;
    this.hide();
    this.onDone(this.field);
  }

  hide(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.el.hidden = true;
  }

  frame(dt: number, time: number): void { if (this.open) this.dog.frame(dt, time); }
}
