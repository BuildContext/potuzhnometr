#!/bin/bash
# Западные партнёры: четыре немецких ролика, assets/raw/partners/preview_*.mp3, режутся между словами.
#   tools/partners.sh
# Немецкие слова с украинскими подписями не совпадают нарочно.
# intro и 1-4 звучат там же, где у всех. talk_* герой говорит на обычные клики вместо бубнежа.
set -euo pipefail
cd "$(dirname "$0")/.."

while read -r name from to source; do
  ffmpeg -nostdin -hide_banner -v error -y -ss "$from" -to "$to" -i "assets/raw/partners/preview_$source.mp3" -c:a pcm_s16le "assets/raw/voice/partners_$name.wav"
  tools/voice.sh "partners_$name" </dev/null
done <<'CUTS'
intro   0.20  2.66  1
1       5.41  7.17  1
2       3.17  5.41  1
3       4.42  6.30  3
4       4.235 7.20  4
talk_1  0.16  1.10  4
talk_2  1.24  4.235 4
talk_3  0.10  3.60  2
talk_4  3.72  5.46  2
talk_5  0.12  1.765 3
talk_6  1.765 4.10  3
talk_7  0.20  1.40  1
talk_8  1.60  2.66  1
CUTS
