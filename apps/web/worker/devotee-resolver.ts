// Resolves /d/<slug> shortlinks against templeofjoy.org's devotee directory.
//
// Templeofjoy publishes its devotee directory as a static JSON file at build
// time. We fetch it through Cloudflare's edge cache (1-hour TTL), so the
// origin only sees ~one request per colo per hour. New devotees added on
// templeofjoy.org get a yogananda.app/d/<slug> shortcut for free, with no
// manual step here.

// Query param forces a fresh CF edge cache entry. Bump if you need to
// invalidate (e.g. after a templeofjoy schema change).
const DEVOTEES_URL = "https://templeofjoy.org/devotees.json?v=1";
const CACHE_TTL = 3600;

interface DevoteeLink {
  slug: string;
  url: string;
}

async function fetchDevotees(): Promise<DevoteeLink[]> {
  try {
    // cacheTtlByStatus prevents a transient 404 (e.g. during a templeofjoy
    // deploy window) from being cached at the edge for the full hour,
    // which would block /d/<slug> resolution until cache eviction.
    const res = await fetch(DEVOTEES_URL, {
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": CACHE_TTL, "300-399": 60, "400-499": 30, "500-599": 0 },
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.filter(
      (d): d is DevoteeLink =>
        typeof d === "object" &&
        d !== null &&
        typeof (d as DevoteeLink).slug === "string" &&
        typeof (d as DevoteeLink).url === "string",
    );
  } catch {
    return [];
  }
}

export async function resolveDevotee(slug: string): Promise<string | null> {
  const devotees = await fetchDevotees();
  const lower = slug.toLowerCase();
  const found = devotees.find((d) => d.slug.toLowerCase() === lower);
  return found?.url ?? null;
}

export async function listDevoteeSlugs(): Promise<string[]> {
  const devotees = await fetchDevotees();
  return devotees.map((d) => d.slug);
}
