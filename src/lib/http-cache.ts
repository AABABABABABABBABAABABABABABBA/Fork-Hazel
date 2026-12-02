/** Shared Cache-Control values so document shells and JSON responses stay consistent. */
export const documentCacheControl = "public, max-age=60, stale-while-revalidate=600";

/** Content and feed payloads change only when the site is deployed or edited. */
export const contentCacheControl = "public, max-age=300, stale-while-revalidate=86400";
