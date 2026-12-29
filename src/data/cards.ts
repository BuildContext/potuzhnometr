// Карточки громких дел: плёнки, «Хімпром», мелкие папки и рычаги Зеленского.
// Здесь факты, поэтому у каждой карточки источник. Пересказ наш, это не цитаты с плёнок.
// Всё это подозрения: «за версією слідства». Проверено 27.12.2026, статусы меняются.
import type { FolderKind, PettyId } from './balance.ts';

export interface Source {
  name: string;
  date: string;
  url: string;
}

export interface Card {
  title: string;
  text: string;
  source: Source;
  /** Штамп поперёк карточки. */
  stamp?: string;
}

const LB = (date: string, path: string): Source => ({ name: 'LB.ua', date, url: `https://lb.ua/${path}` });
const ZAXID = (date: string, path: string): Source => ({ name: 'ZAXID.NET', date, url: `https://zaxid.net/${path}` });
const KYIV_POST = (date: string, id: number): Source => ({ name: 'Kyiv Post', date, url: `https://www.kyivpost.com/uk/post/${id}` });
const SLOVO = (date: string, path: string): Source => ({ name: 'Слово і діло', date, url: `https://www.slovoidilo.ua/${path}` });

/** Дело, к которому относится папка: имя серии плёнок и чем всё кончилось на сегодня.
 *  «Інша справа» — дела, в которых Міндіча нет: приписывать их ему нельзя. */
export const CASES: Record<FolderKind, { series: string; status: string; stamp?: string }> = {
  midas: { series: 'Міндічгейт', status: 'За версією слідства. Його завершили в листопаді 2026-го, вироку Міндічу немає.' },
  dynasty: { series: 'Міндічгейт', status: 'За версією слідства. Вироків немає. Президент у справі не фігурує, кажуть у НАБУ.' },
  carthage: { series: 'Карфаген', stamp: 'Інша справа', status: 'За версією слідства. Інша справа: Міндіча в ній ми не знайшли.' },
  himprom: { series: 'Карфаген-2', stamp: 'Інша справа', status: 'За версією слідства. Інша справа: Міндіча в ній ми не знайшли.' },
};

/** Плёнка на каждый уровень папки, по порядку. */
export const TAPES: Record<FolderKind, Card[]> = {
  midas: [
    {
      title: 'Шлагбаум',
      text: 'Хотіли оплату від «Енергоатома» — віддайте 10-15% контракту. Самі учасники звали це «шлагбаум».',
      source: LB('10.11.2025', 'economics/2025/11/10/706220_operatsiya_midas_nabu_i_sap_vikrili.html'),
    },
    {
      title: 'Тенор, Рокет, Карлсон',
      text: 'П’ятнадцять місяців, тисячі годин записів. Імен майже немає, самі клички.',
      source: { name: 'Гордон', date: '10.11.2025', url: 'https://gordonua.com/ukr/news/politics/ne-khochetsja-pidozru-poluchat-nabu-i-sap-opriljudnili-audiozapisi-rozmov-u-spravi-pro-koruptsiju-v-enerhetitsi-1762844.html' },
    },
    {
      title: 'Че Гевара',
      text: 'Людині з такою кличкою передали 1,2 мільйона доларів і майже сто тисяч євро. Готівкою.',
      source: KYIV_POST('11.11.2025', 64053),
    },
  ],
  dynasty: [
    {
      title: 'Чотири будинки',
      text: 'Кооператив під Києвом. Чотири резиденції експерти оцінили майже в 680 мільйонів гривень.',
      source: ZAXID('01.12.2026', 'u_nabu_nazvali_vartist_kotedzhiv_u_kompleksi_dinastiya_n1651304'),
    },
    {
      title: '460 мільйонів',
      text: 'Стільки гривень, вважає слідство, відмили на цьому будівництві.',
      source: ZAXID('12.05.2026', 'nabu_ogolosili_novi_pidozri_figurantam_spravi_midas_n1636787'),
    },
    {
      title: 'Р1, Р2, Р3',
      text: 'Власників ховали за кодами. У кого який будинок, з’ясовували детективи.',
      source: { name: 'ZN.ua', date: '12.05.2026', url: 'https://zn.ua/ukr/anticorruption/sprava-dinastiji-jak-hroshi-enerhoatoma-peretvorjuvalisja-na-majetki-dlja-jermaka-chernishova-ta-vovi.html' },
    },
    {
      title: 'Вова',
      stamp: 'Вову не встановлено',
      text: 'На плівці згадують якогось Вову. Хто це, офіційно не встановлено.',
      source: { name: 'УНІАН', date: '27.11.2026', url: 'https://www.unian.ua/politics/vova-iz-plivok-mindicha-zelenskiy-vidpoviv-chi-znaye-vin-hto-ce-13573407.html' },
    },
    {
      title: 'Р0: спільне спа',
      text: 'П’ята будівля мала бути для всіх сусідів одразу: спа, басейн, спортзал.',
      source: { name: 'ZN.ua', date: '12.05.2026', url: 'https://zn.ua/ukr/anticorruption/sprava-dinastiji-jak-hroshi-enerhoatoma-peretvorjuvalisja-na-majetki-dlja-jermaka-chernishova-ta-vovi.html' },
    },
  ],
  carthage: [
    {
      title: 'П’ятдесят два офіси',
      text: 'Під дахом працювали щонайменше 52 шахрайські кол-центри і 2700 людей.',
      source: LB('05.11.2026', 'society/2026/11/05/778854_operatsiya_karfagen.html'),
    },
    {
      title: 'Дах у прокуратурі',
      text: 'Дах, вважає слідство, тримав посадовець Офісу генпрокурора. Той, хто мав би ці кол-центри закривати.',
      source: SLOVO('05.09.2026', '2026/09/05/novyna/bezpeka/operacziya-karfahen-nabu-rozkrylo-detali-kryshuvannya-kol-centriv-ofisi-henprokurora'),
    },
    {
      title: 'Дах іще вищий',
      text: 'Під Новий рік оголосили нові підозри. Дах виявився багатоповерховим.',
      source: { name: 'Громадське радіо', date: '25.12.2026', url: 'https://hromadske.radio/news/2026/12/25/operatsiia-karfahen-nabu-ta-sap-povidomyly-pro-novi-pidozry' },
    },
  ],
  himprom: [
    {
      title: 'Сусіди по даху',
      text: 'Ватажок наркосиндикату, каже детектив НАБУ, хотів домовитися з оточенням міністра.',
      source: KYIV_POST('06.11.2026', 89301),
    },
  ],
};

/** «Хімпром» стучится сам. Без жертв в шутках: в деле есть пытки. */
export const HIMPROM_CARD: Card = {
  title: '«Хімпром» стукає',
  text: 'Наркосиндикат проситься під ваш дах. Платить одразу, питань не любить.',
  source: KYIV_POST('06.11.2026', 89301),
};

/** Мелкие папки: кто-то подсовывает их под шлагбаум. */
export const PETTY_CARDS: Record<PettyId, Card> = {
  eggs: {
    title: 'Яйця по 17',
    text: 'Яйця для армії по 17 гривень за штуку. Справу на 733 мільйони передали до суду.',
    source: LB('12.11.2026', 'pravo/2026/11/12/780436_zoloti_yaytsya_minoboroni_sud.html'),
  },
  envelopes: {
    title: 'Голоси в конвертах',
    text: 'П’ятьох депутатів підозрюють: гроші за голосування, від двох до двадцяти тисяч доларів.',
    source: { name: 'Радіо Свобода', date: '29.12.2025', url: 'https://www.radiosvoboda.org/a/news-nabu-khabar-rada-pidozra/33635781.html' },
  },
  city: {
    title: 'Чисте місто',
    text: 'Оборудки з київською землею. Справу передали до суду, місто досі чекає чистоти.',
    source: { name: 'Економічна правда', date: '06.10.2026', url: 'https://epravda.com.ua/biznes/chiste-misto-do-sudu-skeruvali-zemelnu-spravu-komarnickogo-ta-spilnikiv-826302/' },
  },
  villa: {
    title: 'Іспанська вілла',
    text: 'Одеського ексвійськкома судять: Іспанія й Сейшели замість служби.',
    source: SLOVO('11.07.2024', '2024/07/11/novyna/suspilstvo/ispaniya-ta-sejshely-sluzhby-zaversheno-rozsliduvannya-proty-kolyshnoho-odeskoho-vijskkoma'),
  },
  msek: {
    title: 'МСЕК',
    text: 'Очолювала комісію, що дає інвалідність. Судять за незаконне збагачення на 160 мільйонів гривень.',
    source: SLOVO('09.09.2026', '2026/09/09/novyna/polityka/spravu-eksholovy-xmelnyczkoyi-msek-krupy-napravyly-sudu'),
  },
};

/** Рычаги. На карточке всегда контекст: без него первая фраза — известный фейк. */
export const LEVER_CARDS: Record<'pause' | 'law', Card> = {
  pause: {
    title: 'Конституція на паузі',
    text: 'Насправді це казали дипломатам у грудні 2022-го: під час війни в них немає вихідних. Вирізаний шматок розлетівся як фейк про скасування Конституції.',
    source: { name: 'Європейська правда', date: '23.12.2022', url: 'https://www.eurointegration.com.ua/news/2022/12/23/7153024/' },
  },
  law: {
    title: 'Ліквідація НАБУ і САП',
    text: 'Так у народі звали закон 12414. Він не ліквідував, а забирав незалежність. Підписали 22 липня 2025-го, люди вийшли з картонками, за дев’ять днів усе повернули.',
    source: KYIV_POST('31.07.2025', 57313),
  },
};
