#!/bin/bash
# Музыка сцены: assets/raw/music_<сцена>.{webm,mp3,m4a} → assets/music/<сцена>.m4a
#   tools/music.sh                                    все треки, как сейчас в игре
#   tools/music.sh <сцена>                            один из них
#   tools/music.sh <сцена> <начало, с> <конец, с> [хвост, с] [склейка, с] [кривая]
# В игре трек звучит по кругу. Без хвоста — от начала до конца и снова с начала.
# С хвостом — круг в такт, без паузы: отзвук после конца подмешивается в начало, а по краям файла остаётся запас
# в 0,1 с (браузеры по-разному обрезают края AAC). Напечатанную длину круга впиши в LOOPS в src/ui/music.ts.
# Со склейкой — тоже круг в такт, но из середины трека, где после конца куска звучит почти то же, что после начала:
# последние доли секунды переходят в то, что было перед началом, и дальше трек идёт как шёл.
# Кривая tri — если оба места совпадают до волны, иначе qsin: с ней на склейке нет провала громкости.
# Громкость у всех одна, −16 LUFS: исходники отличаются почти на 4 дБ, и переход между героями был бы скачком.
# AAC, а не Opus: его играют все браузеры, включая старые айфоны. Метаданные исходника не переносятся.
set -euo pipefail
cd "$(dirname "$0")/.."

make() {
  local id=$1 from=$2 to=$3 tail=${4:-0} join=${5:-0} curve=${6:-qsin} raw out="assets/music/$1.m4a" cut loud gain len
  raw=$(ls assets/raw/music_"$id".* | head -1)
  cut="[0:a]atrim=$from:$to,asetpts=N/SR/TB"
  if [ "$tail$join" != 00 ]; then
    len=$(echo "$to - $from" | bc)
    if [ "$join" != 0 ]; then
      cut="[0:a]atrim=$from:$(echo "$to - $join" | bc),asetpts=N/SR/TB[body];[0:a]atrim=$(echo "$to - $join" | bc):$to,asetpts=N/SR/TB,afade=t=out:d=$join:curve=$curve[old]"
      cut="$cut;[0:a]atrim=$(echo "$from - $join" | bc):$from,asetpts=N/SR/TB,afade=t=in:d=$join:curve=$curve[new]"
      cut="$cut;[old][new]amix=inputs=2:duration=first:normalize=0[joint];[body][joint]concat=n=2:v=0:a=1,asplit=3[a][b][c]"
    else
      cut="$cut[body];[0:a]atrim=$to:$(echo "$to + $tail" | bc),asetpts=N/SR/TB[tail];[body][tail]amix=inputs=2:duration=first:normalize=0,asplit=3[a][b][c]"
    fi
    cut="$cut;[a]atrim=start=$(echo "$len - 0.1" | bc),asetpts=N/SR/TB[before];[c]atrim=end=0.1,asetpts=N/SR/TB[after];[before][b][after]concat=n=3:v=0:a=1"
  fi
  loud=$(ffmpeg -hide_banner -nostats -i "$raw" -filter_complex "$cut,ebur128" -f null - 2>&1 | awk '/I:/ {v=$2} END {print v}')
  gain=$(echo "-16 - ($loud)" | bc)
  ffmpeg -hide_banner -v error -y -i "$raw" -filter_complex "$cut,volume=${gain}dB" -map_metadata -1 \
    -c:a "$codec" -b:a "$rate" -movflags +faststart "$out"
  echo "$id: $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$out"), громкость была $loud LUFS${len:+, круг $len с}"
}

# Кодек Apple звучит чище встроенного, но есть только на Маке. Встроенному даём больше места.
codec=aac rate=128k; if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q ' aac_at '; then codec=aac_at rate=96k; fi
mkdir -p assets/music
if [ $# -ge 3 ]; then make "$@"; exit; fi
only=${1:-}
plan() { if [ -z "$only" ] || [ "$only" = "$1" ]; then make "$@"; fi; }
plan patron 0.25 107.6 &
# Громкая часть — ровно 128 долей при темпе 87. Тихое вступление (9,5 с) и концовка (25 с) не взяты:
# после перехода казалось бы, что музыка пропала.
plan arestovych 9.515 97.791 1.6 &
plan zelensky 0.08 77.29 &
# 128 долей при темпе 125: через них трек повторяет сам себя до волны.
plan marathon 45.648 107.088 0 0.02 tri &
# 100 долей при темпе 76 и 144 доли при темпе 104: повторяется часть трека, но уже с другими деталями.
# У ТЦК поют: стык стоит в паузе, перед самым припевом, и слово не режет.
plan tck 60.982 139.929 0 0.15 &
plan partners 54.224 137.317 0 0.15 &
# Живой темп, без метронома. Круг от припева до припева, поэтому слова про деньги звучат сразу. Стык стоит перед
# пробежкой рояля: последний аккорд куплета гаснет, и она вступает из тишины, как в треке.
plan mindich 45.36 115.12 0 0.3 &
# 152 доли при темпе 111: через них трек повторяет сам себя почти до волны. Начинается с затихания, приветствие
# звучит на второй секунде, после фанфар. Навигатор его ждёт: WORDS в src/ui/music.ts.
plan border 43.75 125.912 0 0.1 tri &
wait
