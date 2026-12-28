#!/bin/bash
# Листы с предметами: снимает пурпурный фон, режет по сетке и кладёт каждый предмет в assets/sprites/<имя>.webp.
#   tools/sheet.sh                 все листы из таблицы внизу
#   tools/sheet.sh sheet_cheese    один
# Прозрачность считается по тому, сколько в точке пурпура, а не порогом: поэтому каймы нет, а свет ламп остаётся светом.
# Фиолетовое и розовое на предметах так пропадёт, просить такое у модели нельзя.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
only=${1:-}
webp=(-strip -quality 90 -define webp:alpha-quality=100 -define webp:method=6)

# key <лист> [файл]: смесь цвета с пурпуром раскладывается обратно на цвет и прозрачность.
key() {
  magick "${2:-assets/raw/$1.png}" -alpha set -channel RGBA -fx \
    'aa=1-max(0,min(u.r,u.b)-u.g); kk=max(aa,0.004); channel((u.r-(1-aa))/kk, u.g/kk, (u.b-(1-aa))/kk, 0, aa)' \
    -channel A -level '10%,90%' +channel "$tmp/$1.png"
}

# glow: свет лампы поверх пурпура модель рисует розовым. Возвращаем ему жёлтый.
glow() {
  magick "$1" -channel RGBA -fx \
    'gg=u.a<0.93&&u.r>0.85&&u.g>0.3&&abs(u.g-u.b)<0.14; channel(gg?1:u.r, gg?0.88:u.g, gg?0.5:u.b, 0, gg?min(1,u.a*u.g/0.88):u.a)' "$1"
}
# solid: земля без чёрного контура. Её край берёт цвет у соседних плотных точек, иначе он красноватый.
solid() {
  magick \( "$1" \( +clone -channel A -threshold 96% +channel -channel RGBA -blur 0x2.5 -channel A -evaluate set 100% +channel \) \
      \( "$1" -alpha extract \) -delete 0 -alpha off -compose CopyOpacity -composite \) \
    \( "$1" -channel A -threshold 96% +channel \) -compose Over -composite "$1.solid.png" && mv "$1.solid.png" "$1"
}

# sheet <лист> <колонки>x<ряды>[:x,y] <имя>…   по порядку: слева направо, сверху вниз.
# Имя с припиской :glow — у предмета светится лампа, :solid — у него нет чёрного контура.
# x,y — где проходит граница между двумя колонками и двумя рядами, если предметы стоят не по сетке.
sheet() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  local sheet=$1 grid=${2%%:*} cut=, name i=0 w h; [[ $2 = *:* ]] && cut=${2#*:}; shift 2
  local cutx=${cut%,*} cuty=${cut#*,}
  local cols=${grid%x*} rows=${grid#*x}
  key "$sheet"
  read -r w h < <(magick identify -format '%w %h\n' "$tmp/$sheet.png")
  for name in "$@"; do
    local col=$((i % cols)) row=$((i / cols)); i=$((i + 1))
    [ "$name" = - ] && continue
    local mode=; [[ $name = *:* ]] && { mode=${name#*:}; name=${name%%:*}; }
    local x=$((col * w / cols)) right=$(((col + 1) * w / cols)) top=$((row * h / rows)) end=$(((row + 1) * h / rows))
    if [ -n "$cutx" ]; then [ $col = 0 ] && right=$cutx || x=$cutx; fi
    if [ -n "$cuty" ]; then [ $row = 0 ] && end=$cuty || top=$cuty; fi
    local cw=$((right - x))
    magick "$tmp/$sheet.png" -crop "${cw}x$((end - top))+$x+$top" +repage "$tmp/$name.png"
    # Предмет у самого края клетки разрезан: лучше узнать сразу.
    local box; box=$(magick "$tmp/$name.png" -format '%@' info:)
    local bw=${box%%x*} rest=${box#*x}; local bh=${rest%%+*} off=${rest#*+}; local bx=${off%+*} by=${off#*+}
    if [ "$bx" = 0 ] || [ "$by" = 0 ] || [ $((bx + bw)) = "$cw" ] || [ $((by + bh)) = $((end - top)) ]; then echo "ВНИМАНИЕ: $name задевает край клетки ($box)" >&2; fi
    case $mode in glow) glow "$tmp/$name.png" ;; solid) solid "$tmp/$name.png" ;; esac
    magick "$tmp/$name.png" -trim +repage -resize '520x520>' "${webp[@]}" "assets/sprites/$name.webp"
    echo "$name ${bw}x${bh} $(($(wc -c < "assets/sprites/$name.webp") / 1024))K"
  done
}

# stand <имя> <x>,<y>,<сторона> <тень x>,<y>,<rx> [обвод…]: трибуна героя. Модель рисовала её поверх эскиза, поэтому она стоит в кадре
# ровно там же. Кадр — квадрат в точках трибуны (крышка от 20 до 880, её верх — ноль): левый верхний угол и сторона.
# Снизу ложится тень на землю. Обводы — в точках листа 1024: там остатки заливки между вещами, их стираем.
# Печатает строку для src/data/podiums.ts: где лежит картинка.
stand() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  local name=$1 x y side sx sy rx; IFS=, read -r x y side <<< "$2"; IFS=, read -r sx sy rx <<< "$3"; shift 3
  local wipe=(); for poly in "$@"; do wipe+=(-draw "polygon $poly"); done
  [ ${#wipe[@]} -gt 0 ] && { magick "assets/raw/$name.png" -fill '#FF00FF' "${wipe[@]}" "$tmp/$name.src.png"; key "$name" "$tmp/$name.src.png"; } || key "$name"
  # Крупнее, чем пришло: на экранах с двойной плотностью увеличивать пришлось бы браузеру, а он мылит.
  local size=1400 k; k=$(magick -format "%[fx:$size/$side]" xc: info:)
  local px py pr; read -r px py pr < <(magick -format "%[fx:($sx-($x))*$k] %[fx:($sy-($y))*$k] %[fx:$rx*$k]\n" xc: info:)
  magick "$tmp/$name.png" -filter Lanczos -resize "${size}x${size}" -channel RGB -unsharp 0x1+0.7+0.01 +channel "$tmp/$name.big.png"
  magick -size "${size}x$((size + 60))" xc:none -fill 'rgba(43,28,18,0.32)' -draw "ellipse $px,$py $pr,$(magick -format "%[fx:22*$k]" xc: info:) 0,360" \
    "$tmp/$name.big.png" -gravity North -compose Over -composite "$tmp/$name.all.png"
  local box; box=$(magick "$tmp/$name.all.png" -format '%@' info:)
  magick "$tmp/$name.all.png" -crop "$box" +repage "${webp[@]}" -quality 82 "assets/sprites/$name.webp"
  local w=${box%%x*} rest=${box#*x}; local hh=${rest%%+*} off=${rest#*+}
  magick -format "  $name: [%[fx:round(${off%+*}/$k+($x))], %[fx:round(${off#*+}/$k+($y))], %[fx:round($w/$k)], %[fx:round($hh/$k)]],\n" xc: info:
}

# car <имя> [обвод]: одна машина во весь лист, крупнее остальных вещей. В обводе полоса закрашена ровно: модель пишет на ней цифры.
car() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  key "$1"
  magick "$tmp/$1.png" ${2:+-fill '#3c5cad' -draw "polygon $2"} -trim +repage "${webp[@]}" "assets/sprites/$1.webp"
  echo "$1 $(magick identify -format '%wx%h' "assets/sprites/$1.webp") $(($(wc -c < "assets/sprites/$1.webp") / 1024))K"
}

stand podium_patron     -115,-45,1130 450,1046,452
stand podium_arestovych -115,-45,1130 450,1046,440
stand podium_zelensky   -185,-180,1270 450,1046,560
stand podium_marathon   -115,-45,1130 450,1046,420
stand podium_partners   -185,-180,1270 450,1040,560
stand podium_border     -160,-200,1220 450,856,560
sheet sheet_cheese     2x2 cheese_1 cheese_2 cheese_3 cheese_4
sheet sheet_doghouse   2x2 doghouse_1 doghouse_2 doghouse_3 doghouse_4
sheet sheet_stream     2x2:,555 stream_lamp:glow stream_camera stream_cups stream_cat
sheet sheet_nezlamnist 2x2 nezl_tent nezl_kettle nezl_generator nezl_stove
sheet sheet_guest      2x2 chair_empty chair_1 chair_2 chair_3
sheet sheet_volunteers 2x2 help_boxes help_net help_pickup help_drones
sheet sheet_bus        2x2 bus_front - billboard bodycam
sheet sheet_photos     2x2:570,550 photo_1 photo_2 photo_3 photo_4
sheet sheet_partners   2x2 snail bag_1 bag_2 reports
sheet sheet_houses     2x2 house_1 house_2 house_3 house_4
sheet sheet_riches_a   3x2 rich_toilet - rich_bars rich_chest rich_lion rich_champagne
sheet sheet_riches_b   3x2 rich_cash rich_vase rich_ring rich_car rich_yacht rich_crown
sheet sheet_cash       3x2 safe_cash_1 safe_cash_2 safe_cash_3 safe_cash_4 safe_cash_5 safe_cash_6
sheet sheet_map        2x2:590, map_tractor map_post map_train map_light:glow
sheet sheet_emblems    3x2 emblem_kharkiv emblem_zaporizhzhia emblem_kherson emblem_donetsk emblem_luhansk:solid emblem_crimea
sheet sheet_catch      3x2 fly_cheese fly_jar fly_paper fly_envelope fly_coffee fly_melon
sheet sheet_mines      3x2 mine_mound:solid mine_hole:solid mine_found:solid mine_bone:solid mine_boot:solid mine_can:solid
sheet sheet_misc       2x2 house_5 cafe_table cat_peek cardboard
sheet arestovych_guest 1x1 chair_arestovych
sheet sheet_props      3x2 flipchart signboard:glow plaque medal seal mine_sign:solid
car tck_van
car tck_police_left  '191,334.500 209.500,343 202,370 183,361.500'
car tck_police_right '967.500,337.500 991.500,327 998,354 975,363.500'
