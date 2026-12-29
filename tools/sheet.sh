#!/bin/bash
# Листы с предметами: снимает пурпурный фон, режет по сетке и кладёт каждый предмет в assets/sprites/<имя>.webp.
#   tools/sheet.sh                 все листы из таблицы внизу
#   tools/sheet.sh sheet_cheese    один
# Прозрачность считается по тому, сколько в точке пурпура, а не порогом: поэтому каймы нет, а свет ламп остаётся светом.
# Фиолетовое и розовое на предметах так пропадёт: такие вещи просим на зелёном, их листы перечислены в green.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
only=${1:-}
webp=(-strip -quality 90 -define webp:alpha-quality=100 -define webp:method=6)
green=' sheet_flamingo sheet_donat sheet_oracle '

# key <лист> [файл]: смесь цвета с фоном раскладывается обратно на цвет и прозрачность.
key() {
  local fx='aa=1-max(0,min(u.r,u.b)-u.g); kk=max(aa,0.004); channel((u.r-(1-aa))/kk, u.g/kk, (u.b-(1-aa))/kk, 0, aa)'
  [[ $green = *" $1 "* ]] && fx='aa=1-max(0,u.g-max(u.r,u.b)); kk=max(aa,0.004); channel(u.r/kk, (u.g-(1-aa))/kk, u.b/kk, 0, aa)'
  magick "${2:-assets/raw/$1.png}" -alpha set -channel RGBA -fx "$fx" \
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
# soil: у земли и травы без контура край пропитан пурпуром. В полосе вдоль края возвращаем земле и траве их цвет.
# Для красных вещей не годится: они потемнеют.
soil() {
  magick "$1" \( +clone -alpha extract -morphology Erode Disk:4.3 \) -channel RGBA -fx \
    'rim=v.r<0.5&&u.a>0; mud=rim&&u.r>u.g*1.3&&u.b>u.g*0.7; leaf=rim&&!mud&&min(u.r,u.b)>u.g*0.97; channel(mud?u.g*1.43:(leaf?u.g*0.82:u.r), u.g, mud?u.g*0.62:(leaf?u.g*0.5:u.b), 0, u.a)' "$1.soil.png" && mv "$1.soil.png" "$1"
}

# sheet <лист> <колонки>x<ряды>[:x,y] <имя>…   по порядку: слева направо, сверху вниз.
# Имя с припиской :glow — у предмета светится лампа, :solid — у него нет чёрного контура, :soil — земля и трава у края,
# :wide — широкий, не ужимать, :part — кусок для tools/props.ts, кладём в assets/raw/parts. Приписок может быть две: :soil+wide.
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
    case $mode in *glow*) glow "$tmp/$name.png" ;; *solid*) solid "$tmp/$name.png" ;; *soil*) soil "$tmp/$name.png" ;; esac
    if [[ $mode = *part* ]]; then mkdir -p assets/raw/parts; magick "$tmp/$name.png" -trim +repage "assets/raw/parts/$name.png"; echo "$name ${bw}x${bh} кусок"; continue; fi
    local side=520; [[ $mode = *wide* ]] && side=1024
    magick "$tmp/$name.png" -trim +repage -resize "${side}x$side>" "${webp[@]}" "assets/sprites/$name.webp"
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
sheet sheet_doghouse   2x2 doghouse_1 - - -
sheet sheet_nezlamnist 2x2 - nezl_kettle - -
sheet sheet_guest      2x2 chair_empty - - chair_3
sheet sheet_volunteers 2x2 - - help_pickup -
sheet sheet_bus        2x2 bus_front - billboard bodycam
sheet sheet_photos     2x2:570,550 - - photo_3 -
sheet sheet_partners   2x2 snail - - -
sheet sheet_houses     2x2 house_1 house_2 house_3 house_4
sheet sheet_cash       3x2 safe_cash_1 safe_cash_2 safe_cash_3 safe_cash_4 safe_cash_5 safe_cash_6
sheet sheet_map        2x2:590, map_tractor map_post map_train map_light:glow
sheet sheet_emblems    3x2 emblem_kharkiv emblem_zaporizhzhia emblem_kherson emblem_donetsk emblem_luhansk:solid emblem_crimea
sheet sheet_catch      3x2 fly_cheese fly_jar fly_paper fly_envelope fly_coffee fly_melon
sheet sheet_mines      3x2 mine_mound:solid mine_hole:solid mine_found:solid mine_bone:solid mine_boot:solid mine_can:solid
sheet sheet_misc       2x2 house_5 cafe_table cat_peek cardboard
sheet arestovych_guest 1x1 chair_arestovych
sheet sheet_beavers    1x2 beaver_push:soil beaver_team:soil+wide
sheet sheet_tow        1x3 tow_ship:wide tow_bridge:wide shelf:wide
sheet sheet_cotton     2x2 cotton_1 cotton_2 cotton_3 no_smoking
sheet sheet_trophies   3x2 trophy_concrete trophy_cherries trophy_raccoon trophy_salt trophy_marmot beaver_break
sheet sheet_props      3x2 flipchart signboard:glow plaque medal seal mine_sign:solid
sheet sheet_hq         2x2 hq_2 hq_3:part hq_4:part board:part
sheet sheet_cats       2x2 cat_2 cat_3 cat_4 drops_1:part
sheet sheet_corner     2x2 corner_1 corner_2 corner_3 drops_2:part
sheet sheet_days       3x2 calendar_1 calendar_2 calendar_3 exit_shut exit_open:part decree:part
sheet sheet_meet       1x3 meet_1 meet_2 meet_3
sheet sheet_wardrobe   2x2 wardrobe_1 wardrobe_2 wardrobe_3 snail_3
sheet sheet_flamingo   3x2 flamingo_1 flamingo_2 flamingo_3 cake_1 cake_2:part poster
sheet sheet_noodles    3x2 noodles_1:part noodles_2:part noodles_3:part trust_1 trust_2 trust_3
sheet sheet_fit        3x2 bear:part stool:part skeleton:part reserve_1 reserve_2 reserve_3:part
sheet sheet_visit      2x2 visit_1 visit_2 visit_3 snail_4
sheet sheet_gripen     1x3 gripen_1 gripen_2 gripen_3:wide
sheet sheet_laundry    2x2 laundry_1 laundry_2 laundry_3 bag_1
sheet sheet_kiosk      2x2 kiosk_1 kiosk_2 kiosk_3 bag_2
sheet sheet_small      3x3 award_1:part award_2:part award_3:part award_4:part sticker:part card:part sleeve:part hourglass:part drone:part
sheet sheet_vote       2x2 vote_1:part vote_2:part vote_3:part satnav
sheet sheet_mina       2x2 mina_1 mina_2 mina_3 rosette:part
sheet sheet_vending    3x1 vending_1 vending_2 vending_3
sheet sheet_wall       2x1 wall_stand:part wall_paper:part
sheet sheet_donat      3x2 donat_1 copter:part board_legs:part lunch:part donuts:part -
sheet sheet_door       2x2 door_1 door_2 door_3 horn
sheet sheet_gates      2x2 gates_1 gates_2 - -
sheet sheet_gates      1x2 - gates_3:wide
sheet sheet_saw        1x3 saw_1 saw_2 saw_3:wide
sheet sheet_flow       1x3 flow_1:part flow_2:part flow_3:wide+part
sheet sheet_oracle     2x2 oracle_1 oracle_2 oracle_3 -
car tck_van
car tck_police_left  '191,334.500 209.500,343 202,370 183,361.500'
car tck_police_right '967.500,337.500 991.500,327 998,354 975,363.500'
