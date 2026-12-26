// Рот и веки поверх готовой головы. Нарисованы кодом в координатах исходной картинки 1024×1024,
// цвета взяты с неё же. Появится assets/sprites/<герой>_mouth.png или _lids.png — возьмётся он.
const INK = '#0d0706';

/** Холст частей: у людей общий, у пса шире из-за ушей. Те же числа в tools/sprite.sh и tools/patron.sh. */
const MAN = '288 72 448 880';
const DOG = '225 102 640 880';

const face = (body: string, box = MAN) => {
  const [, , w, h] = box.split(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">`
    + `<g stroke="${INK}" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round" fill="none">${body}</g></svg>`;
};

/** lips — губы целиком, hole — рот внутри, teeth — верхний ряд зубов, tongue — центр языка. */
const mouth = (lips: string, hole: string, teeth: string, tongue: [number, number], color: string) => face(`
  <clipPath id="m"><path d="${hole}"/></clipPath>
  <path d="${lips}" fill="${color}"/>
  <path d="${hole}" fill="#43100f" stroke="none"/>
  <g clip-path="url(#m)" stroke="none"><ellipse cx="${tongue[0]}" cy="${tongue[1]}" rx="23" ry="12" fill="#cf5f55"/><path d="${teeth}" fill="#fffaf2"/></g>
  <path d="${hole}" stroke-width="3.4"/>`);

const eyelids = (skin: string, width: number, eyes: [lid: string, lash: string][]) => eyes.map(([lid, lash]) =>
  `<path d="${lid}" fill="${skin}" stroke="none"/><path d="${lash}" stroke-width="${width}"/>`).join('');
const lids = (skin: string, ...eyes: [lid: string, lash: string][]) => face(eyelids(skin, 4.8, eyes));

/** Пасть пса: челюсть опускается и закрывает собой нарисованную. */
const HOLE = 'M524 423 C545 432 570 438.500 595 438.500 C628 438 648 420 680 397.500 L707 397 C703 432 668 481 612 482 C572 482 541 460 524 423 Z';
const muzzle = face(`
  <clipPath id="m"><path d="${HOLE}"/></clipPath>
  <path d="M546 462 C566 490 590 503 617 503 C664 502 706 456 711 399 L700 399 C694 440 660 480 612 481 C582 481 562 472 546 462 Z" fill="#faf5ec" stroke-width="7"/>
  <path d="M578 489 C606 499 644 493 672 466" stroke="#d3c2b8" stroke-width="6"/>
  <path d="${HOLE}" fill="#43100f" stroke="none"/>
  <g clip-path="url(#m)" stroke="none">
    <path d="M582 496 C580 462 604 447 630 453 C654 445 676 456 676 480 L660 500 Z" fill="#e8837b"/>
    <path d="M630 455 C630 466 627 476 622 486" stroke="#c25c57" stroke-width="4.500"/>
    <path d="M558 430 L566 452 L577 432 Z M650 410 L657 434 L668 402 Z" fill="#fffaf2" stroke="${INK}" stroke-width="3"/>
  </g>
  <path d="${HOLE}" stroke-width="6.500"/>`, DOG);

export const FACES: Record<string, string> = {
  patron_mouth: muzzle,
  // Закрытые глаза пса — дугой вверх: он ими улыбается.
  patron_lids: face(eyelids('#c87334', 6.5, [
    ['M441 322 C440 298 453 271.500 473 271 C491 271 506 289 515 300 C506 315 489 330 466 330 C454 330 446 327 441 322 Z', 'M447 312 C457 293 492 292 506 309'],
    ['M606.500 226 C607 208 616 198.500 628 198.500 C643 198.500 653 212 653 228 C653 242 642 252 630 252 C619 252 612.500 252 611 247 C608 240 606.500 233 606.500 226 Z', 'M613 235 C619 219 640 218 647 232'],
  ]), DOG),
  arestovych_mouth: mouth(
    'M461 520 C474 513 487 512 499 516 C512 511 535 510 551 508 C551 534 538 559 507 561 C479 560 465 543 461 520 Z',
    'M469 523 C482 519 491 519 499 522 C512 517 529 516 543 514 C540 534 528 551 506 553 C486 552 474 540 469 523 Z',
    'M466 517 L546 508 L540 526 C520 531 492 534 474 534 Z', [507, 553], '#d58a75'),
  arestovych_lids: lids('#f2ab8d',
    ['M396 408 C402 396 414 386.500 428 386 C444 386 455 397 461 407 C453 414 440 419 426 419.500 C412 419 403 414 396 408 Z', 'M398 407 C408 418 442 421 460 407'],
    ['M515 401 C523 386 540 373.500 557 373 C571 373.500 581 381 589 389 C581 399 566 406 549 406.500 C536 406.500 524 405 515 401 Z', 'M517 401 C532 409 568 408 587 389']),
  zelensky_mouth: mouth(
    'M463 521 C474 513 486 512 499 516 C512 512 534 515 551 514 C547 541 534 565 503 566 C478 565 466 545 463 521 Z',
    'M471 525 C484 519 492 520 499 522 C512 518 528 520 541 519 C536 539 526 556 503 558 C484 557 474 542 471 525 Z',
    'M468 519 L545 512 L538 529 C520 534 492 535 474 534 Z', [505, 557], '#c4695c'),
  zelensky_lids: lids('#ee9b78',
    ['M399 404 C403 396 413 392.500 428 392.500 C445 393.500 456 398 463.500 406 C455 416 442 422 429 421.500 C411 421 401 413 399 404 Z', 'M402 405 C412 420 446 422 462 406'],
    ['M514 398.500 C525 385 540 376.500 556 376.500 C570 377 579 380.500 583.500 385 C585 392 574 402 560 406.500 C545 410 530 406 514 398.500 Z', 'M517 399 C534 411 568 409 582 389']),
};
