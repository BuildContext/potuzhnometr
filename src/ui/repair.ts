// Ремонт: кнопка с ключом у нижнего края прибора. Пока чинить нечего, её нет.
import * as B from '../data/balance.ts';
import { SCENE_TEXTS, T } from '../data/texts.ts';
import { canRepair } from '../game/actions.ts';
import { unit, wearStage, worn } from '../game/economy.ts';
import { sceneAt, type GameState } from '../game/state.ts';
import { art } from './art.ts';
import { h, replay, setText } from './dom.ts';
import { percent, short } from './format.ts';

const does = T.repairDoes(B.REPAIR.mult, B.REPAIR.lasts);

export class RepairButton {
  readonly el: HTMLButtonElement;
  /** На узкой сцене места на слова нет: там только ключ и цена под ним. */
  private name = h('b');
  private price = h('span', { class: 'repair__price' });
  /** Во что обходится разбитый прибор. */
  private loss = h('i', { class: 'repair__loss', hidden: true }, `−${percent(B.WEAR.loss)}`);
  private stage = 0;
  private index = -1;

  constructor(onRepair: () => void) {
    this.el = h('button', { class: 'repair', type: 'button', title: `${T.repair}: ${does}`, hidden: true, onclick: onRepair },
      h('span', { class: 'repair__top' }, h('img', { class: 'repair__tool', src: art('tool_wrench'), alt: T.repair, draggable: 'false' }), this.loss),
      this.price, h('span', { class: 'repair__text' }, this.name, h('small', {}, does)), h('kbd', { class: 'row__key', 'aria-hidden': 'true' }, 'R'));
  }

  update(state: GameState): void {
    const { view } = state;
    const scene = sceneAt(state, view);
    const stage = wearStage(scene);
    this.el.hidden = !stage;
    // Сломалось сильнее на глазах, а не пришло с новой сценой.
    if (view === this.index && stage > this.stage) replay(this.el, 'is-new');
    this.stage = stage;
    this.index = view;
    if (!stage) return;
    setText(this.name, SCENE_TEXTS[view]!.repair.name);
    setText(this.price, short(scene.fix / unit(view)));
    this.el.dataset.worn = String(stage);
    this.el.classList.toggle('is-can', canRepair(state, view));
    // Прошлому герою разбитый прибор не мешает: ключ там есть, но чинить не торопит.
    const bad = worn(state, view) < 1;
    this.loss.hidden = !bad;
    this.el.classList.toggle('is-bad', bad);
  }

  refuse(): void { replay(this.el, 'is-no'); }
}
