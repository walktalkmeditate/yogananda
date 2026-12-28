import { describe, it, expect } from "vitest";
import { isReconPath } from "../../worker/recon";

describe("isReconPath", () => {
  describe("matches known recon patterns", () => {
    it.each([
      // #given dotfile probes observed in CF logs
      "/.env",
      "/.env.bak",
      "/.env.local",
      "/.env.prod",
      "/.env.save",
      "/.env.swp",
      "/.git/config",
      "/.gitconfig",
      "/.aws/credentials",
      "/.s3cfg",
      // #given WordPress / PHP probes
      "/wp-login.php",
      "/wp-admin/",
      "/wp/",
      "/wordpress/",
      "/xmlrpc.php",
      "/phpinfo.php",
      "/info.php",
      "/test.php",
      "/index.php",
      "/config.php",
      "/admin/.env",
      "/backend/.env",
      // #given KV / Elasticsearch / CouchDB / Parse probes
      "/_all_dbs",
      "/_cat/indices",
      "/_search",
      "/parse/classes/_User",
      // #given config-file probes
      "/docker-compose.yml",
      "/application.yml",
      "/config.json",
      "/aws-config.js",
      "/aws.config.js",
      "/server.js",
      "/app.js",
    ])("returns true for %s", (path) => {
      // #then
      expect(isReconPath(path)).toBe(true);
    });
  });

  // Contract: isReconPath is only consulted for paths that are NOT one of
  // the well-known intentional URL shapes (favicon, /_og/<slug>.png, robots
  // — those short-circuit upstream). So the negatives below are limited to
  // shapes that actually reach this check: root and slug-like paths.
  describe("does not match legitimate slug-shaped paths", () => {
    it.each([
      // #given root
      "/",
      // #given normal slugs (alphanumeric + hyphen)
      "/kriya",
      "/autobiography",
      "/d/rama",
      "/d/steven-ross",
      // #given a slug whose name overlaps with recon nouns but has no recon shape
      "/env",
      "/wp",
      "/admin",
    ])("returns false for %s", (path) => {
      // #then
      expect(isReconPath(path)).toBe(false);
    });
  });
});
