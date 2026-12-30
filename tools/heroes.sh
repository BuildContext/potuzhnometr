#!/bin/bash
# Герои из картинок пользователя: ведущая марафону, партнёр, три образа ТЦК и Міндіч.
#   tools/heroes.sh                     все
#   tools/heroes.sh host officer_duo    выбранные: host diplomat officer officer_duo officer_police mindich johnson trump
# Исходники: assets/raw/ref_{marathon,partners,tck_main,tck_duo,tck_police,mindich,johnson,trump}.webp. Координаты — их точки.
# У ведущей, военкома и Міндіча рука уже поднята. У остальных руки опущены и попали бы за трибуну: берём предплечье,
# переворачиваем его кистью вверх и кладём под пальцы предмет. Суставы потом повторяются в styles.css.
# Предметы рисует rsvg-convert (brew install librsvg): встроенный в magick SVG поворачивает в обратную сторону.
set -euo pipefail
cd "$(dirname "$0")/.."
sprites=assets/sprites
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# WebP, а не палитра: на щеках плавные переходы, 255 цветов дали бы полосы.
light=(-strip -quality 90 -define webp:alpha-quality=100 -define webp:method=6)

# start <исходник> <ширина>x<высота> [точки просветов]: белый фон снаружи контура становится прозрачным.
# WALL="x,y …" — перегородка там, где контура нет: без неё заливка протечёт внутрь.
# Край контура полупрозрачен ровно настолько, насколько он светлее чёрного, поэтому белой каймы нет.
# SOFT=1 — контур местами тонкий, и заливка по нему протекает: берём сам белый цвет, а потом подходим вплотную к чёрному.
start() {
  size=$2; local fill=(-draw 'color 0,0 floodfill'); local p; for p in "${@:3}"; do fill+=(-draw "color $p floodfill"); done
  magick "assets/raw/$1.webp" -alpha off "$tmp/src.png"
  magick "$tmp/src.png" -colorspace gray -threshold 30% -type truecolor -fill none -stroke black -strokewidth 3 \
    ${WALL:+-draw "polyline $WALL"} -stroke none -bordercolor white -border 1 -fill red \
    "${fill[@]}" -shave 1x1 -fill black +opaque red -fill white -opaque red "$tmp/out.png"
  if [ -n "${SOFT:-}" ]; then
    local near=(); local i; for i in 1 2 3 4; do near+=(-morphology Dilate Diamond:1 "$tmp/light.png" -compose Multiply -composite); done
    magick "$tmp/src.png" -colorspace gray -threshold 30% "$tmp/light.png"
    magick "$tmp/src.png" -bordercolor white -border 1 -fuzz 5% -fill red "${fill[@]}" -shave 1x1 -fuzz 0 -fill black +opaque red -fill white -opaque red -colorspace gray "${near[@]}" "$tmp/out.png"
  fi
  magick \( "$tmp/src.png" -colorspace gray -level '25%,93%' -negate \) \( "$tmp/out.png" -colorspace gray -negate \) \
    -compose Lighten -composite "$tmp/alpha.png"
  magick "$tmp/src.png" \( -size "$size" xc:'#0b0807' \) \( "$tmp/out.png" -colorspace gray \) -composite \
    "$tmp/alpha.png" -alpha off -compose CopyOpacity -composite "$tmp/cut.png"
}
# shape <имя> <обвод> [вычесть обвод]…   маска части. Без альфы: иначе -negate обнулит и её, и вычитание не сработает.
shape() {
  local cut=(); local p; for p in "${@:3}"; do cut+=(-draw "polygon $p"); done
  magick -size "$size" xc:black -fill white -draw "polygon $2" -fill black ${cut[@]+"${cut[@]}"} -alpha off "$tmp/$1.png"
}
# part <имя> [без маски]   кусок картинки по маске
part() {
  local mask=("$tmp/$1.png"); [ -n "${2:-}" ] && mask=(\( "$tmp/$1.png" \( "$tmp/$2.png" -negate \) -compose Multiply -composite \))
  magick "$tmp/cut.png" \( +clone -alpha extract "${mask[@]}" -compose Multiply -composite \) \
    -alpha off -compose CopyOpacity -composite "$tmp/$1_cut.png"
}
# under <часть> <что сверху> <насколько> [обвод]: цвет продолжается под соседнюю часть, при движении не видно щели.
under() {
  local only=(); [ -n "${4:-}" ] && only=(\( -size "$size" xc:black -fill white -draw "polygon $4" -alpha off \) -compose Multiply -composite)
  magick "$tmp/$1_cut.png" \( +clone -channel RGBA -blur "0x$3" -channel A -level '0,3%' +channel \
    \( +clone -alpha extract \( "$tmp/$2_cut.png" -alpha extract \) -compose Multiply -composite ${only[@]+"${only[@]}"} \) -alpha off -compose CopyOpacity -composite \) \
    -compose DstOver -composite "$tmp/$1_full.png"
}
# weave <часть> <что сверху> <обвод>: как under, но рисунок ткани не размывается. Плитку cloth.png герой готовит сам.
weave() {
  shape weave "$3"
  magick "$tmp/cloth.png" \( "$tmp/weave.png" \( "$tmp/$2_cut.png" -alpha extract \) -compose Multiply -composite \) \
    -alpha off -compose CopyOpacity -composite "$tmp/$1_weave.png"
}
# raise <часть> <сустав> <масштаб> <угол> <куда>: предплечье кистью вверх, под пальцами предмет <часть>_prop.
raise() {
  magick "$tmp/$1_prop.png" \( "$tmp/$1_cut.png" -virtual-pixel transparent -filter Lanczos \
    -distort SRT "$2 $3 $4 $5" \) -compose Over -composite "$tmp/$1_full.png"
}
prop() {
  rsvg-convert -o "$tmp/$1_prop.png" <<<"<svg xmlns='http://www.w3.org/2000/svg' width='${size%x*}' height='${size#*x}'><g stroke='#0d0706' stroke-width='$2' stroke-linejoin='round' stroke-linecap='round' fill='none'>$3</g></svg>"
}
# save <герой> <холст> <часть>=<файл>…
save() {
  local hero=$1 box=$2 pair; shift 2
  for pair in "$@"; do magick "$tmp/${pair#*=}.png" -crop "$box" +repage "${light[@]}" "$sprites/${hero}_${pair%=*}.webp" & done; wait
}
# idle <герой> <масштаб> <середина головы>: весь герой на обычном холсте 448×880, для портрета и финала.
idle() {
  magick "$tmp/arm_full.png" "$tmp/body_full.png" -composite "$tmp/head_cut.png" -composite \
    -virtual-pixel transparent -distort SRT "$3 $2 0 512,340" -crop 448x880+288+72 +repage "${light[@]}" "$sprites/$1_idle.webp"
}
ONE=640x880+192+72

host() {
  start ref_marathon 1024x1024 628,600
  shape head '260,70 765,70 765,500 700,505 649,510.5 633,507.5 630,510 620,526.5 607.5,540 590,553.5 570,567.5 560,578.5 547.5,587.5 532.5,592.5 515,594.5 500,593.5 492.5,592 480,585 470,576 460,571 437.5,558.5 420,545 403,524 400,519 380,518.5 345,500 260,500'
  shape arm '330,550 410,550 440,585 449,574 456.5,580 461,596 465,603 463.5,633 461.5,643 445,690 330,690' '260,70 765,70 765,500 403,524 420,545 437.5,558.5 460,571 440,574 400,540 330,540'
  shape body '260,500 765,500 765,1000 260,1000'
  magick "$tmp/body.png" \( "$tmp/head.png" "$tmp/arm.png" -compose Lighten -composite -negate \) -compose Multiply -composite "$tmp/body.png"
  part head; part arm; part body
  under body head 7 '446,582 446,560 470,550 515,560 560,545 600,515 636,489 653,506 652,520 600,575 515,605'
  under arm body 7 '436,556 500,556 500,646 455,646'; mv "$tmp/arm_full.png" "$tmp/arm_cut.png"
  # Кулак чуть опущен, чтобы микрофон встал под причёской, а не под ней спрятался.
  prop arm 5 "<g transform='translate(378 612) rotate(13)'><path d='M-10 -46 H10 L8 50 H-8 Z' fill='#34383f'/><rect x='-16' y='-52' width='32' height='16' rx='4' fill='#d8452f'/>
    <circle cx='0' cy='-70' r='25' fill='#9aa1a9'/><g stroke='#5a616a' stroke-width='2.500'><path d='M-22 -78 C-8 -72 8 -72 22 -78 M-23 -65 C-8 -59 8 -59 23 -65 M-9 -93 C-15 -78 -15 -61 -9 -47 M9 -93 C15 -78 15 -61 9 -47'/></g>
    <path d='M-15 -80 C-12 -87 -7 -90 -1 -91' stroke='#e6eaed' stroke-width='5'/><circle cx='0' cy='-70' r='25'/></g>"
  raise arm 462,591 1 -15 462,591
  save host $ONE head=head_cut body=body_full arm=arm_full; idle host .92 512,330
}

diplomat() {
  WALL='342,304 340,262 345,205 354,175 371,152 386,139 415,115 443,108 469,97 498,91 525,92 551,102 581,107 609,117 638,139 663,167 675,198 680,236 680,304' start ref_partners 1024x1024
  shape head '300,60 720,60 720,500 630,520 603,532 590,543.5 574,557.5 564,566.5 556,571.5 545,577 530,580.5 515,581 500,581 485,579.5 475,575 463,569 451,557.5 434,543.5 421,532 400,520 300,500'
  shape body '300,500 720,500 720,1000 300,1000'; shape arm '368,690 424,690 424.5,700 421.5,720 421,755 421,800 425,806 427,826 417,830 417,850 368,850'
  part head; part body head; part arm
  under body head 7 '448,580 462,556 500,560 545,558 572,545 584,575 545,592 480,592'
  stars=""; for i in 0 1 2 3 4 5 6 7 8 9; do stars+=$(awk -v i=$i 'BEGIN{a=i*0.6283; x=326+28*sin(a); y=515-28*cos(a); s="<path stroke=\"none\" fill=\"#f6c945\" d=\"M"; for(k=0;k<10;k++){r=k%2?2.3:5.6; b=k*0.62832; s=s sprintf("%.1f %.1f ",x+r*sin(b),y-r*cos(b)); if(k==0)s=s "L"} print s "Z\"/>"}'); done
  prop arm 5 "<g transform='rotate(9 326 505) translate(0 24)'><path d='M273 570 V449 H303 L311 438 H345 L353 449 H379 V570 Z' fill='#1f3a78'/><path d='M282 446 H370 V480 H282 Z' fill='#fff8ea'/><path d='M291 454 H352' stroke='#b9a88e' stroke-width='3.500'/>
    <path d='M273 464 H379 V570 H273 Z' fill='#2f59ad'/><path d='M276 467 H284 V567 H276 Z' fill='#4a76cb' stroke='none'/>${stars}</g>"
  raise arm 400,700 1 170 366,700
  save diplomat $ONE head=head_cut body=body_full arm=arm_full; idle diplomat .96 512,335
}

# Повістка: лист с заголовком, строками и печатью. Рисуется в центре 0,0 и ставится куда нужно.
paper="<path d='M-52 -66 H40 L52 -54 V66 H-52 Z' fill='#fffaf0'/><path d='M40 -66 V-54 H52' fill='#e2d6bf'/>
  <text x='-1' y='-33' text-anchor='middle' font-family='Arial' font-weight='700' font-size='16.500' fill='#0d0706' stroke='none'>ПОВІСТКА</text>
  <g stroke='#8b7b68' stroke-width='4'><path d='M-38 -18 H38 M-38 -4 H38 M-38 10 H16'/></g>
  <g stroke='#2f59ad' stroke-width='4'><circle cx='26' cy='34' r='15'/><path d='M26 26 V42 M19 28 V36 C19 41 33 41 33 36 V28' stroke-width='3'/></g>"

officer() {
  # Второй просвет — между туловищем и рукой на поясе.
  start ref_tck_main 1024x1024 628,625
  shape head '300,60 740,60 740,440 660,470 642,484.5 635,492.5 630,498.5 625,503.5 620,508.5 615,512.5 610,516.5 605,520.5 600,524.5 595,527.5 590,531.5 585,534.5 580,537.5 575,540.5 570,544 565,547.5 560,550.5 555,553.5 550,555.5 545,557.5 540,558.5 530,560.5 520,561.5 510,562.5 500,563 490,562.5 480,561.5 475,559.5 470,557 465,554.5 460,551.5 455,548.5 450,546.5 445,543.5 440,541.5 425,540 400,530 360,500 300,440'
  # Шов идёт по складке у туловища: она остаётся на теле и прикрывает его.
  shape arm '335,556 445,556 455,559 462,556.5 467,555 466,558 460,565 458.5,570 458.5,586 464.5,591 464.5,608 465.5,620 466.5,628 467.5,638 468.5,646 468.5,652 462,660 440,695 335,695'
  shape body '300,480 740,480 740,1000 300,1000'
  # Тело и рука отступают от подбородка на полтора пикселя, а ткань под ним заходит на три: ни каймы от контура, ни щели.
  magick "$tmp/head.png" -morphology Dilate Disk:1.5 "$tmp/near.png"
  magick "$tmp/body.png" \( "$tmp/near.png" "$tmp/arm.png" -compose Lighten -composite -negate \) -compose Multiply -composite "$tmp/body.png"
  part head; part arm near; part body
  magick "$tmp/head_cut.png" -channel A -morphology Dilate Disk:3 +channel "$tmp/chin_cut.png"
  magick "$tmp/body_cut.png" "$tmp/head_cut.png" -composite -channel A -morphology Dilate Disk:3 +channel "$tmp/over_cut.png"
  # Камуфляж под подбородком и в рукаве — плитка из куска кителя без швов, чуть темнее.
  magick "$tmp/src.png" -crop 38x48+480+664 +repage -write mpr:cloth +delete -size "$size" tile:mpr:cloth -modulate 84 "$tmp/cloth.png"
  weave arm over '455,566 468,561 500,544 500,610 468,647 455,650'
  weave body chin '558,570 556,548 575,515 600,492 632,502 640,520 600,560'
  under body chin 7 '466,575 466,558 500,542 540,536 561,530 561,570 540,585 470,585'
  # Рука ходит вся, от плеча. Контур рукава продолжен под туловище: когда кулак вверху, у подмышки нет щели.
  prop sleeve 5 "<path d='M459 564 L468 558.5 L500 541 M462 651 L495 615'/>"
  prop collar 5 "<path d='M633 502 L600 490.5'/>"
  prop arm 5 "<g transform='translate(341 517) rotate(-14) scale(.92)'>$paper</g>"
  magick "$tmp/arm_prop.png" "$tmp/arm_weave.png" -composite "$tmp/sleeve_prop.png" -composite "$tmp/arm_cut.png" -composite "$tmp/arm_full.png"
  magick "$tmp/body_full.png" \( "$tmp/body_weave.png" "$tmp/collar_prop.png" -composite \) -compose DstOver -composite "$tmp/body_full.png"
  save officer $ONE head=head_cut body=body_full arm=arm_full; idle officer .92 512,326
}

mindich() {
  start ref_mindich 1024x1024 630,610
  shape head '290,60 740,60 740,492 645,499 635.5,502 633,506 630,512 625,519.5 620,526 615,532.5 610,538.5 605,543 600,547 595,551 590,554.5 585,558 580,561.5 575,565.5 570,568.5 565,571 560,574 555,577 550,580 545,581.5 540,583 530,587 520,589 510,589.5 500,589.5 490,588.5 485,588 480,587 475,585.5 470,583.5 465,581.5 460,579.5 455,577 451.5,573.5 444,570 430,560 290,540'
  # Как у военкома: рука ходит от плеча, шов у туловища остаётся на теле и прикрывает её край.
  shape arm '335,552 430,561 444,571 452,574.5 456,577 456.5,590 456,603 456.5,613 457.8,620 459,626 461,632 462.5,638 463.5,644 462,650 440,695 335,695'
  shape body '290,480 740,480 740,1000 290,1000'
  magick "$tmp/head.png" -morphology Dilate Disk:1.5 "$tmp/near.png"
  magick "$tmp/body.png" \( "$tmp/near.png" "$tmp/arm.png" -compose Lighten -composite -negate \) -compose Multiply -composite "$tmp/body.png"
  part head; part arm near; part body
  magick "$tmp/head_cut.png" -channel A -morphology Dilate Disk:3 +channel "$tmp/chin_cut.png"
  magick "$tmp/body_cut.png" "$tmp/head_cut.png" -composite -channel A -morphology Dilate Disk:3 +channel "$tmp/over_cut.png"
  under arm over 7 '450,570 500,552 500,612 464,650 452,650'; mv "$tmp/arm_full.png" "$tmp/arm_ext.png"
  under body chin 7 '458,582 456,562 480,560 520,562 560,548 588,518 600,491.500 637,503 626,540 580,585 520,600 470,594'
  prop sleeve 5 "<path d='M450 575.500 L462 570 L500 552 M463 647.500 L497 611'/>"
  prop collar 5 "<path d='M637 503 L600 491.500'/>"
  # Калькулятор: на сцене он говорит за героя.
  prop arm 5 "<g transform='translate(341 512) rotate(-11)'><rect x='-35' y='-58' width='70' height='122' rx='9' fill='#4a515b'/><path d='M22 -55 H26 C30 -55 32 -53 32 -49 V60 H22 Z' fill='#343a42' stroke='none'/>
    <rect x='-26' y='-48' width='52' height='28' rx='3' fill='#cfe3a0' stroke-width='4'/><text x='0' y='-26.500' text-anchor='middle' font-family='Arial' font-weight='700' font-size='21' fill='#22301a' stroke='none'>15%</text>
    <g stroke-width='3'>$(for r in 0 1 2; do for c in 0 1 2; do f='#fff8ea'; [ $r$c = 22 ] && f='#d4482d'; [ $r$c = 02 ] && f='#eda62b'; echo "<rect x='$((c * 18 - 25))' y='$((r * 18 - 11))' width='14' height='13' rx='3' fill='$f'/>"; done; done)</g></g>"
  magick "$tmp/arm_prop.png" "$tmp/arm_ext.png" -composite "$tmp/sleeve_prop.png" -composite "$tmp/arm_cut.png" -composite "$tmp/arm_full.png"
  magick "$tmp/body_full.png" "$tmp/collar_prop.png" -compose DstOver -composite "$tmp/body_full.png"
  save mindich $ONE head=head_cut body=body_full arm=arm_full; idle mindich .9 512,338
}

# Двое. Каждый — отдельная кукла на своём холсте, куда их ставить, записано в styles.css. Бус за ними — отдельная картинка.
officer_duo() {
  WALL='0,283 0,449' start ref_tck_duo 1152x864
  local head_a='255,70 480,70 480,168 457.5,172 458,200 461,226 460.5,246 456.5,266 448.5,287 440,300 438,307 434.5,321 420,334.5 402,342 385,344.5 369,343.5 348,339.5 330,330.5 313.5,318.5 297.5,302.5 287,288.5 286,282 289.5,276.5 288,270 290.5,264 287.5,248.5 279.5,234.5 274.5,216.5 273.5,202 278.5,187 279.5,168 255,165'
  local head_b='680,70 890,70 890,165 869,168 871,185 875,193.5 877,204 874.5,223 869.5,239.5 864.5,247 862,260 864.5,268 862.5,274 866.5,281 865,287 857.5,298 841,312 821,326.5 800.5,337.5 780.5,343.5 760,345.5 745.5,342.5 729,334 716.5,321.5 710.5,310.5 711.5,301.5 704.5,293 695.5,275 690.5,254.5 688.5,234 689.5,216 692.5,190 694.5,170 680,165'
  shape head "$head_a"; shape head2 "$head_b"
  shape body '288,278 281,299 266,301 242,313.5 215.5,330 217.5,338 208.5,346 195,367.5 185,389.5 175,416 169.5,436 165.5,466 162.5,480 165.5,504 173.5,537 181.5,557.5 187,572 190,585 194,592 194,603 197,615 201,627 207,634 216,641 229,646 243,648 249,642 247,634 246,655 251,668 252,690 260,706 271,712 274,740 276,754 290,764 291,786 281,810 274,818 274,836 290,852 500,852 500,700 493,685 496,673 497.5,662 502.5,659 502.8,634 505.5,627 508,613.5 509,611.5 517.5,601.5 517.5,605 519.5,611 526.5,619.5 533.5,622 545,614.5 553.5,601.5 558.5,590 558.5,572 560,564 562,546 567.5,531 567.5,513 564,486.5 558,463 558.5,452.5 553.5,437 549.5,419.5 534.5,382 524.5,368 521.5,361 511.5,346 500.5,332 491,321.5 454,308.5 438,301 430,278'
  shape body2 '718,278 713,303.5 696,310 659,321.5 651.5,334 640,349.5 631.5,366 628.5,371 618.5,386 603.5,417.5 601.5,436 594.5,451 595.5,461.5 589,483 585,510 584.5,529 591,544 592.5,564 595,576.500 596,593 601.500,607.500 611.500,618 622.500,621.700 630,616.700 636,609 640,609 644,612.500 646,617.500 649,631 650,638 650,660 655.500,662 660,676 667,688 675,697 678,706 684,717.500 687,721 687.500,727 688,744 695,753 703.800,756 703.800,763 700,768 650,790 650,852 862,852 878,836 877,816 868,806 861,790 860,770 862,764 875,756 880,741 878,726 881,714 894,706 899,690 899,668 905,655 905,643 911,648 924,646 937,640 947,633 954,623 958,608 959,592 962,588 965.5,572 973,559.5 979.5,541 984.5,510 988.5,480 986.5,453 983.5,432.5 979.5,416 971.5,389.5 961.5,367.5 948,344 939,331.5 936.5,325.5 907.5,308.5 887,300 874.5,302 871.5,296 866,278' '770,690 768.5,694 766,702 766,710 764.5,717 767.5,733 766,744 759.5,752 755.5,757 754.5,769 776,770 795.5,752 795.5,738 786,728 785.5,716.5 777.5,705'
  shape arm '164,470 163.5,478 166,494 171.5,520.5 177,542 181.5,558.5 187,564.5 189,572.5 193,586 195.5,589.5 195.5,601 197.5,614 201,626 207.5,632.5 216,639.5 229,644.5 242.5,646 248,640.5 247,631 245,625 249,625.5 255.5,625.5 257.5,620.5 254.5,611.5 253.5,601 250,592 245,581 247.5,577 244.5,558.5 248,548.5 248,535.5 246,505 245,496.5 249.5,486.5 248,479 250,470'
  shape arm2 '903,470 907.5,479 903,486.5 908.5,496.5 906,509.5 906,527 904,540 905,548.5 909.5,557 906,575 908.5,581 903,590 900,602 897.5,614 895.5,621.5 898.5,626 905,625.5 908,625.5 905,636.5 906,642.5 911,646 924,643.5 937,638 946.5,631 953.5,621 956.5,607.5 958,590.5 962,587 964,571 968.5,563.5 977.5,549 981.5,520.5 988,492 989,479 988,470'
  for p in head head2 arm arm2; do part $p & done; part body head & part body2 head2 & wait
  under body head 5 '292,288 436,294 442,330 385,356 300,330' & under body2 head2 5 '712,298 862,286 852,330 760,356 710,330' & wait
  prop arm 3.2 "<g transform='translate(524 346) rotate(-5) scale(.62)' stroke-width='5'>$paper</g>"
  prop arm2 3.2 "<g transform='translate(628 346) rotate(5)'><rect x='-32' y='-42' width='64' height='84' rx='7' fill='#2b2f36'/><rect x='-25' y='-34' width='50' height='64' rx='2' fill='#d8efe6'/><circle cx='0' cy='-11' r='15' fill='#4d9a58'/><path d='M-7 -11 L-2 -5 L8 -17' stroke='#fff8ea' stroke-width='4.500'/><path d='M-17 13 H17 M-17 21 H8' stroke='#6d8a80' stroke-width='3'/></g>"
  raise arm 207,478 -1,1 184 500,548 & raise arm2 946,478 -1,1 176 652,548 & wait
  save officer_duo 540x606+120+60 head=head_cut arm=arm_full; save officer_duo2 540x606+492+60 head=head2_cut arm=arm2_full
  save officer_duo 540x790+120+60 body=body_full; save officer_duo2 540x790+492+60 body=body2_full
}

# Полиция: двое. Стоят на дороге в полный рост, трибуны перед ними нет. Поэтому опущенного предплечья под поднятым
# не остаётся: рукав кончается локтем, а край брюк, который был за рукой, дорисован. Машины — отдельные картинки.
officer_police() {
  start ref_tck_police 1152x864 577,500
  shape head '330,90 577,90 577,262 556,275 555,320 546,322 540,346 534.5,364 522,380.5 514,392.5 503,399.5 482,401 469,399 453,391 431,379.5 416,367.5 407.5,348 402,332 380,335 330,300'
  shape head2 '578,120 800,120 800,300 790,325 762,325.5 759.5,330 755,342 747,358.5 726.5,377 706,389.5 691,394 675,394.5 660,391.5 647.5,381 631,363 622.5,346 616,324 600,310 578,262'
  shape body '428,370 420,399 402,405 379,418.5 370,431 363.5,446 358.5,466 355,483 351,500 350,520 351,530 354.5,539 360,546 367,550 374,550.5 381,548 387,542 391.5,533 394.5,525.5 393.5,515 399,504 402.5,517 406,527 404,534.5 397,533 393,537 392,543 392.5,550 396,553.5 399,556 397,561 396.5,567 397.5,575 398.5,583 399.5,592 401,599 400.5,617 399.7,628 399.7,645 399.3,660 398,666 396.5,672 390,676 360,700 360,800 577,800 577,370' '398,583 402.5,597 406.5,607 407,616 403,618.5 396,617'
  shape body2 '578,370 730,370 738,391.5 752.5,395 781.5,410.5 790,424.5 798.5,442.5 803.5,466.5 806.5,486.5 808.5,510 808.5,520 807.5,530 804,539 798.5,546 791.5,550 784.5,550.5 777.5,548 771.5,542 767,533 764.5,526 761.5,519.5 763.5,512.5 759.5,497 757,517 754.5,531 761,535 762.5,545 762.8,560 761.3,570 758,574 753.5,575.5 753.5,586 757.5,600 760,615 761,629 760.8,650 761,662 762.5,672 770,676 800,700 800,800 578,800' '757,585 750.5,598 745.8,610.5 747.5,617.5 753.5,617 750.5,624.5 756,632 770,630 770,585'
  shape arm '352,508 350,516 350,525 354,551 358.5,569 362,587 364,589 363,601 367,612.5 371.5,621 385,627.5 395,630 400,627 397.5,620 396.5,615 400,616.5 405.5,615 404.5,608 401,599 398,586 393.5,580.5 394.5,577 391,558 391,534 388,516 376,504 362,500'
  shape arm2 '771,516 766,534 763.5,556 760,581 756,588 751.5,599 747,610.5 748.5,616 755.5,615 757.5,615 755.5,619 752,624.5 756.5,630.5 766,628 777,624 786.5,614 790,604 790.5,589 793.5,587 795.5,571 804,547 808.5,519 806.5,508 797,500 783,504'
  for p in head head2 arm arm2; do part $p & done; part body head & part body2 head2 & wait
  under body head 5 '424,374 440,360 520,360 530,380 510,408 440,408' & under body2 head2 5 '636,384 655,360 730,350 744,372 720,398 650,404' & wait
  prop hem 2.8 "<path d='M401 594 H410 V621 H401 Z' fill='#1d2029' stroke='none'/><path d='M401.500 594 C403 601 402.500 610 401.300 622'/>"
  prop hem2 2.8 "<path d='M742 580 H754 L758 600 L760 634 H742 Z' fill='#20242e' stroke='none'/><path d='M754 575 C755 592 760 608 759.800 634'/><path d='M742 614 L758.500 610 M746 628.500 L759.500 626.500' stroke-width='1.800'/>"
  prop elbow 3.2 "<path d='M351.500 518 C352 534 360 549 372 549 C383 549 389 540 391.500 530'/>"
  prop elbow2 3.2 "<path d='M807 518 C807 534 799 549 787 549 C776 549 770 540 767.500 530'/>"
  local n; for n in '' 2; do magick "$tmp/hem${n}_prop.png" "$tmp/body${n}_full.png" -composite "$tmp/elbow${n}_prop.png" -composite "$tmp/body${n}_full.png" & done; wait
  prop arm 3.2 "<g transform='translate(14 -24) rotate(11 324 400)'><rect x='316' y='322' width='16' height='122' rx='7' fill='#fff8ea'/><g fill='#1c1a1c' stroke='none'><path d='M317 340 H331 V356 H317 Z M317 372 H331 V388 H317 Z M317 404 H331 V420 H317 Z'/></g><rect x='316' y='322' width='16' height='122' rx='7'/><rect x='317' y='438' width='14' height='46' rx='5' fill='#2a2a30'/></g>"
  prop arm2 3.2 "<g transform='translate(-13 -24) rotate(-8 838 392)'><rect x='804' y='350' width='66' height='86' rx='4' fill='#2f59ad'/><rect x='809' y='357' width='56' height='74' fill='#fffaf0'/><g stroke='#8b7b68' stroke-width='3'><path d='M817 379 H857 M817 390 H857 M817 401 H846'/></g><path d='M817 367 H840' stroke='#d8452f' stroke-width='4.500'/><g stroke-width='2.600'><path d='M815 345 V356 M826 345 V356 M837 345 V356 M848 345 V356 M859 345 V356'/></g></g>"
  raise arm 376,500 1 170 370,532 & raise arm2 783,500 1 190 789,532 & wait
  save officer_police 400x650+230+80 head=head_cut arm=arm_full; save officer_police2 400x650+530+80 head=head2_cut arm=arm2_full
  save officer_police 400x720+230+80 body=body_full; save officer_police2 400x720+530+80 body=body2_full
}

# suit <герой> <"масштаб портрета и середина головы"> [дорисовать к голове]: партнёры в одинаковой позе, рука уже поднята.
# Обводы head_line, arm_line и seam (что под подбородком и под рукавом) герой задаёт сам.
suit() {
  shape head "$head_line"; shape arm "$arm_line"; shape body '290,480 760,480 760,1000 290,1000'
  magick "$tmp/head.png" -morphology Dilate Disk:1.5 "$tmp/near.png"
  magick "$tmp/body.png" \( "$tmp/near.png" "$tmp/arm.png" -compose Lighten -composite -negate \) -compose Multiply -composite "$tmp/body.png"
  part head; part arm near; part body
  magick "$tmp/head_cut.png" -channel A -morphology Dilate Disk:3 +channel "$tmp/chin_cut.png"
  magick "$tmp/body_cut.png" "$tmp/head_cut.png" -composite -channel A -morphology Dilate Disk:3 +channel "$tmp/over_cut.png"
  under arm over 7 "$sleeve_line"; under body chin 7 "$collar_line"
  # Контур рукава и ворота продолжен туда, где раньше его закрывали: рука уходит вверх, а щели нет.
  prop sleeve 5 "<path d='$sleeve_ink'/>"; prop collar 5 "<path d='$collar_ink'/>"
  magick "$tmp/arm_full.png" "$tmp/sleeve_prop.png" -composite "$tmp/arm_cut.png" -composite "$tmp/arm_done.png"; mv "$tmp/arm_done.png" "$tmp/arm_full.png"
  magick "$tmp/body_full.png" "$tmp/collar_prop.png" -compose DstOver -composite "$tmp/body_done.png"; mv "$tmp/body_done.png" "$tmp/body_full.png"
  if [ -n "${3:-}" ]; then prop chin 4.6 "$3"; magick "$tmp/head_cut.png" "$tmp/chin_prop.png" -composite "$tmp/head_done.png"; mv "$tmp/head_done.png" "$tmp/head_cut.png"; fi
  save "$1" "$BOX" head=head_cut body=body_full arm=arm_full
  idle "$1" $2
}
# Кадр шире обычного: у Джонсона в руке прапор, и он не должен обрезаться.
BIG=720x880+152+72

johnson() {
  BOX=$BIG; SOFT=1 start ref_johnson 1024x1024 628,625
  head_line='250,60 780,60 780,468 646,468 640,486 627.5,514 612.5,536.5 599,554.5 587.5,565.5 574,575.5 562.5,583 547.5,590 530,593.5 510,594 492.5,592.5 480,588.5 470,582 457.5,573 445,563.5 430,550 412.5,528.5 397.5,505 386,478.5 381,456 374,452 358,448 352,430 280,420'
  arm_line='215,440 352,440 357,470 372,520 396,548 420,548 446,564 459,573 455.5,588 455.5,602 458,618 460.500,634 463,651 457,664 446,678 436,692 400,702 215,702'
  sleeve_line='452,574 470,574 486,590 486,632 466,652 458,640 452,600'; sleeve_ink='M449 577 L460 571 L476 562 M462.500 652 L486 618'
  collar_line='458,592 456,566 480,560 520,566 560,560 596,530 632,503 640,520 604,566 566,594 520,604 480,600'; collar_ink='M630 511 L600 498'
  suit johnson ".9 512,340"
}

trump() {
  BOX=$BIG; SOFT=1 start ref_trump 1024x1024 628,640
  head_line='250,60 780,60 780,484 651,484 646,484 639.5,498.5 628,521 615.5,540 603,555 586,569 566,586 551,591 535,594 514,598.5 502,596.5 490,591 477.5,583.5 462.5,575 447.5,565 432.5,552 417.5,535 405,513.5 396,492 390,475 380,476 362,466 350,430 280,420'
  arm_line='300,500 420,522 440,552 449,566 460,572 451.500,590 454.500,605 457.500,620 460,634 461.500,651 454,664 442,678 428,692 400,702 300,702'
  sleeve_line='452,574 470,574 486,590 486,632 466,650 458,640 452,600'; sleeve_ink='M446 572 L458 566 L476 556 M461 651 L486 616'
  collar_line='458,592 456,566 480,560 520,566 560,560 596,530 632,503 640,520 604,566 566,594 520,604 480,600'; collar_ink='M632 519 L602 504'
  suit trump ".9 512,340" "<path d='M530 595.500 C538 595 546 593.500 554 590.500'/>"
}

for hero in "${@:-host diplomat officer officer_duo officer_police mindich johnson trump}"; do for h in $hero; do $h; magick identify -format '%f %wx%h %b\n' "$sprites/$h"[_2]*.webp; if [ -n "${KEEP:-}" ]; then mkdir -p "$KEEP/$h"; cp "$tmp"/*.png "$KEEP/$h"; fi; done; done
