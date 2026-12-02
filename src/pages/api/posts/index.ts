import type { APIRoute } from "astro";
import { contentCacheControl } from "../../../lib/http-cache";
import { listPosts } from "../../../lib/posts";

/**
 * Blog index payload. Article HTML stays on the individual post response.
 */
export const GET: APIRoute = async () => {
    const posts = await listPosts();
    return Response.json(posts, {
        headers: { "Cache-Control": contentCacheControl }
    });
};
