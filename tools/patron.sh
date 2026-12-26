#!/bin/bash
# Пёс Патрон из картинки пользователя: assets/raw/ref_patron.webp → assets/sprites/patron_*.png
# Обычная резка (tools/sprite.sh hero) рассчитана на людей в общей позе. У пса двигаются ещё уши,
# а шея уходит под ошейник, поэтому части обведены вручную. Координаты — точки исходника 1024×1024.
set -euo pipefail
cd "$(dirname "$0")/.."
raw=assets/raw/ref_patron.webp; sprites=assets/sprites
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

# Фон белый, шерсть тоже светлая: заливаем фон снаружи до чёрного контура. Вторая точка — просвет под локтем.
# Край контура полупрозрачный ровно настолько, насколько он светлее чёрного, поэтому белой каймы нет.
magick "$raw" -alpha off "$tmp/src.png"
magick "$tmp/src.png" -colorspace gray -threshold 30% -type truecolor -fill red \
  -draw 'color 0,0 floodfill' -draw 'color 634,626 floodfill' -fill black +opaque red -fill white -opaque red "$tmp/out.png"
magick \( "$tmp/src.png" -colorspace gray -level '25%,93%' -negate \) \( "$tmp/out.png" -colorspace gray -negate \) \
  -compose Lighten -composite "$tmp/alpha.png"
magick "$tmp/src.png" \( -size 1024x1024 xc:'#0b0807' \) \( "$tmp/out.png" -colorspace gray \) -composite \
  "$tmp/alpha.png" -alpha off -compose CopyOpacity -composite "$tmp/cut.png"

# Обводы частей. head идёт по нижнему краю челюсти, neck — от неё до верхнего края ошейника.
ear_l='225,195 388,195 388,205 391,222 392,240 394,250 389,262 388,297 377,304 375,312 370,322 369,340 367,350 373,356 371,372 365,380 225,380'
ear_r='540,95 705,95 705,231 664,231 659,221 655,208 647,193 632,181.5 617,174.5 602,161.5 581,151 562,147.5 553,149 545,146 540,140'
head='388,95 540,95 540,140 545,146 553,149 562,147.5 581,151 602,161.5 617,174.5 632,181.5 647,193 655,208 659,221 664,231 760,231 760,398 718,398 711,415 699,437 683,451 662,459 640,463.5 600,463.5 580,466 560,470 530,472 515,476 500,478 475,475 450,471 428,461 412,446 402,432 370,430 365,380 371,372 373,356 367,350 369,340 370,322 375,312 377,304 388,297 389,262 394,250 392,240 391,222 388,205'
neck='385,425 720,425 720,463 643,463 636,468 631,473 615,491.5 595,508.5 571,525 548,537 530,544 521,546.5 515,543 508,542 501,545 497,548 490,547.5 471,544 458,539 453,534 449,546 436,550 385,450'
arm='330,550 405,550 425,585 441,585 440.5,600 441.5,640 442.5,662 444,680 440,695 400,700 330,660'

# Без сглаживания: полупрозрачные точки вдоль разреза превратились бы в грязный пунктир.
shape() { magick -size 1024x1024 xc:black +antialias -fill white -draw "polygon $2" "$tmp/$1.png"; }
shape ear_l "$ear_l" & shape ear_r "$ear_r" & shape head "$head" & shape neck "$neck" & shape arm "$arm" & wait
magick -size 1024x1024 xc:white +antialias -fill black -draw "polygon $ear_l polygon $ear_r polygon $head polygon $neck polygon $arm" "$tmp/body.png"
part() { magick "$tmp/cut.png" \( +clone -alpha extract "$tmp/$1.png" -compose Multiply -composite \) \
  -alpha off -compose CopyOpacity -composite "$tmp/$1_cut.png"; }
for p in ear_l ear_r head neck arm body; do part $p & done; wait
# Под соседней частью цвет продолжается дальше: при движении не видно щели. $3 — насколько.
# Подкладка обрезана кругом с центром в суставе, поэтому при повороте её уголки не торчат наружу.
# Уши не вращаются, а наклоняются вдоль линии прикрепления, им хватает пары точек.
under() { magick "$tmp/$1_cut.png" \( +clone -channel RGBA -blur 0x"$3" -channel A -level '0,3%' +channel \
    \( +clone -alpha extract \( "$tmp/$2_cut.png" -alpha extract \) -compose Multiply -composite \
      \( -size 1024x1024 xc:black -fill white -draw "circle $4" \) -compose Multiply -composite \) \
    -alpha off -compose CopyOpacity -composite \) -compose DstOver -composite "$tmp/$1_full.png"; }
under ear_l head 1.5 '386,290 386,100' & under ear_r head 1.5 '605,180 605,100' &
under neck body 8 '548,540 548,433' & under arm body 7 '451,632 451,671' &
cp "$tmp/head_cut.png" "$tmp/head_full.png"; cp "$tmp/body_cut.png" "$tmp/body_full.png"; wait

# Общий холст всех частей, 640×880: посередине ось жилета. Этот же размер в src/ui/faces.ts и styles.css.
light=(-dither None -colors 255 -strip)
for p in ear_l ear_r head neck arm body; do
  magick "$tmp/${p}_full.png" -crop 640x880+225+102 +repage "${light[@]}" "PNG8:$sprites/patron_$p.png" &
done
# Целиком он нужен только для портрета, поэтому стоит на обычном холсте 448×880 мельче, головой в круг.
magick "$tmp/cut.png" -virtual-pixel transparent -distort SRT '481,328 0.72 0 516,367' -crop 448x880+288+72 +repage \
  "${light[@]}" "PNG8:$sprites/patron_idle.png" & wait
magick identify -format '%f %wx%h %b\n' "$sprites"/patron_*.png
if [ -n "${1:-}" ]; then cp "$tmp"/*_full.png "$1"; fi
