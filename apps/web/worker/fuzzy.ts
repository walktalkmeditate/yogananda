export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (curr[j - 1] ?? 0) + 1,
        (prev[j] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[b.length] ?? 0;
}

export function suggest(
  target: string,
  candidates: string[],
  opts: { maxDistance?: number; maxResults?: number } = {},
): string[] {
  const maxDistance = opts.maxDistance ?? 2;
  const maxResults = opts.maxResults ?? 3;

  const scored = candidates
    .filter((c) => Math.abs(target.length - c.length) <= maxDistance)
    .map((c) => ({ slug: c, d: levenshtein(target, c) }))
    .filter((x) => x.d <= maxDistance)
    .sort((a, b) => a.d - b.d || a.slug.localeCompare(b.slug));

  return scored.slice(0, maxResults).map((x) => x.slug);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Encode each path segment but preserve `/` separators, so a candidate like
// "d/rama" renders as href="/d/rama" rather than href="/d%2Frama".
function encodePath(s: string): string {
  return s.split("/").map(encodeURIComponent).join("/");
}

export function notFoundHtml(slug: string, suggestions: string[]): string {
  const safeSlug = escapeHtml(slug);
  const suggestBlock = suggestions.length
    ? `<p class="hint">Did you mean:</p><ul>${suggestions
        .map((s) => `<li><a href="/${encodePath(s)}">/${escapeHtml(s)}</a></li>`)
        .join("")}</ul>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Not found — yogananda.app</title>
<meta name="robots" content="noindex">
<style>
  body{font-family:Georgia,serif;max-width:34rem;margin:0 auto;padding:20vh 1.5rem 4rem;line-height:1.6;color:#d9d7d2;background:#121211}
  h1{font-weight:400;font-size:1.5rem;margin-bottom:1.5rem;overflow-wrap:anywhere}
  .hint{margin-top:0;color:#a3a19c}
  ul{padding-left:1.25rem}
  a{color:#f2b45c}
  .home{margin-top:3rem}
</style>
</head>
<body>
<h1>Nothing at /${safeSlug}</h1>
${suggestBlock}
<p class="home"><a href="/">Go to the altar</a></p>
</body>
</html>`;
}
