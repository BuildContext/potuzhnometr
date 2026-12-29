#!/bin/bash
# Реплики героев: assets/raw/voice/<сцена>_<intro|1|2…>.{mp3,m4a} → assets/voice/<сцена>_<…>.m4a
#   tools/voice.sh <имя> …    одна или несколько, например zelensky_2 patron_map_1
#   tools/voice.sh all        все, кроме готовых marathon_1…4 и tck_1…4: их пользователь просил не трогать
# intro звучит при входе к герою, 1, 2, 3… — по очереди на попапах с бонусом. Сколько файлов положишь, столько и будет.
# talk_1, talk_2… — вместо бубнежа на клики. Есть у партнёров, их режет tools/partners.sh.
# Без intro герой здоровается любой из своих реплик: так у телемарафона и ТЦК.
# map_1, map_2 — что герой говорит у карты. border_… — навигатор, border_crimea — диктор вокзала. Герои у карты сгенерированы, шума нет.
# Громкость у всех одна, −16 LUFS. У Зеленского она скачет ещё и внутри фразы, до 9 дБ между словами, и слышен зал:
# его реплики сначала чистятся от шума, а тихие слова поднимаются. Обрезаются только края, порядок слов не трогаем.
set -euo pipefail
cd "$(dirname "$0")/.."

codec=aac; if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q ' aac_at '; then codec=aac_at; fi
# Слышно ровно, если между словами не больше 3 дБ. Компрессор тут не годится: вместе с тихими словами он поднимает и шум.
soft="acompressor=threshold=0.12:ratio=2:attack=8:release=120:knee=4"
quiet="silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.03"

# Ручка громкости: «с:дБ с:дБ …», между точками плавно.
ride() {
  echo "$1" | awk '{
    e = ""; n = split($0, p, " "); split(p[n], z, ":"); e = z[2]
    for (i = n - 1; i >= 1; i--) { split(p[i], a, ":"); split(p[i + 1], b, ":"); e = sprintf("if(lt(t,%s),%s+(t-%s)*%.3f,%s)", b[1], a[2], a[1], (b[2] - a[2]) / (b[1] - a[1]), e) }
    printf "volume=\x27pow(10,(%s)/20)\x27:eval=frame", e }'
}

loudness() { ffmpeg -hide_banner -nostats -i "$1" -af ebur128 -f null - 2>&1 | awk '/I:/ {v=$2} END {print v}'; }

make() {
  local name=$1 raw work clean was gain pass
  raw=$(ls assets/raw/voice/"$name".* | head -1); work=$(mktemp -t voice.XXXXXX).wav
  case $name in
    # После «року» в записи обрывок следующего слова.
    zelensky_intro) clean="afftdn=nr=12:nf=-40,atrim=0.1:3.07,asetpts=N/SR/TB,$soft" ;;
    # Зал почти вровень с голосом. Шумодав учится на хвосте записи, где слов уже нет: для этого звук разворачивается,
    # а потом возвращается. «Те» вдвое тише, чем «думай».
    zelensky_1) clean="areverse,asendcmd=c='0.03 afftdn@n sn start; 0.70 afftdn@n sn stop',afftdn@n=nr=20:nf=-24,areverse,atrim=0.3:1.72,asetpts=N/SR/TB,$(ride "0:0 0.6:0 0.68:6"),$soft" ;;
    # «Дуже» вчетверо громче, чем «результат».
    zelensky_3) clean="afftdn=nr=12:nf=-36,$(ride "0:0 0.24:0 0.34:4 0.84:5 0.96:8"),$soft" ;;
    zelensky_[0-9]*) clean="afftdn=nr=12:nf=-42,$soft" ;;
    # Записи 27.12.2026 пользователь попросил оставить как есть: готовый файл заново не собирать.
    marathon_[0-9]*|tck_[0-9]*) echo "$name: не трогаю"; return ;;
    *) clean="$quiet,areverse,$quiet,areverse" ;;
  esac
  ffmpeg -hide_banner -v error -y -i "$raw" -vn -af "aresample=48000,aformat=channel_layouts=mono,highpass=f=85,$clean" -c:a pcm_f32le "$work"
  was=$(loudness "$work"); gain=$(echo "-16 - ($was)" | bc)
  # Потолок −1,5 дБ немного прижимает громкие места, поэтому второй проход добирает потерянное. Края короткие, вместо щелчка на обрезе.
  for pass in 1 2; do
    ffmpeg -hide_banner -v error -y -i "$work" -af "volume=${gain}dB,alimiter=limit=0.84:level=0:attack=2:release=40,afade=t=in:d=0.012,areverse,afade=t=in:d=0.03,areverse" \
      -map_metadata -1 -c:a "$codec" -b:a 80k -movflags +faststart "assets/voice/$name.m4a"
    gain=$(echo "$gain + (-16 - ($(loudness "assets/voice/$name.m4a")))" | bc)
  done
  rm -f "$work"
  echo "$name: $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 "assets/voice/$name.m4a"), громкость была $was, стала $(loudness "assets/voice/$name.m4a") LUFS"
}

mkdir -p assets/voice
[ $# -ge 1 ] || { sed -n 's/^# \{0,1\}//;2,5p' "$0"; exit 1; }
if [ "$1" = all ]; then set -- $(for f in assets/raw/voice/*; do n=$(basename "$f"); echo "${n%.*}"; done); fi
for n in "$@"; do make "$n" & done
wait
