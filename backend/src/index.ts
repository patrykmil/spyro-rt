import { Hono } from "hono";
import { app } from "./app.js";

type VercelRequest = Request & { path?: string };

// Vercel's Hono preset rewrites the URL to "/" and puts the original path
// in request.path, so rebuild the Request before passing it to the app.
const handler = new Hono();
handler.all("*", (c) => {
  const raw = c.req.raw as VercelRequest;
  if (!raw.path) return app.fetch(raw);

  const url = new URL(c.req.url);
  const [pathname, query] = raw.path.split("?");
  url.pathname = pathname || "/";
  if (query) url.search = query;
  return app.fetch(new Request(url, raw));
});

export default handler;
