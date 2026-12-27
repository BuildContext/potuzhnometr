#!/bin/bash
# Обработка картинок: убирает пурпурный фон и кладёт спрайт в assets/sprites.
#   tools/sprite.sh hero  arestovych [исходник]   герой: режется на части для анимации
#   tools/sprite.sh item  item_marker             предметы и юниты: обрезка пустых краёв
#   tools/sprite.sh scene bg_1                    фоны: без очистки
#   HEAD="x,y …" tools/sprite.sh head <образ> <исходник>   только голова по обводу: борода поверх того же тела
# FUZZ=15 tools/sprite.sh … — если пропали розовые или фиолетовые детали.
#
# Герои рисуются по образцу style_ref.png, поэтому поза и место в кадре у всех одни и те же.
# Если у нового героя резка промахнулась:
#   FACE=500,300   точка на лбу, от неё лицо заливается до контура
#   NECK=500       выше этой линии всё, кроме руки, считается головой
#   ARM="x,y …"    обвод поднятой руки, по телу идёт вдоль шва рукава
set -euo pipefail
cd "$(dirname "$0")/.."
kind=$1; name=$2; raw="assets/raw/${3:-$name}.png"; sprites=assets/sprites
mkdir -p "$sprites"

# 1. Ключ и подрезка края: команда из AGENTS.md.
# 2. Остаток пурпура на контуре: где красный и синий оба выше зелёного, опускаем их до него.
# 3. Мягкий край вместо ступенек: сглаживание только внутрь, фон наружу не вылезает.
key=(-alpha set -fuzz "${FUZZ:-25}%" -transparent '#FF00FF'
  -channel A -morphology Erode Diamond:1 +channel
  -channel RGB -fx 'u - max(0, min(u.r, u.b) - u.g) * (channel(1, 0, 1))' +channel
  -channel A -blur 0x0.8 -level '50%,100%' +channel)
# Палитра на 255 цветов: рисунок плоский, на глаз то же самое, а файл в 4-5 раз легче.
light=(-dither None -colors 255 -strip)

case $kind in
  scene)
    magick "$raw" -resize '1600x1600>' -quality 86 "$sprites/$name.webp"
    magick identify -format '%f %wx%h %b\n' "$sprites/$name.webp" ;;

  item)
    magick "$raw" "${key[@]}" -trim +repage -resize '256x256>' "${light[@]}" "PNG8:$sprites/$name.png"
    magick identify -format '%f %wx%h %b\n' "$sprites/$name.png" ;;

  hero)
    tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
    # Общий холст всех частей: в нём их просто кладут друг на друга.
    canvas=(-crop 448x880+288+72 +repage)
    arm=${ARM:-"300,480 396,500 458,566 459,592 464,602 467,634 470,642 440,700 300,700"}
    magick "$raw" "${key[@]}" "$tmp/cut.png"

    # Лицо: заливка от лба до контура, без дырок от глаз, рта и щетины.
    magick "$tmp/cut.png" -background white -alpha remove -colorspace gray -threshold 30% -type truecolor \
      -fill red -draw "color ${FACE:-500,300} floodfill" -fill black +opaque red -fill white -opaque red \
      -fill red -draw 'color 0,0 floodfill' -fill white +opaque red -fill black -opaque red "$tmp/face.png"
    size=$(magick identify -format '%wx%h' "$raw"); width=${size%x*}
    magick -size "$size" xc:black -fill white -draw "polygon $arm" "$tmp/hand.png" &
    # Тёмное рядом с лицом — его контур. Светлое за контуром — уже шея и воротник.
    magick "$tmp/cut.png" -background black -alpha remove -colorspace gray -threshold 30% -negate "$tmp/dark.png" &
    wait
    magick \( "$tmp/face.png" -morphology Dilate Disk:7.3 "$tmp/dark.png" -compose Multiply -composite \) \
      \( "$tmp/face.png" -morphology Dilate Disk:1.5 \) -compose Lighten -composite \
      \( -size "$size" xc:black -fill white -draw "rectangle 0,0 $width,${NECK:-480}" \( "$tmp/hand.png" -negate \) -compose Multiply -composite \) \
      -compose Lighten -composite "$tmp/head.png"
    magick "$tmp/hand.png" \( "$tmp/head.png" -negate \) -compose Multiply -composite "$tmp/arm.png"
    magick "$tmp/head.png" "$tmp/arm.png" -compose Lighten -composite -negate "$tmp/body.png"

    part() { magick "$tmp/cut.png" \( +clone -alpha extract "$tmp/$1.png" -compose Multiply -composite \) \
      -alpha off -compose CopyOpacity -composite "$tmp/$1_cut.png"; }
    # Под соседней частью цвет продолжается ещё на полтора десятка точек: при движении не видно щели.
    under() { magick "$tmp/$1_cut.png" \( +clone -channel RGBA -blur 0x7 -channel A -level '0,3%' +channel \
        \( +clone -alpha extract \( "$tmp/$2_cut.png" -alpha extract \) -compose Multiply -composite \
          \( -size "$size" xc:black -fill white -draw "rectangle $3" \) -compose Multiply -composite \) -alpha off -compose CopyOpacity -composite \) \
      -compose DstOver -composite "$tmp/$1_full.png"; }
    for p in head arm body; do part "$p" & done; wait
    under body head "466,505 $width,$width" & under arm body "440,560 482,617" & wait
    cp "$tmp/cut.png" "$tmp/idle_full.png"; cp "$tmp/head_cut.png" "$tmp/head_full.png"
    for p in idle head arm body; do
      magick "$tmp/${p}_full.png" "${canvas[@]}" "${light[@]}" "PNG8:$sprites/${name}_$p.png" &
    done; wait
    magick identify -format '%f %wx%h %b\n' "$sprites/${name}"_{idle,head,arm,body}.png ;;

  head)
    tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
    canvas=(-crop 448x880+288+72 +repage)
    magick "$raw" "${key[@]}" "$tmp/cut.png"
    size=$(magick identify -format '%wx%h' "$raw")
    magick -size "$size" xc:black -fill white -draw "polygon $HEAD" -alpha off "$tmp/poly.png"
    # Между обводом и чёрным контуром бороды остаётся полоска одежды: заливка снаружи съедает её до контура.
    magick "$tmp/cut.png" -background white -alpha remove -colorspace Gray -threshold 30% "$tmp/light.png"
    magick "$tmp/light.png" \( "$tmp/poly.png" -negate \) -compose Lighten -composite -colorspace sRGB -type truecolor \
      -fill red -draw 'color 0,0 floodfill' -fill black +opaque red -fill white -opaque red "$tmp/outer.png"
    # Волосы и уши обрезаны по прозрачному фону, их не трогаем: заливка нужна только ниже ушей.
    magick "$tmp/outer.png" -alpha off -fill black -draw "rectangle 0,0 2000,452" -negate -alpha off -morphology Open Disk:2 "$tmp/inside.png"
    magick "$tmp/poly.png" "$tmp/inside.png" -alpha off -compose Multiply -composite -blur 0x0.6 "$tmp/head.png"
    magick "$tmp/cut.png" \( +clone -alpha extract "$tmp/head.png" -compose Multiply -composite \) \
      -alpha off -compose CopyOpacity -composite "${canvas[@]}" "${light[@]}" "PNG8:$sprites/${name}_head.png"
    magick "$tmp/cut.png" "${canvas[@]}" "${light[@]}" "PNG8:$sprites/${name}_idle.png"
    magick identify -format '%f %wx%h %b\n' "$sprites/${name}"_{head,idle}.png ;;

  *) echo "Неизвестный вид: $kind" >&2; exit 1 ;;
esac
