// Short-circuit obvious recon scans before they hit D1, fuzzy matching, or
// analytics. Patterns derived from observed Cloudflare logs. The worker only serves dotless
// slugs and /d/<slug>; favicon and /_og/<slug>.png are handled BEFORE this
// check, so by the time we reach isReconPath any path with a dot is by
// definition not something we serve.
const RECON_PATH =
  /\.|(^|\/)(wp[-/]|wordpress|xmlrpc|_all_dbs|_cat\/|_search|parse\/classes\/)/i;

export function isReconPath(path: string): boolean {
  return RECON_PATH.test(path);
}
