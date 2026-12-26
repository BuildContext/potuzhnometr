#!/bin/bash
# Музыка сцены: assets/raw/music_<сцена>.webm → assets/music/<сцена>.m4a
#   tools/music.sh                                    все три трека, как сейчас в игре
#   tools/music.sh <сцена> <начало, с> <конец, с> [хвост, с]
# В игре трек звучит по кругу. Без хвоста — от начала до конца и снова с начала.
# С хвостом — круг в такт, без паузы: отзвук после конца подмешивается в начало, а по краям файла остаётся запас
# в 0,1 с (браузеры по-разному обрезают края AAC). Напечатанную длину круга впиши в LOOPS в src/ui/music.ts.
# Громкость у всех одна, −16 LUFS: исходники отличаются почти на 4 дБ, и переход между героями был бы скачком.
# AAC, а не Opus: его играют все браузеры, включая старые айфоны. Метаданные исходника не переносятся.
set -euo pipefail
cd "$(dirname "$0")/.."

make() {
  local id=$1 from=$2 to=$3 tail=${4:-0} raw="assets/raw/music_$1.webm" out="assets/music/$1.m4a" cut loud gain len
  cut="[0:a]atrim=$from:$to,asetpts=N/SR/TB"
  if [ "$tail" != 0 ]; then
    len=$(echo "$to - $from" | bc)
    cut="$cut[body];[0:a]atrim=$to:$(echo "$to + $tail" | bc),asetpts=N/SR/TB[tail];[body][tail]amix=inputs=2:duration=first:normalize=0,asplit=3[a][b][c]"
    cut="$cut;[a]atrim=start=$(echo "$len - 0.1" | bc),asetpts=N/SR/TB[before];[c]atrim=end=0.1,asetpts=N/SR/TB[after];[before][b][after]concat=n=3:v=0:a=1"
  fi
  loud=$(ffmpeg -hide_banner -nostats -i "$raw" -filter_complex "$cut,ebur128" -f null - 2>&1 | awk '/I:/ {v=$2} END {print v}')
  gain=$(echo "-16 - ($loud)" | bc)
  ffmpeg -hide_banner -v error -y -i "$raw" -filter_complex "$cut,volume=${gain}dB" -map_metadata -1 \
    -c:a "$codec" -b:a 96k -movflags +faststart "$out"
  echo "$id: $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$out"), громкость была $loud LUFS${len:+, круг $len с}"
}

# Кодек Apple звучит чище встроенного, но есть только на Маке.
codec=aac; if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q ' aac_at '; then codec=aac_at; fi
mkdir -p assets/music
if [ $# -ge 3 ]; then make "$@"; exit; fi
make patron 0.25 107.6 &
# Громкая часть — ровно 128 долей при темпе 87. Тихое вступление (9,5 с) и концовка (25 с) не взяты:
# после перехода казалось бы, что музыка пропала.
make arestovych 9.515 97.791 1.6 &
make zelensky 0.08 77.29 &
wait
