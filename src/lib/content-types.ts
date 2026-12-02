import type about from "../config/about.json";
import type copy from "../config/copy.json";
import type links from "../config/links.json";
import type projects from "../config/projects.json";
import type site from "../config/site.json";
import type skills from "../config/skills.json";

export type SiteCopy = typeof copy;

export type PublicButton = {
    src: string;
    href: string | null;
    iframe: boolean;
    alt: string;
};

export type OwnerButton = {
    src: string;
    alt: string;
    hint: string;
    copied: string;
    failed: string;
    embed: string;
};

/**
 * Payload returned by /api/content and rendered in the browser.
 * Head metadata stays in the document; this object is the body copy.
 */
export type PublicContent = {
    header: typeof site.header;
    profile: typeof site.profile;
    stats: typeof site.stats;
    about: typeof about;
    skills: typeof skills;
    projects: typeof projects;
    links: typeof links;
    buttons: {
        owner: OwnerButton;
        items: PublicButton[];
        counterTitle: string;
    };
    copy: SiteCopy;
    source: {
        label: string;
        url: string;
    };
};
