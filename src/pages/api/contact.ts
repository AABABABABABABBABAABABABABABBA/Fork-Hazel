import type { APIRoute } from "astro";
import { reviewContact } from "../../lib/contact";
import { env } from "../../lib/env";
import { saveContactMessage } from "../../lib/site-data";
import { getVisitorIp } from "../../lib/visitors";

const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 5;
const hits = new Map<string, number[]>();

const noStore = {
    "Cache-Control": "private, no-store"
};

function limited(ip: string): boolean {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
    if (recent.length >= LIMIT) {
        hits.set(ip, recent);
        return true;
    }
    recent.push(now);
    hits.set(ip, recent);
    return false;
}

/**
 * Compares the browser Origin to the Host the visitor used, not the internal socket URL.
 */
function isCrossOrigin(request: Request): boolean {
    const origin = request.headers.get("origin");
    if (!origin) return false;

    const host = env.TRUST_PROXY
        ? request.headers.get("x-forwarded-host") || request.headers.get("host")
        : request.headers.get("host");
    if (!host) return false;

    try {
        return new URL(origin).host !== host;
    } catch {
        return true;
    }
}

/**
 * Stores a contact note. Response codes stay generic so the client can use its own copy.
 */
export const POST: APIRoute = async ({ request, clientAddress }) => {
    if (isCrossOrigin(request)) {
        return Response.json({ error: "invalid" }, { status: 403, headers: noStore });
    }

    const ip = getVisitorIp(request, clientAddress, env.TRUST_PROXY);
    if (limited(ip)) {
        return Response.json({ error: "limited" }, { status: 429, headers: noStore });
    }

    let raw = "";
    try {
        raw = await request.text();
    } catch {
        return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
    }
    if (raw.length > 8000) {
        return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
    }

    let body: unknown;
    try {
        body = JSON.parse(raw);
    } catch {
        return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
    }
    if (!body || typeof body !== "object") {
        return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
    }

    const decision = reviewContact(body);
    if (decision.action === "ignore") {
        return Response.json({ ok: true }, { headers: noStore });
    }
    if (decision.action === "reject") {
        return Response.json({ error: "invalid" }, { status: 400, headers: noStore });
    }

    try {
        await saveContactMessage(decision);
        return Response.json({ ok: true }, { headers: noStore });
    } catch (error) {
        console.error("Contact form error:", error);
        return Response.json({ error: "unavailable" }, { status: 500, headers: noStore });
    }
};
