# Runs on the mini, and records whatever is in ~/altar-voice/queue, one batch after another, for as long as it is left on:
#
#     sh ~/altar-voice/record.sh
#
# A batch is NAME.md and NAME.direction.json, as script.py --batches writes them. NAME.done says which folder it went to.
# That Mac stops a program that takes too much memory, so each batch waits until there is some to spare, and is tried
# three times. It can be stopped and started again at any moment, and loses at most the batch it was on.
queue=~/altar-voice/queue
cd ~/Projects/thepilgrimage || exit 1

calm() {
  steady=0
  while [ $steady -lt 4 ]; do
    if [ "$(sysctl -n kern.memorystatus_vm_pressure_level)" = 1 ]; then steady=$((steady + 1)); else steady=0; fi
    sleep 10
  done
}

next() {
  for script in "$queue"/*.md; do
    name=$(basename "$script" .md)
    [ -f "$script" ] && [ ! -f "$queue/$name.done" ] && [ ! -f "$queue/$name.failed" ] && echo "$name" && return
  done
}

while true; do
  name=$(next)
  if [ -z "$name" ]; then sleep 60; continue; fi
  for try in 1 2 3; do
    slug=yogananda-$name-$(date +%m%d%H%M)
    calm
    echo "$(date '+%m-%d %H:%M') $name, try $try"
    tools/voxcpm/.venv/bin/python tools/voice-clone/clone_tts.py --ref ~/altar-voice/refs/breath.wav --cfg 2.6 --takes 3 \
      --seed "$(($(printf %s "$name$try" | cksum | cut -d' ' -f1) % 1000000))" \
      --file "$queue/$name.md" --direction "$queue/$name.direction.json" --slug "$slug" > "$queue/$name.log" 2>&1
    if [ -f "output/narration/$slug/manifest.json" ]; then
      echo "$slug" > "$queue/$name.done"
      break
    fi
  done
  [ -f "$queue/$name.done" ] || touch "$queue/$name.failed"
done
