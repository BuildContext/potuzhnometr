// Центр экрана: фон, герой за трибуной, облачко с фразой и прибор.
import { SCENES } from '../data/scenes.ts';
import { art } from './art.ts';
import { calm, h, replay } from './dom.ts';
import { Gauge } from './gauge.ts';
import { preload, Puppet } from './puppet.ts';

export class Stage {
  readonly gauge = new Gauge();
  readonly hero = new Puppet();
  readonly hint = h('div', { class: 'hint', hidden: true });
  readonly buffs = h('div', { class: 'buffs' });
  readonly el: HTMLElement;
  private play: HTMLElement;
  private banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
  private bg = h('img', { class: 'stage__bg', alt: '', draggable: 'false' });
  private rays = h('div', { class: 'stage__rays' });
  private podium = h('img', { class: 'podium', alt: '', draggable: 'false' });
  private words = h('span');
  private bubble = h('div', { class: 'bubble' }, this.words);
  private bubbleUntil = 0;
  private heat = 0;
  private heatShown = 0;

  constructor() {
    this.play = h('div', { class: 'play' },
      this.hero.el, this.podium, h('div', { class: 'aura' }), this.gauge.el, this.banner, this.bubble, this.hint, this.buffs);
    this.podium.src = art('podium');
    this.el = h('section', { class: 'stage' }, this.bg, this.rays, this.play);
  }

  setScene(index: number, look: string): void {
    const scene = SCENES[index]!;
    document.documentElement.dataset.scene = scene.id;
    this.bg.src = art(scene.background);
    this.hero.dress(scene.hero, look);
    this.hero.enter();
    this.bubbleUntil = 0;
    const next = SCENES[index + 1];
    if (next) preload(next.hero);
  }

  say(text: string, seconds = 2.6): void {
    // «2-3 неділі» и «91-го року» не рвутся между строками.
    this.words.replaceChildren(...text.split(/(\d+-[\dа-яіїєґ]+ [^\s.,!?]+)/).map((bit, i) => (i % 2 ? h('span', {}, bit) : bit)));
    this.bubbleUntil = performance.now() + seconds * 1000;
    this.bubble.classList.add('is-on');
    replay(this.bubble, 'is-pop');
  }

  /** Надпись самого прибора: наклейка поперёк циферблата. */
  announce(text: string): void {
    this.banner.replaceChildren(...text.split('. ').map((line) => h('span', {}, line)));
    replay(this.banner, 'is-on');
  }

  /** Крит: лучи за героем и толчок всей сцены. */
  blast(): void {
    replay(this.rays, 'is-on');
    if (calm.matches) return;
    this.play.animate([
      { transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-4px)' },
      { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' },
    ], { duration: 240 });
  }

  /** Быстрые клики разогревают сцену: прибор светится, фон чуть наезжает. */
  warm(): void {
    this.heat = Math.min(1, this.heat + 0.09);
  }

  frame(dt: number, time: number): void {
    this.hero.frame(dt, time);
    if (performance.now() > this.bubbleUntil) this.bubble.classList.remove('is-on');
    this.heat = Math.max(0, this.heat - dt * 0.42);
    if (Math.abs(this.heat - this.heatShown) > 0.015) {
      this.heatShown = this.heat;
      this.el.style.setProperty('--heat', this.heat.toFixed(3));
    }
  }
}
