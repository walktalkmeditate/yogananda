/** What the apps leave on the site: recordings, which come from there when somebody wants them, and whatever is only for browsers and search engines. */
const STAYS = [/^voice\/(?!bell)/, /^card\b/, /^(?:sw\.js|umami\.js|_headers|robots\.txt|sitemap\.xml|manifest\.webmanifest|404\.html)$/, /^sideways\b/];

export const goesAlong = (path: string): boolean => !STAYS.some((one) => one.test(path));

/** A page in which the phone answers before anything else runs. */
export function withPhone(page: string): string {
  if (!page.includes("<head>")) throw new Error("This page has no head");
  return page.replace("<head>", '<head><script src="/phone.js"></script>');
}
