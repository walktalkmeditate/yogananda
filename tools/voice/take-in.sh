# Sends the mini what is written to private/voice/queue, brings back every batch it has finished, and listens to it.
# A chapter that is whole by then is finished too, and the site can play it.
#
#     VOICE_MAC=user@address sh tools/voice/take-in.sh
#
# What the tools say about themselves goes to private/voice/queue/take-in.log. Anything that goes wrong is said here too,
# and tried again next time. Two at once would write over each other's files, so the second waits for the first.

: "${VOICE_MAC:?say where the mini is, as user@address}"
cd "$(dirname "$0")/../.." || exit 1
queue=private/voice/queue
log=$queue/take-in.log
python=~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python
mkdir -p "$queue/rendered"
[ -n "$ALONE" ] || ALONE=yes exec lockf -k "$queue/take-in.lock" sh tools/voice/take-in.sh

for script in "$queue"/*.md; do
  name=$(basename "$script" .md)
  [ -f "$queue/$name.sent" ] && continue
  rex -S "$VOICE_MAC" cp "$queue/$name.direction.json" ":altar-voice/queue/$name.direction.json" &&
    rex -S "$VOICE_MAC" cp "$script" ":altar-voice/queue/$name.md" && touch "$queue/$name.sent" && echo "sent $name"
done

there=$(ssh "$VOICE_MAC" 'ls altar-voice/queue') || exit 1
on_the_mini() { echo "$there" | grep -qx "$1"; }
for sent in "$queue"/*.sent; do
  name=$(basename "$sent" .sent)
  { [ -f "$queue/$name.taken" ] || [ -f "$queue/$name.failed" ]; } && continue
  if on_the_mini "$name.failed"; then
    touch "$queue/$name.failed"
    echo "$name could not be recorded: its $name.log on the mini says why, and script.py --batches writes it again"
  fi
  on_the_mini "$name.done" || continue
  rex -S "$VOICE_MAC" cp ":altar-voice/queue/$name.done" "$queue/$name.done" || continue
  slug=$(cat "$queue/$name.done")
  rex -S "$VOICE_MAC" cp -r ":Projects/thepilgrimage/output/narration/$slug" "$queue/rendered" &&
    python3 tools/voice/collect.py "$queue/$name.reading.json" "$queue/rendered/$slug" "${name%%-*}" && touch "$queue/$name.taken" &&
    { "$python" tools/voice/hear.py "${name%%-*}" 2>>"$log" || echo "$name was not listened to: see $log"; }
done

for chapter in $(tools/book/.venv/bin/python tools/voice/standing.py --to-finish); do
  name=$(printf 'ch%02d' "$chapter")
  { "$python" tools/voice/hear.py "$name" && "$python" tools/voice/hear_names.py "$name" && "$python" tools/voice/finish.py "$chapter" && "$python" tools/voice/sentences.py "$chapter"; } 2>>"$log" ||
    echo "chapter $chapter is recorded but was not finished: see $log"
done
