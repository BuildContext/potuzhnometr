// Поле: игрок показывает, Патрон нюхает. Правила — game/field.ts. Ничего не взрывается: чего не нашёл игрок, Патрон
// находит сам, но попытка потрачена.
import { FIELD } from '../../data/balance.ts';
import { FIELD_TEXTS, T } from '../../data/texts.ts';
import { foundAll, heatAt, isDone, newField, sniff, type Field, type Find } from '../../game/field.ts';
import { art } from '../art.ts';
import { h, pick, replay, setText } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Crew, partsOf } from '../puppet.ts';
import { play as sound, playVoice } from '../sound.ts';
import { put, say } from './kit.ts';

const DOG = 'patron';
/** Поле встаёт под палец: первые мгновения не нажимается, мс. */
const LOCK_MS = 380;
/** Через сколько Патрон откапывает следующую мину, которую не нашёл игрок, мс. */
const REST_MS = 420;
/** Ширина горбка к его высоте. */
const RATIO = 1.42;
const { cols, rows } = FIELD;

class FieldGame implements Game {
  private play: Play;
  private dog = new Crew();
  private doll = h('div', { class: 'mini__doll' }, ...this.dog.els);
  private words = h('p', { class: 'mini__bubble mini-field__words' });
  private prize = h('p', { class: 'mini-field__prize' });
  private grid = h('div', { class: 'mini-field__grid' });
  private field: Field = newField(Math.random);
  private cells: { el: HTMLButtonElement; img: HTMLImageElement; heat: HTMLElement }[] = [];
  private readyAt = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(play: Play) {
    this.play = play;
    this.dog.dress(DOG, DOG);
    this.dog.enter();
    play.world.append(this.prize, this.grid, this.doll, this.words);
    this.lay();
    say(this.words, T.fieldRule);
  }

  begin(): void {
    this.lay();
    this.readyAt = performance.now() + LOCK_MS;
    say(this.words, T.fieldRule);
  }

  /** Новое поле: мины каждый раз в других местах. */
  private lay(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.field = newField(Math.random, this.play.ease);
    this.cells = this.field.cells.map((_, i) => {
      const img = h('img', { src: art('mine_mound'), alt: '', draggable: 'false' });
      const heat = h('b', { class: 'mini-field__heat' });
      return { img, heat, el: h('button', { class: 'mini-field__cell', type: 'button', 'aria-label': `${i + 1}`, onclick: () => this.dig(i) }, img, heat) };
    });
    this.grid.replaceChildren(...this.cells.map(({ el }) => el));
    this.prize.className = 'mini-field__prize';
    this.prize.textContent = T.fieldPrize(FIELD.mult);
    this.count();
  }

  layout(): void {
    const { w, h: high, top, low, tall } = this.play;
    // Широкий экран: Патрон слева, поле справа. Остальные: Патрон под полем.
    const side = !tall && w / high > 1.4;
    const left = side ? 330 : 0;
    const band = side ? 0 : tall ? 210 : 150;
    const [x, y] = [left + 14, top + 46];
    const [areaW, areaH] = [w - x - 14, high - y - low - band - 6];
    // Стоя поле лежит на боку: столбцы становятся рядами. Соседние клетки остаются соседними, а горбки крупнее.
    const [across, down] = tall ? [rows, cols] : [cols, rows];
    const cell = Math.min(areaW / across, (areaH / down) * RATIO, 270);
    const [gw, gh] = [cell * across, (cell / RATIO) * down];
    this.grid.style.gridTemplate = `repeat(${down}, auto) / repeat(${across}, 1fr)`;
    this.grid.style.gridAutoFlow = tall ? 'column' : 'row';
    this.grid.style.width = `${gw}px`;
    this.grid.style.setProperty('--cell', `${cell}px`);
    put(this.grid, x + (areaW - gw) / 2, y + (areaH - gh) / 2);
    put(this.prize, left + (w - left) / 2, top + 4);
    const tallDog = side ? 430 : band * 1.5;
    this.doll.style.setProperty('--h', `${tallDog}px`);
    put(this.doll, side ? 165 : tallDog * 0.36, side ? high : high - low + 14);
    this.words.classList.toggle('is-above', side);
    this.words.style.maxWidth = `${side ? 300 : w - tallDog * 0.76 - 14}px`;
    if (side) put(this.words, 165, high - tallDog * 0.677 - 26);
    else put(this.words, tallDog * 0.76, high - low - band / 2 + 6);
  }

  private count(): void { this.play.score(`${T.fieldFound(this.field.found, FIELD.mines)} · ${T.fieldTries(this.field.tries)}`); }

  private dig(at: number): void {
    if (performance.now() < this.readyAt) return;
    const find = sniff(this.field, at);
    if (!find) return;
    this.show(at, find === 'nothing' ? null : find);
    this.dog.nod(1.4);
    const said = FIELD_TEXTS.said[find === 'nothing' ? heatAt(this.field, at) : find];
    if (find === 'mine') {
      sound('full');
      this.dog.jump(1.2);
      playVoice('crit', DOG, said[0]!, this.dog.mouth);
    } else sound(find === 'nothing' ? 'cardboard' : 'reveal');
    this.count();
    this.heats();
    if (isDone(this.field)) this.end(); else say(this.words, pick(said));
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
    this.dog.laugh(900);
    if (foundAll(this.field)) {
      say(this.words, FIELD_TEXTS.all);
      this.prize.classList.add('is-won');
      this.prize.textContent = T.fieldWon(FIELD.mult);
      this.play.won(1300);
      return;
    }
    say(this.words, FIELD_TEXTS.rest);
    this.prize.classList.add('is-lost');
    rest.forEach((at, i) => this.timers.push(setTimeout(() => { this.show(at, 'mine'); sound('stamp'); this.dog.nod(1); }, (i + 1) * REST_MS)));
    this.play.miss('nose', 1000 + rest.length * REST_MS);
  }

  frame(dt: number, time: number): void { this.dog.frame(dt, time); }
}

export const field: GameKind = {
  make: (play) => new FieldGame(play),
  icon: 'mine_found', bg: 'bg_field',
  arts: ['mine_mound', 'mine_hole', 'mine_found', 'mine_bone', 'mine_boot', 'mine_can', ...partsOf(DOG)],
};
