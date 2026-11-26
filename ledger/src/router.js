// A tiny router: method + path pattern -> handler. Patterns are literal paths with
// :name parts, like '/agreements/:id'.
//
// A route is { method, path, handler, signedIn }:
//   signedIn  true when only a signed-in person may use it (others go to /sign-in)
//   handler   async (ctx) -> Response, where ctx = { request, env, url, params, person, db }

function compile(path) {
  const keys = [];
  const pattern = path.split('/').map((part) => {
    if (part.startsWith(':')) { keys.push(part.slice(1)); return '([^/]+)'; }
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/');
  return { re: new RegExp(`^${pattern}$`), keys };
}

export function createRouter(routes) {
  const compiled = routes.map((r) => ({ ...r, ...compile(r.path) }));
  const seen = new Set();
  for (const r of compiled) {
    const id = `${r.method} ${r.path}`;
    if (seen.has(id)) throw new Error(`route ${id} is registered twice`);
    seen.add(id);
  }
  return {
    routes,
    // Returns { route, params } or null.
    match(method, pathname) {
      for (const r of compiled) {
        if (r.method !== method) continue;
        const m = pathname.match(r.re);
        if (m) {
          const params = {};
          r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
          return { route: r, params };
        }
      }
      return null;
    },
  };
}
