#!/bin/bash
# Вилла и роскошь вокруг Міндіча: рисует tools/villa.ts, в игру идут готовые картинки.
# Вектором их ставить нельзя: Safari рисовал сотни пачек заново при каждом движении героя,
# и сцена шла в 2,5 раза медленнее соседних.
# Нужны rsvg-convert (brew install librsvg) и ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
node tools/villa.ts "$tmp"
# make <имя> <ширина>: вдвое больше, чем на обычном ноутбуке, чтобы на плотном экране контур был чётким
make() {
  rsvg-convert -w "$2" "$tmp/$1.svg" -o "$tmp/$1.png"
  magick "$tmp/$1.png" -strip -quality 84 -define webp:method=6 -define webp:alpha-quality=95 "assets/sprites/$1.webp"
}
make bg_6 2560 & make riches 2580 & wait
