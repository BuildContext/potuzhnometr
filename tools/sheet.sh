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
green=' sheet_flamingo sheet_flamingo2 sheet_feathers sheet_donat sheet_oracle '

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
# :wide — широкий, не ужимать, :huge — ещё шире, на весь экран, :part — кусок для tools/props.ts, кладём в assets/raw/parts. Приписок может быть две: :soil+wide.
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
    magick "$tmp/$name.png" -trim +repage "$tmp/$name.trim.png" && mv "$tmp/$name.trim.png" "$tmp/$name.png"
    save "$name" "$mode"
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

# cutout <лист> <имя[:wide|:part|:keep]> <x>,<y>,<ширина>,<высота> [обвод…]: один предмет, когда соседи заходят друг другу в клетку.
# В обводах чужое, его стираем. Всё в точках листа. :keep — поля остаются: у поз одного героя кадр общий, и он не прыгает.
# :flip — отразить слева направо.
cutout() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  local sheet=$1 name=${2%%:*} mode= x y w h; [[ $2 = *:* ]] && mode=${2#*:}; IFS=, read -r x y w h <<< "$3"; shift 3
  [ -f "$tmp/$sheet.png" ] || key "$sheet"
  local wipe=(); for poly in "$@"; do wipe+=(-draw "polygon $poly"); done
  local trim=(-trim +repage); [[ $mode = *keep* ]] && trim=()
  magick "$tmp/$sheet.png" \( +clone -alpha extract -fill black "${wipe[@]}" \) -alpha off -compose CopyOpacity -composite \
    -crop "${w}x$h+$x+$y" +repage "${trim[@]}" "$tmp/$name.png"
  save "$name" "$mode"
}

# face <лист> <имя> <x>,<y>,<ширина>,<высота> <y1>,<y2>,<y3>: голова зрительницы. Шею стираем: её даёт халат, а челюсть замыкаем
# штрихом, иначе подбородок растёкся бы по груди. y1…y3 — где челюсть у шеи, на полпути и в самом низу. Пурпур в бигуди красим в цвет волос.
face() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  local sheet=$1 name=$2 x y w h a b c; IFS=, read -r x y w h <<< "$3"; IFS=, read -r a b c <<< "$4"
  [ -f "$tmp/$sheet.png" ] || key "$sheet"
  magick "assets/raw/$sheet.png" -crop "${w}x$h+$x+$y" +repage "$tmp/$name.raw.png"
  magick "$tmp/$sheet.png" -crop "${w}x$h+$x+$y" +repage "$tmp/$name.png"
  # Пурпур темнее фона — это тень внутри бигуди, а не просвет.
  magick "$tmp/$name.png" "$tmp/$name.raw.png" -channel RGBA -fx \
    'vv=max(v.r,v.b); tint=min(v.r,v.b)-v.g; hole=tint>0.07&&vv<0.86; channel(hole?vv*0.62:u.r, hole?vv*0.36:u.g, hole?vv*0.24:u.b, 0, hole?1:u.a)' "$tmp/$name.fix.png"
  magick "$tmp/$name.fix.png" \( +clone -alpha extract -fill black \
      -draw "path 'M 180,$((a - 34)) L 233,$((a - 3)) L 240,$((a + 5)) Q 262,$((b - 1)) 282,$((b + 8)) Q 322,$((c + 5)) 360,$((c + 5)) Q 398,$((c + 5)) 438,$((b + 8)) Q 464,$((b - 4)) 484,$((a + 1)) L 492,$((a - 9)) L 560,$((a - 34)) L 620,$h L 130,$h Z'" \) \
    -alpha off -compose CopyOpacity -composite \
    -fill none -stroke '#0c0908' -strokewidth 8 -draw "stroke-linecap round path 'M 290,$((b + 6)) Q 324,$((c + 1)) 360,$((c + 1)) Q 396,$((c + 1)) 430,$((b + 6))'" "$tmp/$name.done.png"
  mv "$tmp/$name.done.png" "$tmp/$name.png"
  save "$name" keep
}

# save <имя> [приписка]: вырезанное лежит в $tmp, без полей. Кусок — в assets/raw/parts, остальное — в assets/sprites.
save() {
  local name=$1 mode=${2:-}
  if [[ $mode = *part* ]]; then mkdir -p assets/raw/parts; cp "$tmp/$name.png" "assets/raw/parts/$name.png"; echo "$name $(magick identify -format '%wx%h' "$tmp/$name.png") кусок"; return 0; fi
  local side=520 turn=(); [[ $mode = *keep* ]] && side=760; [[ $mode = *wide* ]] && side=1024; [[ $mode = *huge* ]] && side=1800; [[ $mode = *flip* ]] && turn=(-flop)
  magick "$tmp/$name.png" "${turn[@]}" -resize "${side}x$side>" "${webp[@]}" "assets/sprites/$name.webp"
  echo "$name $(magick identify -format '%wx%h' "$tmp/$name.png") $(($(wc -c < "assets/sprites/$name.webp") / 1024))K"
}

# pillar <лист> <имя[:up]> <x>,<y>,<ширина>,<высота> <y куска>,<высота куска> <раз>: опора. Под её верхом кусок ствола повторяется вниз:
# до воды далеко, а растянутая картинка видна сразу. :up — повторять вверх: так из одной сетки выходит длинная.
pillar() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  local sheet=$1 name=${2%%:*} x y w h py ph more=(); IFS=, read -r x y w h <<< "$3"; IFS=, read -r py ph <<< "$4"
  [ -f "$tmp/$sheet.png" ] || key "$sheet"
  magick "$tmp/$sheet.png" -crop "${w}x$h+$x+$y" +repage "$tmp/$name.end.png"
  magick "$tmp/$sheet.png" -crop "${w}x$ph+$x+$py" +repage "$tmp/$name.piece.png"
  for ((i = 0; i < $5; i++)); do more+=("$tmp/$name.piece.png"); done
  if [[ $2 = *:up* ]]; then more+=("$tmp/$name.end.png"); else more=("$tmp/$name.end.png" "${more[@]}"); fi
  magick "${more[@]}" -background none -append -trim +repage "$tmp/$name.png"
  save "$name" wide
}

# scene <имя> [ширина]: фон миниигры, целая картинка без вырезания.
scene() {
  [ -n "$only" ] && [ "$only" != "$1" ] && return 0
  magick "assets/raw/$1.png" -resize "${2:-1600}x" "${webp[@]}" -quality 80 "assets/sprites/$1.webp"
  echo "$1 $(magick identify -format '%wx%h' "assets/sprites/$1.webp") $(($(wc -c < "assets/sprites/$1.webp") / 1024))K"
}

# post: колода бобра — тот же прикордонний стовп. Остриё и кусок полос, который повторяется без шва.
post() {
  [ -n "$only" ] && [ "$only" != sheet_map ] && return 0
  local big=(magick "$tmp/map_post.png" -filter Lanczos -resize 300%)
  "${big[@]}" -crop 222x181+251+4 +repage -resize 84x "$tmp/post_tip.png"; "${big[@]}" -crop 222x215+251+400 +repage -resize 84x81! "$tmp/post_tile.png"
  save post_tip; save post_tile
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
post
sheet sheet_emblems    3x2 emblem_kharkiv emblem_zaporizhzhia emblem_kherson emblem_donetsk emblem_luhansk:solid emblem_crimea
sheet sheet_catch      3x2 fly_cheese fly_jar fly_paper fly_envelope fly_coffee fly_melon
sheet sheet_mines      3x2 mine_mound:solid mine_hole:solid mine_found:solid mine_bone:solid mine_boot:solid mine_can:solid
sheet sheet_misc       2x2 house_5 cafe_table cat_peek cardboard
sheet arestovych_guest 1x1 chair_arestovych
sheet sheet_beavers    1x2 beaver_push:soil beaver_team:soil+wide
sheet sheet_tow        1x3 tow_ship:wide tow_bridge:wide shelf:wide
sheet sheet_cotton     2x2 cotton_1 cotton_2 cotton_3 no_smoking
sheet sheet_trophies   3x2 trophy_concrete trophy_cherries trophy_raccoon trophy_salt trophy_marmot beaver_break
sheet sheet_props      3x2 flipchart signboard:glow plaque medal seal mine_sign:solid+part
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
# Миниигры.
cutout sheet_vip vip_deputy     80,100,690,1412
cutout sheet_vip vip_prosecutor 764,100,668,1412  '1330,900 1460,900 1460,1130 1330,1130' '1300,90 1460,90 1460,600 1300,600'
cutout sheet_vip vip_judge      1340,100,710,1412 '1330,540 1440,540 1440,880 1330,880'
cutout sheet_vip vip_major      2050,100,560,1412
sheet sheet_fit2       3x2 fit_snowman fit_gnome fit_scarecrow fit_cactus fit_mannequin fit_lamp
sheet sheet_tools      3x2 btn_up btn_down stamp_yes stamp_no card_back card_face
sheet sheet_hands      3x1 hand_left:wide tie:wide hand_right:wide
cutout sheet_van gate_post  100,1430,430,720
cutout sheet_van gate_arm:wide 570,1630,1070,180
cutout sheet_bridge span_arch:wide 40,420,830,440
cutout sheet_bridge span_flat:wide 880,620,800,240
pillar sheet_bridge bridge_pier    80,1230,345,498 1463,265 5
cutout sheet_bridge span_broken:wide 430,1290,828,530
cutout sheet_bridge span_stub      850,1290,405,424
cutout sheet_bridge splash         1262,1280,420,590
cutout sheet_flamingo2 flamingo_fly_1:keep 138,106,1006,770 '640,866 1010,866 1010,880 640,880'
cutout sheet_flamingo2 flamingo_fly_2:keep 1366,28,1006,770
cutout sheet_flamingo2 flamingo_buoy 318,864,645,745
cutout sheet_flamingo2 flamingo_wet  1505,950,680,610
cutout sheet_dam bank_left:wide  90,460,800,890
pillar sheet_dam dam_pier        985,460,720,807 939,328 3
cutout sheet_dam bank_right:wide 1790,250,810,1100
cutout sheet_beaver2 beaver_walk_1:keep 83,72,716,707
cutout sheet_beaver2 beaver_walk_2:keep 899,72,716,707
cutout sheet_beaver2 beaver_hold:keep   1714,75,716,707
cutout sheet_beaver2 beaver_swim:keep   71,832,716,707
cutout sheet_beaver2 beaver_joy:keep    899,879,716,707
cutout sheet_beaver2 beaver_salute:keep 1714,890,716,707
scene road_home
scene road_alps
scene road_monaco
scene bg_dnipro
scene bg_strait
scene bg_vlk
scene bg_table
car tck_van
car tck_police_left  '191,334.500 209.500,343 202,370 183,361.500'
car tck_police_right '967.500,337.500 991.500,327 998,354 975,363.500'
# Зрительница «Арестовалола» собрана из шести голов и четырёх халатов: кадр у каждой части свой, но общий на все позы.
face sheet_heads viewer_asleep 111,27,720,760 669,690,711
face sheet_heads viewer_sleepy 888,27,720,760 669,690,711
face sheet_heads viewer_calm 1675,27,720,760 669,690,711
face sheet_heads viewer_worried 103,822,720,760 669,690,711
face sheet_heads viewer_scared 888,822,720,760 669,690,711
face sheet_heads viewer_panic 1674,822,720,760 684,712,738
cutout sheet_viewer curler_1 1090,199,133,121
cutout sheet_viewer curler_2 1530,225,134,132
cutout sheet_robes robe_calm:keep 144,100,1060,730
cutout sheet_robes robe_nervous:keep 1297,92,1060,730
cutout sheet_robes robe_panic:keep 143,868,1060,730
cutout sheet_robes robe_asleep:keep 1297,913,1060,730
# Фургон до Монако: сейф вместо чемодана, и купюры, которые из него летят.
cutout sheet_van2 van:part 60,110,1610,1140
cutout sheet_van2 note_1 80,1690,240,180
cutout sheet_van2 note_2 345,1690,230,180
cutout sheet_van2 note_3 615,1690,230,180
cutout sheet_van2 note_4 870,1690,230,180
sheet sheet_feathers   3x2 feathers_1:wide feathers_2:wide flamingo_proud feather_1 feather_2 feather_3
# «Навігатор»: трактор и танк со спины, дорога лёжа и стоя.
sheet sheet_towback    2x1 tow_tractor tow_tank
scene bg_route
scene bg_route_tall 1200
cutout sheet_runaway bear_away_1:keep 188,80,520,720
cutout sheet_runaway bear_away_2:keep 969,80,520,720
cutout sheet_runaway bear_fly    1768,66,640,700
cutout sheet_runaway bear_net    90,860,640,790
cutout sheet_runaway bear_toilet:part 990,940,520,700
cutout sheet_runaway bear_yield:part 1790,890,640,760
sheet sheet_obstacles  3x2 road_mine:soil road_hedgehog road_cow road_washer road_sunflowers:soil road_post
scene bg_wall
# «Стіна»: руки. Кадр у каждой ровно по рукаву: выше его продолжает стиль .mini-wall__arm.
cutout sheet_grab grab_suit:keep        134,73,460,625
cutout sheet_grab grab_rich:keep        808,73,460,625
cutout sheet_grab grab_mason:keep       1452,73,460,625
cutout sheet_grab grab_suit_brick:keep  137,727,460,625
cutout sheet_grab grab_rich_brick:keep  817,727,460,625
cutout sheet_grab grab_mason_brick:keep 1460,727,460,625
cutout sheet_grab grab_suit_ouch:keep   134,1367,460,625
cutout sheet_grab grab_rich_ouch:keep   810,1367,460,625
cutout sheet_grab grab_mason_ouch:keep  1454,1367,460,625
cutout sheet_bricks brick_1 193,95,567,295
cutout sheet_bricks brick_2 964,95,567,295
cutout sheet_bricks brick_3 1736,95,567,295
cutout sheet_bricks brick_4 193,481,567,295
cutout sheet_bricks brick_5 964,481,567,295
cutout sheet_bricks brick_6 1736,481,567,295
cutout sheet_bricks brick_pallet 250,921,855,685
cutout sheet_bricks wall_board   1402,867,847,740
scene bg_desk
# «Склади мапу»: лист, рука с маркером и синяя изолента.
cutout sheet_desk map_paper:wide 91,172,1209,1318
cutout sheet_desk hand_marker:wide+flip 1384,216,1026,733
cutout sheet_desk tape_1 1833,1078,318,112
cutout sheet_desk tape_2 1833,1217,318,108
cutout sheet_desk tape_3 1833,1352,318,110
cutout sheet_desk tape_roll 1370,1055,423,425
# «Єнот летить додому»: єнот на дроне, медведи-акробаты на плоту из пралок, сетка под аэростатом и шапки.
# Остальное с листа sheet_drone — эскизы других игр, в игру не идут.
sheet sheet_drone      3x2 drone_glad drone_fear yaga:part hay_bear:part granny:part tomatoes:part
cutout sheet_pyramid bear_base_1:keep 129,114,573,688
cutout sheet_pyramid bear_base_2:keep 961,114,573,688
cutout sheet_pyramid bear_base_3:keep 1793,114,573,688
sheet sheet_pyramid    3x2 - - - bear_raft bear_wet bear_swing
cutout sheet_balloon balloon:wide 190,97,2144,725
cutout sheet_balloon fur_hat_1:part 866,1083,764,354
cutout sheet_balloon fur_hat_2 1774,1052,642,433
pillar sheet_balloon net:up 70,1215,700,385 1215,114 17
sheet sheet_caught     3x2 bear_caught raccoon_net raccoon_wet raccoon_jump raccoon_home drone_free
# Берега срезаны по воде: ниже неё земли не видно.
cutout sheet_home bank_home:huge+soil 0,60,2496,1415
scene bg_river 2000
cutout sheet_cage bank_cage:huge+soil 41,575,2414,800 '2250,1376 2456,1316 2456,1376'
# Кабинет для мініпокера: комнату, сукно и борт разводит по местам src/ui/minis/poker.ts.
scene bg_poker 2000
sheet sheet_poker      3x2 chips_tower - chip deal_paper - cola
