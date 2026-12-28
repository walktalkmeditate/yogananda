export async function trackEvent(params: {
  request: Request;
  umamiHost: string;
  websiteId: string;
  name: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  const { request, umamiHost, websiteId, name, data } = params;
  const url = new URL(request.url);

  const payload = {
    type: "event",
    payload: {
      website: websiteId,
      hostname: url.hostname,
      url: url.pathname + url.search,
      referrer: request.headers.get("Referer") ?? "",
      language: request.headers.get("Accept-Language")?.split(",")[0] ?? "",
      screen: "",
      name,
      ...(data ? { data } : {}),
    },
  };

  try {
    await fetch(`${umamiHost.replace(/\/$/, "")}/api/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": request.headers.get("User-Agent") ?? "yogananda-worker",
        "X-Forwarded-For":
          request.headers.get("CF-Connecting-IP") ??
          request.headers.get("X-Forwarded-For") ??
          "",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // intentionally silent — analytics must never break a redirect
  }
}
