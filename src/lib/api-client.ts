/**
 * Shared client fetch helper for authenticated StudioSpace API requests.
 * Always includes cookies (`credentials: "include"`) so the HTTPOnly
 * `studiospace_token` JWT rides along in both same-origin Next.js rewrite
 * and cross-origin CORS deployments. Retries once after re-minting the JWT
 * from the active BetterAuth session on HTTP 401.
 */
export async function apiFetch(
  url: string,
  options: RequestInit = {},
  { retryOn401 = true }: { retryOn401?: boolean } = {},
): Promise<Response> {
  const requestOptions: RequestInit = {
    cache: "no-store",
    ...options,
    credentials: "include",
  };

  let res = await fetch(url, requestOptions);

  if (res.status === 401 && retryOn401) {
    const refreshed = await fetch("/api/token", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    })
      .then((r) => r.ok)
      .catch(() => false);

    if (refreshed) {
      res = await fetch(url, requestOptions);
    }
  }

  return res;
}
