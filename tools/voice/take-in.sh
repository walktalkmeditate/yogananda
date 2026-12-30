# Sends the mini what is written to private/voice/queue, brings back every batch it has finished, and listens to it.
# A chapter that is whole by then is finished too, and the site can play it.
#
#     VOICE_MAC=user@address sh tools/voice/take-in.sh

: "${VOICE_MAC:?say where the mini is, as user@address}"
cd "$(dirname "$0")/../.." || exit 1
queue=private/voice/queue
python=~/GitHub/momentmaker/thepilgrimage/tools/ink-film/.venv/bin/python
mkdir -p "$queue/rendered"
for script in "$queue"/*.md; do
  name=$(basename "$script" .md)
  [ -f "$queue/$name.sent" ] && continue
  rex -S "$VOICE_MAC" cp "$queue/$name.direction.json" ":altar-voice/queue/$name.direction.json" &&
    rex -S "$VOICE_MAC" cp "$script" ":altar-voice/queue/$name.md" && touch "$queue/$name.sent" && echo "sent $name"
done
chapters=""
for sent in "$queue"/*.sent; do
  name=$(basename "$sent" .sent)
  [ -f "$queue/$name.taken" ] && continue
  rex -S "$VOICE_MAC" cp ":altar-voice/queue/$name.done" "$queue/$name.done" 2>/dev/null || continue
  slug=$(cat "$queue/$name.done")
  rex -S "$VOICE_MAC" cp -r ":Projects/thepilgrimage/output/narration/$slug" "$queue/rendered" &&
    python3 tools/voice/collect.py "$queue/$name.reading.json" "$queue/rendered/$slug" "${name%%-*}" && touch "$queue/$name.taken" && chapters="$chapters ${name%%-*}"
done
for chapter in $(echo "$chapters" | tr ' ' '\n' | sort -u); do
  "$python" tools/voice/hear.py "$chapter" 2>/dev/null
  case $chapter in ch*) "$python" tools/voice/finish.py "${chapter#ch}" && "$python" tools/voice/sentences.py "${chapter#ch}" 2>/dev/null ;; esac
done
