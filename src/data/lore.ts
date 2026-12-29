// «Звідки це?»: подпись к вещи, её показывает нажатие. Здесь факты, поэтому у каждой подписи источник, как у карточек дел.
// Пересказ наш. Страницы открыты 29.12.2026. Какая вещь что рассказывает, решает поле lore в data/decor.ts.
import type { Source } from './cards.ts';
import type { PodiumName } from './podiums.ts';

export interface Lore {
  title: string;
  text: string;
  source: Source;
}

const page = (name: string, root: string) => (date: string, path: string | number): Source => ({ name, date, url: `${root}${path}` });
const UNICEF = page('ЮНІСЕФ', 'https://www.unicef.org/ukraine/stories/');
const UP = page('Українська правда', 'https://www.pravda.com.ua/news/');
const LIFE = page('УП. Життя', 'https://life.pravda.com.ua/society/');
const KYIV_POST = page('Kyiv Post', 'https://www.kyivpost.com/uk/post/');
const MOD = page('Міноборони', 'https://mod.gov.ua/news/');
const RS = page('Радіо Свобода', 'https://www.radiosvoboda.org/a/');
const INTERFAX = page('Інтерфакс-Україна', 'https://interfax.com.ua/news/general/');
const LB = page('LB.ua', 'https://lb.ua/news/');

export const LORE = {
  /* ---------- Патрон ---------- */
  mines: {
    title: 'Побачив? Не чіпай',
    text: 'Не підходь, не торкайся, телефонуй 101. Цього Патрон учить дітей у серії відео, і це вже не жарт.',
    source: UNICEF('18.07.2022', 'patron-dsns-movies'),
  },
  cheese: {
    title: 'Працює за сир',
    text: 'До служби Патрон бігав за палицею, займався з кінологом і ласував сиром. Так написав про нього ЮНІСЕФ.',
    source: UNICEF('07.01.2023', 'dog-teaches-children-mine-safety'),
  },

  sapper: {
    title: 'Понад двісті знахідок',
    text: 'Стільки боєприпасів, що не вибухнули, на рахунку Патрона з лютого до травня 2022-го. Штаб він собі заробив.',
    source: { name: 'NPR', date: '09.05.2022', url: 'https://whyy.org/npr-story/patron-the-bomb-sniffing-dog-cements-his-hero-status-with-a-presidential-medal/' },
  },
  awards: {
    title: 'Пальмовий пес',
    text: 'Канни, травень 2022-го. Патрону дали відзнаку PalmDogManitarian за дружбу людей і собак. Решта на дошці теж не вигадка.',
    source: INTERFAX('27.05.2022', '835346.html'),
  },
  vote: {
    title: 'Рейтинг довіри',
    text: 'Група «Рейтинг», грудень 2026-го: Залужному довіряють 63%, Зеленському 60%. Про пса, як завжди, не спитали.',
    source: { name: 'Укрінформ', date: '21.12.2026', url: 'https://ukrinform.ua/rubric-polytics/4197454-za-kogo-ukrainci-progolosuvali-b-na-prezidentskih-viborah.html' },
  },

  /* ---------- Арестович ---------- */
  weeks: {
    title: 'Ще два-три тижні',
    text: 'Квітень 2022-го, Арестович: активна фаза війни закінчиться не пізніше, ніж за два-три тижні. Стрілка досі росте.',
    source: { name: 'Главред', date: '24.04.2022', url: 'https://glavred.net/war/putinskoy-armii-nechem-nastupat-arestovich-nazval-sroki-zaversheniya-aktivnoy-fazy-voyny-v-ukraine-10366467.html' },
  },
  stream: {
    title: '774 мільйони переглядів',
    text: 'Стільки набрав YouTube-канал Арестовича до жовтня 2024-го. Радником він тоді вже давно не був.',
    source: { name: 'Слово і діло', date: '24.10.2024', url: 'https://www.slovoidilo.ua/2024/10/24/infografika/suspilstvo/najpopulyarnishi-youtube-blohery-yaki-rozpovidayut-pro-vijnu-yak-zminylasya-kilkist-pidpysnykiv' },
  },

  exits: {
    title: '33 бойові виходи',
    text: 'Стільки разів, за власними словами, Арестович ходив за лінію фронту. Ми порахували двері: сходиться.',
    source: { name: 'LB.ua', date: 'досьє', url: 'https://lb.ua/file/person/5087_arestovich_oleksiy_mikolayovich.html' },
  },
  calm: {
    title: 'Головне заспокійливе',
    text: 'Так openDemocracy назвала Арестовича в березні 2022-го: «головне заспокійливе воюючої України». Дозу не вказала.',
    source: { name: 'openDemocracy', date: '30.03.2022', url: 'https://www.opendemocracy.net/ru/kto-takoy-aleksey-arestovich/' },
  },
  horizon: {
    title: 'Кінець квітня',
    text: 'Квітень 2022-го, Арестович: війна може затихнути в кінці квітня — на початку травня. Рік не уточнив.',
    source: { name: 'Слово і діло', date: '05.04.2022', url: 'https://www.slovoidilo.ua/2022/04/05/novyna/bezpeka/arestovych-rozpoviv-koly-mozhe-zakinchytysya-vijna-ukrayini' },
  },

  /* ---------- Зеленський ---------- */
  nightly: {
    title: 'Сто вечорів',
    text: 'За перші сто днів вторгнення Зеленський записав сто вечірніх звернень. Жодного вихідного.',
    source: { name: 'AP, CBC', date: '04.06.2022', url: 'https://www.cbc.ca/lite/story/1.6477616' },
  },
  potuzhno: {
    title: 'Потужно',
    text: 'Мем у TikTok повторював це слово голосом Зеленського. «Телеграф» порадив не зловживати: є ще «могутньо» і «грандіозно».',
    source: { name: 'Телеграф', date: '15.09.2024', url: 'https://news.telegraf.com.ua/ukr/ukraina/2024-09-15/5871514-tse-ne-zavzhdi-mozhe-buti-potuzhno-yak-pravilno-vzhivati-ulyublene-slovo-zelenskogo' },
  },
  medal: {
    title: 'Медаль від президента',
    text: 'Травень 2022-го. Патрон гавкав, а прем’єр Канади жартома шукав для нього ласощі в кишенях.',
    source: { name: 'NPR', date: '09.05.2022', url: 'https://whyy.org/npr-story/patron-the-bomb-sniffing-dog-cements-his-hero-status-with-a-presidential-medal/' },
  },

  suit: {
    title: 'Костюм після війни',
    text: 'Так Зеленський відповів у Білому домі на запитання, чому він без костюма. Поло на кожен день уже є.',
    source: { name: 'Kyiv Independent', date: '05.03.2025', url: 'https://kyivindependent.com/why-doesnt-zelensky-wear-a-suit/' },
  },
  flamingo: {
    title: 'Де гніздяться ракети',
    text: 'Листопад 2026-го. Після ударів «Фламінго» й «Нептунів» дорога Керченського мосту впала в море. Фламінго шукає новий міст.',
    source: { name: 'Українська правда', date: '28.12.2026', url: 'https://www.pravda.com.ua/articles/2026/12/28/8069662/' },
  },
  meeting: {
    title: 'Зі Шреком теж',
    text: 'Липень 2026-го. Звіти про зустрічі президента стали мемом: на місце гостей садили мультгероїв. Зміст не постраждав.',
    source: { name: 'ZN.ua', date: '23.07.2026', url: 'https://zn.ua/ukr/UKRAINE/proviv-zmistovnu-zustrich-zi-shrekom-serija-ofitsijnikh-foto-zelenskoho-stala-mem-trendom-tizhnja.html' },
  },
  parade: {
    title: 'Дозвіл видано',
    text: 'Указ № 374/2026 дозволив парад у Москві 9 травня й на цей час виключив Червону площу з плану застосування зброї.',
    source: { name: 'Мілітарний', date: '08.05.2026', url: 'https://militarnyi.com/uk/news/ukrayina-dozvolyt-putinu-parad-v-obmin-1000/' },
  },
  cards: {
    title: 'Немає карт?',
    text: 'Лютий 2025-го, Овальний кабінет. «У вас немає карт», — сказав Трамп Зеленському. Рукав він не перевірив.',
    source: LB('28.02.2025', '2025/02/28/663209_zelenskiy_vstupiv_superechku_z.html'),
  },

  /* ---------- телемарафон ---------- */
  trust: {
    title: 'Єдина новина',
    text: 'На початку 2024-го телемарафону довіряли 36% українців, не довіряли 47%. Решта, мабуть, перемкнула.',
    source: KYIV_POST('19.02.2024', 28273),
  },
  channel: {
    title: 'Вийшла й повернулася',
    text: 'З січня 2026-го канал «Рада» марафон уже не робив, лише показував. У травні покликали назад, з новим підрядником.',
    source: { name: 'Forbes', date: '05.05.2026', url: 'https://forbes.ua/news/telekanal-rada-povernetsya-v-telemarafon-z-novim-pidryadnikom-05052026-38575' },
  },
  guests: {
    title: 'Хто сидить у кріслах',
    text: 'У лютому 2026-го 96% політиків у марафоні були від влади. Опозиції дісталося 4%.',
    source: { name: 'Детектор медіа', date: '22.04.2026', url: 'https://en.detector.media/post/the-faces-of-the-united-news-marathon-and-suspilne-who-spoke-the-most-in-february-2026' },
  },
  adviser: {
    title: 'Колишній радник',
    text: 'У січні 2023-го Арестович пішов з посади позаштатного радника Офісу президента. А крісло лишилося.',
    source: UP('17.01.2023', '2023/01/17/7385243/'),
  },
  satellite: {
    title: 'Здача зі збору',
    text: 'Зібрали 600 мільйонів на «Байрактари», а виробник віддав їх безкоштовно. Тоді взяли супутник.',
    source: RS('19.08.2022', 'news-fond-prytuly-suputnyk/31996081.html'),
  },

  poll: {
    title: 'Дивлячись як тримати',
    text: 'Травень 2022-го: марафону довіряли 69% українців. Лютий 2024-го: 36%. Перевернули графік, і все зростає.',
    source: INTERFAX('19.02.2024', '968129.html'),
  },
  noodles: {
    title: 'Порція на рік',
    text: 'На марафон у 2026-му заклали майже 740 мільйонів гривень. Вуха в глядача свої.',
    source: LB('30.12.2025', '2025/12/30/714260_noviy_rik_z_marafonom.html'),
  },

  /* ---------- ТЦК ---------- */
  bus: {
    title: 'Слово року',
    text: 'Словом 2024 року словник «Мислово» назвав «бусифікацію». Сам бус від коментарів відмовився.',
    source: LIFE('07.01.2025', 'slovnik-mislovo-ogolosiv-slovo-2024-roku-305767/'),
  },
  choose: {
    title: 'Обери сам',
    text: 'Реклама Міноборони «Будь собою», 2024-й: вакансію в армії можна обрати самому. Наш білборд теж так починав.',
    source: MOD('12.06.2024', 'bud-soboyu-doluchajsya-do-armii'),
  },
  camera: {
    title: 'Усміхнися',
    text: 'З 1 вересня 2025-го працівники ТЦК мусять носити бодікамеру й знімати, як перевіряють документи.',
    source: MOD('07.08.2025', 'minoboroni-zobov-yazalo-praczivnikiv-t-cz-k-ta-sp-zdijsnyuvati-videofiksacziyu-pid-chas-perevirki-dokumentiv'),
  },
  support: {
    title: 'ТЦК та що?',
    text: 'Та СП: соціальної підтримки. У повній назві вона є завжди, а на вивісці її ще треба прокачати.',
    source: MOD('07.08.2025', 'minoboroni-zobov-yazalo-praczivnikiv-t-cz-k-ta-sp-zdijsnyuvati-videofiksacziyu-pid-chas-perevirki-dokumentiv'),
  },

  discount: {
    title: 'Акція: мінус 50%',
    text: 'Штраф за порушення військового обліку в «Резерв+» пообіцяли за пів ціни, якщо сплатити за 20 днів.',
    source: MOD('15.04.2025', 'u-rezerv-mozhna-bude-oplatiti-shtraf-za-porushennya-vijskovogo-obliku-z-50-znizhkoyu'),
  },
  concert: {
    title: 'Вийшли не всі',
    text: 'Жовтень 2024-го, Київ. Після концерту «Океану Ельзи» біля Палацу спорту ТЦК перевіряв документи. У квитку про це не писали.',
    source: RS('13.10.2024', 'news-ttsk-kyyiv-kontsert-okean-elzy/33157094.html'),
  },
  reserve: {
    title: 'Відстрочка в телефоні',
    text: 'Листопад 2024-го: за перші дні в «Резерв+» оформили сто тисяч відстрочок. Застосунок досі на зв’язку.',
    source: MOD('11.11.2024', 'cherez-rezerv-vzhe-100-000-ukrayincziv-ponovili-ta-otrimali-vidstrochki-vid-mobilizacziyi-katerina-chernogorenko'),
  },
  fit: {
    title: 'Або так, або ніяк',
    text: 'З 4 травня 2024-го «обмежено придатних» немає: лише придатний або непридатний. Табуретка пройшла.',
    source: UP('03.05.2024', '2024/05/3/7454107/'),
  },
  cake: {
    title: 'З днем народження',
    text: 'Закон про повістки з 25 років чекав на підпис президента з червня 2023-го. Дочекався у квітні 2024-го.',
    source: KYIV_POST('02.04.2024', 30485),
  },

  /* ---------- партнёры ---------- */
  helmets: {
    title: 'П’ять тисяч шоломів',
    text: 'Їх Німеччина пообіцяла за місяць до вторгнення. Летальну зброю тоді ще не давала.',
    source: UP('26.01.2022', '2022/01/26/7321773/'),
  },
  shells: {
    title: 'Мільйон снарядів',
    text: 'Євросоюз обіцяв їх до березня 2024-го. До строку встигав трохи більше половини.',
    source: UP('31.01.2024', '2024/01/31/7439779/'),
  },
  frozen: {
    title: 'Заморожено без строку',
    text: '210 мільярдів євро російських активів ЄС заморожував на пів року й щоразу продовжував. З грудня 2025-го — безстроково.',
    source: KYIV_POST('12.12.2025', 66091),
  },
  jet: {
    title: 'Прийде в коробці',
    text: 'Перші «Гріпени» Україна чекає в січні або лютому 2027-го, шістнадцять нових — з 2029-го. Викрутка вже є.',
    source: { name: 'Мілітарний', date: '11.11.2026', url: 'https://militarnyi.com/en/news/zelenskyy-ukraine-expects-first-gripen-fighter-jets-in-january-february/' },
  },
  packages: {
    title: 'Пакет номер 22',
    text: 'Двадцять другий пакет санкцій проти Росії Євросоюз ухвалив у грудні 2026-го. Пакет для пакетів ще тримається.',
    source: { name: 'Європейська правда', date: '17.12.2026', url: 'https://www.eurointegration.com.ua/news/2026/12/17/7252352/' },
  },
  thanks: {
    title: 'Дякую. 33 рази',
    text: 'Щонайменше стільки Зеленський дякував Америці, порахував CNN. Рахувати взялися, коли йому сказали, що він мало дякує.',
    source: KYIV_POST('01.03.2025', 48087),
  },
  nato: {
    title: 'Талон № 33',
    text: 'В Альянсі 32 країни. Генсек Рютте у квітні 2026-го: найближчим часом вступ України не вирішать. Стілець уже видали.',
    source: { name: 'Главред', date: '09.04.2026', url: 'https://glavred.net/world/ukraina-v-nato-ryutte-sdelal-skepticheskoe-zayavlenie-o-shansah-na-vstuplenie-10755548.html' },
  },
  frame: {
    title: 'Двадцять пунктів',
    text: 'Січень 2026-го, Сибіга: рамкову угоду підпишуть Україна і США, потім США і Росія. Європа поруч, але без підпису.',
    source: { name: 'Гордон', date: '27.01.2026', url: 'https://gordonua.com/ukr/news/war/bez-pidpisu-jevropi-sibiha-pojasniv-mekhanizm-ukladennja-mirnoji-uhodi-shchodo-ukrajini-1771836.html' },
  },

  /* ---------- Міндіч: лише «за версією слідства» ---------- */
  laundry: {
    title: 'Скільки влізе',
    text: 'За підрахунками НАБУ, через так звану «пральню» пройшло близько 100 мільйонів доларів. Вироку Міндічу немає.',
    source: KYIV_POST('11.11.2025', 64053),
  },
  wash: {
    title: 'Делікатне прання',
    text: 'За даними НАБУ, гроші відмивали в окремому офісі в центрі Києва й вели там «чорну бухгалтерію». Вироків немає.',
    source: KYIV_POST('10.11.2025', 63979),
  },
  bank: {
    title: 'Три дахи',
    text: '52 шахрайські кол-центри. «Дахом» для них, за даними слідства, були люди із СБУ, прокуратури й поліції. Вироків немає.',
    source: RS('04.11.2026', 'skhemy-plivky-nabu-sprava-karfahen/33890846.html'),
  },
  dynasty: {
    title: 'Р0, Р1, Р2, Р3, R4',
    text: 'За версією слідства, цими кодами в «Династії» ховали власників будинків. Вироків немає.',
    source: { name: 'ZN.ua', date: '12.05.2026', url: 'https://zn.ua/ukr/anticorruption/sprava-dinastiji-jak-hroshi-enerhoatoma-peretvorjuvalisja-na-majetki-dlja-jermaka-chernishova-ta-vovi.html' },
  },
  late: {
    title: 'Бус запізнився',
    text: 'Міндіч перетнув кордон 10 листопада 2025-го о 2:09 ночі. З обшуком прийшли через чотири з половиною години.',
    source: UP('12.11.2025', '2025/11/12/8007057/'),
  },
  gates: {
    title: 'Від 10 до 15%',
    text: 'Стільки, за даними НАБУ, контрагенти «Енергоатому» мали відкочувати з контрактів. Схему звали «шлагбаум». Вироків немає.',
    source: KYIV_POST('29.04.2026', 74984),
  },
  saw: {
    title: 'Тирса на 9,7 мільярда',
    text: 'На стільки гривень порушень знайшли держаудитори по всій країні за 2025 рік. Відшкодували 3,4 мільярда. Решта, мабуть, тирса.',
    source: { name: 'Слово і діло', date: '25.06.2026', url: 'https://slovoidilo.ua/2026/06/25/infografika/finansy/kontrol-byudzhetnymy-hroshyma-audytsluzhba-vyyavyla-najbilshi-zbytky' },
  },
  oracle: {
    title: 'Феншуй для посад',
    text: 'За словами прокурорки САП, ексголова Офісу президента радився про посади з астрологинею. Сам він каже: з ворожками не знався.',
    source: { name: 'Гордон', date: '13.05.2026', url: 'https://gordonua.com/ukr/section-politics/news-astrolohynya-hadalka-yermaka-i-kadrovi-rishennya-zmi-zyasuvaly-khto-taka-veronika-fenshuy-ofis-13-05-2026.html' },
  },

  /* ---------- кордони 91 ---------- */
  watermelon: {
    title: 'Кавун із Херсона',
    text: 'Літо 2022-го: з окупації його везли вісім днів, 900 кілометрів замість 170. На аукціоні він дав армії 2000 гривень.',
    source: LIFE('28.08.2022', '2022/08/28/250204/'),
  },
  ticket: {
    title: 'Квиток до перемоги',
    text: 'У листопаді 2022-го Укрзалізниця продавала квитки до Маріуполя, Донецька, Луганська й Сімферополя. Поїзд буде після деокупації.',
    source: RS('13.11.2022', 'news-ukrzaliznytsya-kvytok-potyah-mariupol-kherson/32128708.html'),
  },
  tank: {
    title: 'Без декларації',
    text: 'На початку вторгнення НАЗК пояснило: захоплений ворожий танк у декларацію вписувати не треба.',
    source: { name: 'АрміяInform', date: '01.03.2022', url: 'https://armyinform.com.ua/2022/03/01/deklaruvaty-zahopleni-rosijski-tanky-ta-inshu-tehniku-ne-potribno/' },
  },
  beavers: {
    title: 'Союзники без пакета',
    text: 'Боброві греблі заболотили кордон із Білоруссю, і пройти там важко. Про гроші бобри не питали.',
    source: { name: 'Business Insider', date: '13.01.2023', url: 'https://ca.news.yahoo.com/ukraine-credits-local-beavers-unwittingly-113757702.html' },
  },
  ship: {
    title: 'Об’єкт № 2064',
    text: 'Так записали крейсер «Москва» в реєстрі підводної культурної спадщини. Піднімати не збиралися, та трактористам не сказали.',
    source: { name: 'УП. Життя', date: '22.04.2022', url: 'https://life.pravda.com.ua/culture/2022/04/22/248355/' },
  },
  bridge: {
    title: 'Самовивіз',
    text: 'Листопад 2026-го: українські ракети обвалили в море автомобільну частину Керченського мосту. Шматок забрали трактором.',
    source: { name: 'Українська правда', date: '28.12.2026', url: 'https://www.pravda.com.ua/articles/2026/12/28/8069662/' },
  },
  cotton: {
    title: 'Не палити',
    text: 'Серпень 2022-го, вибухи на аеродромі в Криму. Причини Міноборони не знало, зате нагадало: курити можна не всюди.',
    source: RS('09.08.2022', 'news-minoborony-ukrainy-pro-vybuhy-v-krymu/31980732.html'),
  },
  concrete: {
    title: 'Залізобетон і тюльпани',
    text: 'Травень 2022-го. Харків обстрілюють, шибки в Держпромі вибиті, а перед ним комунальники висадили ціле море тюльпанів.',
    source: { name: 'The Ferret', date: '18.05.2022', url: 'https://www.theferret.scot/kharkiv-in-pictures-inside/' },
  },
  cherries: {
    title: 'Ягода з документами',
    text: '«Мелітопольська черешня» записана за Україною з 2020-го. Росія зареєструвала її собі у 2024-му. Кісточку не віддамо.',
    source: RS('24.06.2025', 'ty-iak-melitopolska-chereshnya-festyval/33453320.html'),
  },
  raccoon: {
    title: 'Єнот їде додому',
    text: 'Листопад 2022-го. Окупанти тікали з Херсона й прихопили єнота з міні-зоопарку. У мемах його міняли на десятьох полонених.',
    source: LIFE('13.11.2022', '2022/11/13/251296/'),
  },
  salt: {
    title: 'Сіль землі',
    text: 'У Соледарі сіль не добувають з квітня 2022-го. Останні 20 тонн продавали по 500 гривень за пачку, на дрони розвідці.',
    source: LIFE('21.02.2023', '2023/02/21/252951/'),
  },
  marmot: {
    title: 'Бабак на гербі',
    text: 'На гербі Луганщини двоє: кінь і степовий бабак. Герб затвердили 1998-го. Відтоді бабак посади не залишав.',
    source: { name: 'Укрінформ', date: '28.03.2021', url: 'https://www.ukrinform.ua/rubric-regions/3213570-babak-simvol-lugansini.html' },
  },
  yalta: {
    title: 'Столик у Ялті',
    text: 'Листопад 2022-го. Радник Подоляк обіцяв за пів року приїхати на набережну Ялти й вийти звідти на зв’язок. Столик тримаємо.',
    source: { name: 'Главред', date: '28.11.2022', url: 'https://glavred.net/ukraine/cherez-6-misyaciv-ya-pojidu-v-yaltu-u-zelenskogo-zrobili-guchnu-zayavu-pro-zvilnennya-krimu-10428818.html' },
  },
} satisfies Record<string, Lore>;

export type LoreId = keyof typeof LORE;

/** Подпись по имени из сохранения. Убрали её из игры — ничего. */
export const loreOf = (id: string): Lore | undefined => (LORE as Record<string, Lore>)[id];

/** Что рассказывает трибуна. У ТЦК её нет. */
export const PODIUM_LORE: Record<PodiumName | 'safe', LoreId> = {
  podium_patron: 'mines',
  podium_arestovych: 'weeks',
  podium_zelensky: 'nightly',
  podium_marathon: 'trust',
  podium_partners: 'helmets',
  safe: 'laundry',
  podium_border: 'watermelon',
};
