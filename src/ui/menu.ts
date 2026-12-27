// Музыка, звук, режим без тряски, медали, источники и «почати з нуля». Без окон браузера: подтверждение прямо в меню.
import { T } from '../data/texts.ts';
import { calm, h, setCalm, setText } from './dom.ts';
import { isMusicOn, setMusic } from './music.ts';
import { isMuted, play, setMuted, wake } from './sound.ts';
import { voiceSwitched } from './voice.ts';

export class Menu {
  readonly el: HTMLElement;

  constructor(onReset: () => void, onSources: () => void, onMedals: () => void) {
    const sound = h('button', { class: 'tool tool--sound', type: 'button' });
    const soundRow = h('button', { class: 'menu__row', type: 'button' });
    const calmRow = h('button', { class: 'menu__row', type: 'button', onclick: () => { setCalm(!calm.matches); paint(); play('reveal'); } });
    const medals = h('button', { class: 'menu__row', type: 'button', onclick: () => { close(); onMedals(); } }, T.medals);
    const sources = h('button', { class: 'menu__row', type: 'button', onclick: () => { close(); onSources(); } }, T.sources);
    // Музыка и звук выключаются порознь. На телефоне эта кнопка стоит у края списка, под большим пальцем.
    const music = h('button', { class: 'tool tool--music', type: 'button' });
    const paint = () => {
      music.classList.toggle('is-off', !isMusicOn());
      music.setAttribute('aria-label', isMusicOn() ? T.musicOn : T.musicOff);
      music.title = isMusicOn() ? T.musicOn : T.musicOff;
      sound.classList.toggle('is-off', isMuted());
      sound.setAttribute('aria-label', isMuted() ? T.soundOff : T.soundOn);
      sound.title = isMuted() ? T.soundOff : T.soundOn;
      setText(soundRow, isMuted() ? T.soundOff : T.soundOn);
      setText(calmRow, calm.matches ? T.calmOn : T.calmOff);
    };
    const toggle = () => { wake(); setMuted(!isMuted()); voiceSwitched(); paint(); play('reveal'); };
    music.addEventListener('click', () => { setMusic(!isMusicOn()); paint(); play('reveal'); });
    sound.addEventListener('click', toggle);
    soundRow.addEventListener('click', toggle);
    paint();

    const ask = h('div', { class: 'menu__ask' });
    const calmDown = () => ask.replaceChildren(h('button', {
      type: 'button',
      onclick: () => ask.replaceChildren(h('p', {}, T.resetAsk), h('div', {},
        h('button', { type: 'button', class: 'is-danger', onclick: () => { close(); onReset(); } }, T.resetYes),
        h('button', { type: 'button', onclick: calmDown }, T.resetNo))),
    }, T.reset));
    const box = h('div', { class: 'menu__box', hidden: true }, soundRow, calmRow, medals, sources, ask,
      h('p', { class: 'menu__note' }, T.disclaimer), h('p', { class: 'menu__note menu__note--small' }, T.mapCredit));
    const close = () => { box.hidden = true; calmDown(); };
    const gear = h('button', {
      class: 'tool tool--menu', type: 'button', 'aria-label': T.menu,
      onclick: () => { if (box.hidden) { calmDown(); box.hidden = false; } else close(); },
    });
    addEventListener('pointerdown', (e) => {
      if (!box.hidden && !this.el.contains(e.target as Node)) close();
    });
    this.el = h('div', { class: 'menu' }, music, sound, gear, box);
  }
}
