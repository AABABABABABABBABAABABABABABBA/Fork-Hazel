import type { APIRoute } from "astro";
import { contentCacheControl } from "../../lib/http-cache";
import { loadPublicContent } from "../../lib/public-content";

/**
 * Serves the site copy as JSON so pages can render it after load and caches can hold it.
 */
export const GET: APIRoute = async () => {
    const content = await loadPublicContent();
    return Response.json(content, {
        headers: { "Cache-Control": contentCacheControl }
    });
};
