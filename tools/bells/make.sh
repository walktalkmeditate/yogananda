# Makes the bells of a sitting, private/bells/NAME.mp3, from the recordings in private/bells/from.
#
#     sh tools/bells/make.sh
#
# A sitting is one long recording that the browser puts together itself, out of silence and bells, so that they ring with
# the phone locked: apps/web/src/sound/track.ts. For that every frame has to stand alone (no reservoir, no header) and
# last as long as one of its silence (24,000 samples a second, in mono). Each ends in a fade, because some were cut short.

cd "$(dirname "$0")/../../private/bells" || exit 1
loudness() { ffmpeg -hide_banner -nostats -i "$1" -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \(.*\) dB/\1/p'; }
for pair in temple:temple-bell yoga:yoga-chime clear:clear-ring burma:burma-bell echo:echo-chime; do
  name=${pair%%:*} from=from/${pair#*:}.aac
  long=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$from")
  up=$(echo "-3 - ($(loudness "$from"))" | bc)
  fade=$(echo "$long * 0.55" | bc)
  ffmpeg -v error -y -i "$from" -af "highpass=f=70,volume=${up}dB,afade=t=out:st=$(echo "$long - $fade" | bc):d=$fade:curve=qsin" \
    -ac 1 -ar 24000 -c:a libmp3lame -b:a 64k -reservoir 0 -write_xing 0 -id3v2_version 0 -map_metadata -1 "$name.mp3" &&
    echo "$name $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$name.mp3")s $(wc -c < "$name.mp3") bytes"
done
