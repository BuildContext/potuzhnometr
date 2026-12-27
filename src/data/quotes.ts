// «Було чи вигадали?»: короткие утверждения, половина настоящих, половину придумали мы.
// Настоящие — пересказ своими словами, не дословная цитата, и у каждого есть источник.
// Кто это был, игра говорит только после ответа. Источники проверены 27.12.2026.
import type { Source } from './cards.ts';

export interface Question {
  /** По нему сохраняется, что уже спрашивали. Не менять. */
  id: string;
  text: string;
  /** Правда: кто, когда и чем кончилось. Нет source — это придумали мы. */
  about?: string;
  source?: Source;
}

const ARMY = (date: string, path: string): Source => ({ name: 'АрміяInform', date, url: `https://armyinform.com.ua/${path}` });
const UP = (date: string, path: string): Source => ({ name: 'Українська правда', date, url: `https://www.pravda.com.ua/news/${path}` });

export const QUESTIONS: Question[] = [
  {
    id: 'tank',
    text: 'Захоплений ворожий танк не треба вписувати в декларацію.',
    about: 'Так на початку вторгнення пояснили в НАЗК.',
    source: ARMY('01.03.2022', '2022/03/01/deklaruvaty-zahopleni-rosijski-tanky-ta-inshu-tehniku-ne-potribno/'),
  },
  {
    id: 'helmets',
    text: 'Просили зброю. Пообіцяли п’ять тисяч шоломів.',
    about: 'Німеччина, за місяць до вторгнення. Зброя була вже потім.',
    source: UP('26.01.2022', '2022/01/26/7321773/'),
  },
  {
    id: 'jar',
    text: 'Ворожий дрон збили банкою помідорів.',
    about: 'Киянка. Журналісти уточнили: помідори були зі сливами.',
    source: { name: 'LB.ua', date: '07.03.2022', url: 'https://lb.ua/society/2022/03/07/508428_zmi_znayshli_kiyanku_yaka_zbila_vorozhiy.html' },
  },
  {
    id: 'yalta',
    text: 'Посадовець пообіцяв за пів року дати інтерв’ю з набережної Ялти.',
    about: 'Михайло Подоляк, листопад 2022-го.',
    source: { name: 'Фокус', date: '28.11.2022', url: 'https://focus.ua/uk/voennye-novosti/538750-poedu-na-naberezhnuyu-yalty-podolyak-poobeschchal-dat-intervyu-iz-kryma-cherez-polgoda-video' },
  },
  {
    id: 'may',
    text: 'Навесні 2022-го війну обіцяли закінчити до початку травня.',
    about: 'Олексій Арестович, тоді радник Офісу президента.',
    source: { name: 'Global News, Reuters', date: '14.03.2022', url: 'https://globalnews.ca/news/8683135/ukraine-russia-invasion-may-end/' },
  },
  {
    id: 'beavers',
    text: 'Кордон із Білоруссю допомагають боронити бобри.',
    about: 'Їхні греблі заболотили місцевість. Військові не проти.',
    source: { name: 'Business Insider', date: '13.01.2023', url: 'https://ca.news.yahoo.com/ukraine-credits-local-beavers-unwittingly-113757702.html' },
  },
  {
    id: 'suit',
    text: 'Через суперечку, чи був це костюм, у ставках крутилися 237 мільйонів доларів.',
    about: 'Сайт ставок Polymarket вирішив: не костюм.',
    source: { name: 'Decrypt', date: '09.07.2025', url: 'https://decrypt.co/329210' },
  },
  {
    id: 'goodwill',
    text: 'Собака отримав від ЮНІСЕФ титул «Пес доброї волі».',
    about: 'Патрон. Той самий, що тут на розминці.',
    source: { name: 'ЮНІСЕФ', date: '20.11.2022', url: 'https://www.unicef.org/ukraine/press-releases/world-childrens-day-unicef-and-ukraines-childrens-favorite-dog-patron-signed' },
  },
  {
    id: 'ghost',
    text: 'Найвідоміший ас війни виявився збірним образом.',
    about: '«Привид Києва». Так пояснили Повітряні сили.',
    source: { name: 'Главком', date: '30.04.2022', url: 'https://glavcom.ua/news/povitryani-sili-rozkrili-tajemnicyu-privida-kijeva-pislya-statti-u-the-times-842171.html' },
  },
  {
    id: 'shells',
    text: 'Пообіцяли мільйон снарядів за рік. До строку встигали половину.',
    about: 'Євросоюз. Решту довозили вже після строку.',
    source: UP('31.01.2024', '2024/01/31/7439779/'),
  },
  {
    id: 'fine',
    text: 'Штраф від ТЦК можна сплатити в застосунку зі знижкою 50%.',
    about: '«Резерв+», літо 2025-го.',
    source: ARMY('30.06.2025', '2025/06/30/znyzhka-50-dlya-uhylyantiv-u-rezerv-mozhna-bude-splatyty-shtraf-ne-vyhodyachy-z-domu/'),
  },
  {
    id: 'satellite',
    text: 'Збирали на «Байрактари», а взяли супутник.',
    about: 'Фонд Притули. Потім уточнили: не купили, а орендували.',
    source: { name: 'Радіо Свобода', date: '19.08.2022', url: 'https://www.radiosvoboda.org/a/news-fond-prytuly-suputnyk/31996081.html' },
  },
  {
    id: 'hush',
    text: 'Міністерство випустило відео про те, що плани люблять тишу.',
    about: 'Міноборони, перед контрнаступом 2023-го.',
    source: ARMY('04.06.2023', '2023/06/04/plany-lyublyat-tyshu-minoborony-ne-ogoloshuvatyme-pro-pochatok-kontrnastupu/'),
  },
  {
    id: 'stamp',
    text: 'Марка з ворожим кораблем вийшла за день до влучання в крейсер «Москва».',
    about: 'Укрпошта, 12 квітня 2022-го. Крейсер підбили 13-го.',
    source: { name: 'Укрінформ', date: '22.04.2022', url: 'https://www.ukrinform.ua/rubric-uarazom/3464952-ukrposta-vipustit-prodovzenna-serii-marok-z-korablem.html' },
  },
  {
    id: 'skywalker',
    text: 'Про відбій тривоги в застосунку каже голос Люка Скайвокера.',
    about: 'Марк Гемілл озвучив англійську версію «Повітряної тривоги».',
    source: { name: 'CBC', date: '03.2023', url: 'https://www.cbc.ca/lite/story/1.6793154' },
  },
  {
    id: 'calmvoice',
    text: 'Відбій тривоги можна було слухати голосом Арестовича.',
    about: 'Оновлення «Повітряної тривоги» для Android.',
    source: { name: 'Ajax Systems', date: '2022', url: 'https://ajax.systems/ua/blog/air-alert-2-5/' },
  },
  {
    id: 'trains',
    text: 'Кожному пообіцяли три тисячі кілометрів потягом безкоштовно.',
    about: 'Володимир Зеленський, програма «УЗ-3000».',
    source: { name: 'Слово і діло', date: '01.11.2025', url: 'https://www.slovoidilo.ua/2025/11/01/novyna/suspilstvo/kozhen-ukrayinecz-otrymaye-3-tysyachi-km-bezkoshtovnyx-poyizdok-poyizdamy-ukrzaliznyczi-zelenskyj' },
  },
  {
    id: 'trust',
    text: 'З усіх джерел новин українці найменше довіряють телемарафону.',
    about: 'Опитування, вересень 2025-го.',
    source: { name: 'ZAXID.NET', date: '02.09.2025', url: 'https://zaxid.net/ukrayintsi_naymenshe_doviryayut_telemarafonu_sered_dzherel_informatsiyi_opituvannya_n1618262' },
  },
  {
    id: 'oneterm',
    text: 'Кандидат у президенти казав, що хоче лише один термін.',
    about: 'Володимир Зеленський, березень 2019-го.',
    source: { name: 'Інтерфакс-Україна', date: '21.03.2019', url: 'https://interfax.com.ua/news/political/574513.html' },
  },
  {
    id: 'daysoff',
    text: 'Дипломатам пояснили: під час війни вихідних у них немає.',
    about: 'Володимир Зеленський. Звідси й вирвали «Конституцію на паузі».',
    source: { name: 'Європейська правда', date: '23.12.2022', url: 'https://www.eurointegration.com.ua/news/2022/12/23/7153024/' },
  },
  {
    id: 'cardboard',
    text: 'На протест кликали з картонками від коробок.',
    about: 'Липень 2025-го, закон про НАБУ і САП. За дев’ять днів усе повернули.',
    source: UP('22.07.2025', '2025/07/22/7522951/'),
  },

  { id: 'x-summertime', text: 'Стрілочки на мапах перевели на літній час.' },
  { id: 'x-week', text: 'Неділю в прогнозах офіційно прирівняли до двадцяти днів.' },
  { id: 'x-pause', text: 'Паузу у вечірньому зверненні поставили на баланс.' },
  { id: 'x-monument', text: 'Повістку вручили пам’ятнику. Він розписався.' },
  { id: 'x-unit', text: 'Слово «потужно» внесли до системи мір і ваг.' },
  { id: 'x-station', text: 'У розкладі потягів з’явилася станція «Скоро».' },
  { id: 'x-letter', text: 'Глибоке занепокоєння тепер надсилають рекомендованим листом.' },
  { id: 'x-expert', text: 'Експерта в студії тиждень підміняв його запис.' },
  { id: 'x-licence', text: 'Бус ТЦК склав іспит і отримав права.' },
  { id: 'x-note', text: 'Довідку про довідку скасували іншою довідкою.' },
  { id: 'x-keys', text: 'Ключі від танків оформили окремим пакетом допомоги.' },
  { id: 'x-upside', text: 'Мапу в студії перевернули, щоб стрілочки йшли вгору.' },
  { id: 'x-tax', text: 'Прогнози, довші за три тижні, обклали податком.' },
  { id: 'x-generator', text: 'Генератор отримав подяку за участь у нараді.' },
  { id: 'x-silence', text: 'Тишу перед контрнаступом замовили через тендер.' },
  { id: 'x-chair', text: 'Третє крісло в студії виявилося народним депутатом.' },
  { id: 'x-carpet', text: 'Червону доріжку для візиту видали в кредит.' },
  { id: 'x-calculator', text: 'Калькулятор із гучної справи попросив адвоката.' },
];
