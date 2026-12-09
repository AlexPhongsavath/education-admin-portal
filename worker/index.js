/**
 * Admin portal Worker: serves the built portal (dist/) and forwards /api/* to the backend Worker
 * over the API service binding, with the browser's host in x-forwarded-host. The backend answers
 * /api/platform/* only when that host is in PLATFORM_HOSTS (admin.<base>).
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const headers = new Headers(request.headers);
      headers.set("x-forwarded-host", url.host); // always overwrite: never trust one sent by the browser
      return env.API.fetch(new Request(request, { headers }));
    }
    return env.ASSETS.fetch(request);
  },
};
