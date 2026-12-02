import type { APIRoute } from "astro";
import { readSiteData } from "../../lib/site-data";

/**
 * Returns bot-managed text with a short private cache so polling does not refetch every time.
 */
export const GET: APIRoute = async () => {
    try {
        const data = await readSiteData();
        return Response.json(data.lastUpdate, {
            headers: { "Cache-Control": "private, max-age=15" }
        });
    } catch (error) {
        console.error("Last update error:", error);
        return Response.json({ error: "Last update is unavailable." }, { status: 500 });
    }
};
