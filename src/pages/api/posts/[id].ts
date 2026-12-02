import type { APIRoute } from "astro";
import { contentCacheControl } from "../../../lib/http-cache";
import { readPost } from "../../../lib/posts";

/**
 * Returns one post as JSON, including rendered markdown, so the page shell stays empty.
 */
export const GET: APIRoute = async ({ params }) => {
    const id = params.id;
    if (!id) {
        return Response.json({ error: "not-found" }, { status: 404 });
    }

    const post = await readPost(id);
    if (!post) {
        return Response.json({ error: "not-found" }, { status: 404 });
    }

    return Response.json(post, {
        headers: { "Cache-Control": contentCacheControl }
    });
};
