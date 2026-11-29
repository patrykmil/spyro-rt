import { Hono } from "hono";
import { app } from "./app";

// Vercel's Hono preset looks for a default export in src/index.ts that imports hono.
const handler = new Hono();
handler.all("*", (c) => app.fetch(c.req.raw));

export default handler;
