// «Піп»: лента новостей едет через рамку, ведущая читает. Незручне слово запикивают. Правила — game/minis/beep.ts.
import { BEEP } from '../../data/balance.ts';
import { MINI, ON_AIR } from '../../data/minis.ts';
import { beep as press, newShow, tickShow, type Show, type Word } from '../../game/minis/beep.ts';
import { h, replay } from '../dom.ts';
import type { Game, GameKind, Play } from '../mini.ts';
import { Crew, partsOf } from '../puppet.ts';
import { play as sound } from '../sound.ts';
import { pic, put } from './kit.ts';

const HOST = 'host';
/** После промаха лента отматывается назад на столько букв: успеть прочитать следующее слово. */
const REWIND = 7;

class BeepGame implements Game {
  private play: Play;
  private show: Show | null = null;
  private host = new Crew();
  private doll = h('div', { class: 'mini__doll' }, ...this.host.els);
  private tape = h('div', { class: 'mini-beep__tape' });
  /** Стол, на котором стоит кнопка. */
  private desk = h('div', { class: 'mini-beep__desk' });
  private frameEl = h('div', { class: 'mini-beep__frame' });
  private up = pic('btn_up');
  private down = pic('btn_down');
  private label = h('b', {}, 'ПІП');
  private button = h('div', { class: 'mini-beep__button' }, this.up, this.down, this.label);
  private words = new Map<Word, HTMLElement>();
  /** Ширина буквы в точках мира. */
  private letter = 32;
  private mid = 0;

  constructor(play: Play) {
    this.play = play;
    this.host.dress(HOST, HOST);
    this.down.hidden = true;
    play.world.append(this.doll, this.desk, this.tape, this.frameEl, this.button);
    this.count();
  }

  begin(): void {
    if (this.show) { this.show.at -= REWIND; return; }
    this.show = newShow(Math.random, ON_AIR, this.play.ease);
    this.words = new Map(this.show.words.map((word) => [word, h('span', { class: 'mini-beep__word' }, h('span', {}, word.text))]));
    this.tape.replaceChildren(...this.words.values());
    this.size();
    this.count();
  }

  private count(): void { this.play.score(`Запікано ${MINI.of(this.show ? this.show.words.filter(({ bad, done }) => bad && done === 'beeped').length : 0, BEEP.bad)}`); }

  layout(): void {
    const { w, h: high, tall, top, low } = this.play;
    this.letter = tall ? 30 : 34;
    this.mid = w / 2;
    const button = tall ? 330 : 236;
    const buttonH = (button * 581) / 628;
    const tapeH = tall ? 104 : 92;
    const y = high - low - buttonH - tapeH - (tall ? 50 : 8);
    this.tape.style.height = `${tapeH}px`;
    this.tape.style.width = `${w}px`;
    put(this.tape, 0, y);
    this.desk.style.width = `${w}px`;
    this.desk.style.height = `${high - y - tapeH}px`;
    put(this.desk, 0, y + tapeH);
    this.frameEl.style.height = `${tapeH + 30}px`;
    put(this.frameEl, w / 2, y - 15);
    this.button.style.width = `${button}px`;
    put(this.button, (w - button) / 2, high - low - buttonH + 6);
    this.doll.style.setProperty('--h', `${Math.min((y - top - 6) / 0.677, tall ? 900 : 640)}px`);
    put(this.doll, w / 2, y + 4);
    this.size();
  }

  /** Рамка и слова: их ширина считается в буквах. */
  private size(): void {
    const { letter } = this;
    this.frameEl.style.width = `${(this.show?.frame ?? BEEP.frame) * 2 * letter}px`;
    for (const [word, el] of this.words) {
      el.style.width = `${word.text.length * letter}px`;
      el.style.marginLeft = `${(-word.text.length * letter) / 2}px`;
    }
  }

  press(): void {
    this.down.hidden = false;
    this.up.hidden = true;
    this.button.classList.add('is-down');
    const got = this.show ? press(this.show) : null;
    if (!got) { sound('click', 0); return; }
    sound('beep');
    this.words.get(got.word)!.classList.add(got.what === 'good' ? 'is-wrong' : 'is-beeped');
    replay(this.frameEl, 'is-hit');
    this.count();
    if (got.what === 'good') this.play.miss('good', 1000);
    else this.host.nod(0.8);
  }

  release(): void {
    this.down.hidden = true;
    this.up.hidden = false;
    this.button.classList.remove('is-down');
  }

  frame(dt: number, time: number, on: boolean): void {
    this.host.frame(dt, time);
    const { show } = this;
    if (!show) return;
    if (on) {
      const { passed, won } = tickShow(show, dt);
      if (passed) {
        this.words.get(passed)!.classList.add('is-passed');
        this.host.laugh(700);
        sound('crack');
        this.play.miss('passed', 1000);
      } else if (won) { this.release(); this.host.laugh(900); this.play.won(700); }
    }
    let talks = false;
    for (const [word, el] of this.words) {
      const x = (word.at - show.at) * this.letter;
      const near = Math.abs(x) < this.play.w;
      el.style.visibility = near ? 'visible' : 'hidden';
      if (near) el.style.transform = `translateX(${(this.mid + x).toFixed(1)}px)`;
      if (word.done !== 'beeped' && Math.abs(word.at - show.at) < word.text.length / 2) talks = true;
    }
    this.host.mouth(on && talks && Math.floor(time * 7) % 2 === 0);
  }
}

export const beep: GameKind = {
  make: (play) => new BeepGame(play),
  icon: 'btn_up', bg: 'bg_3',
  arts: ['btn_up', 'btn_down', ...partsOf(HOST)],
};
