import { defineMiddleware } from "astro:middleware";
import { documentCacheControl } from "./lib/http-cache";
import "./lib/env";

/**
 * Forces environment validation before any route can serve a partially configured application,
 * and lets document shells be cached. JSON routes set their own Cache-Control.
 */
export const onRequest = defineMiddleware(async (_context, next) => {
    const response = await next();
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") || response.headers.has("Set-Cookie")) {
        return response;
    }

    response.headers.set("Cache-Control", documentCacheControl);
    response.headers.delete("CDN-Cache-Control");
    return response;
});
