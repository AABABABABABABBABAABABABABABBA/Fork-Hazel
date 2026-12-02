import { type CollectionEntry, getCollection, getEntry } from "astro:content";
import { postPath, sortPosts } from "./blog";

export type PostSummary = {
    id: string;
    title: string;
    subtitle: string;
    date: string;
    tags: string[];
    image: string | null;
    path: string;
};

export type PostDetail = PostSummary & {
    html: string;
};

function summarize(post: CollectionEntry<"posts">): PostSummary {
    return {
        id: post.id,
        title: post.data.title,
        subtitle: post.data.subtitle,
        date: post.data.date.toISOString(),
        tags: post.data.tags,
        image: post.data.image ?? null,
        path: postPath(post)
    };
}

/**
 * Blog index data. The HTML page lists these after a fetch instead of embedding them.
 */
export async function listPosts(): Promise<PostSummary[]> {
    return sortPosts(await getCollection("posts")).map(summarize);
}

/**
 * One post, including rendered markdown, for the client to place in the article shell.
 */
export async function readPost(id: string): Promise<PostDetail | null> {
    const post = await getEntry("posts", id);
    if (!post) return null;
    return {
        ...summarize(post),
        html: post.rendered?.html ?? ""
    };
}
