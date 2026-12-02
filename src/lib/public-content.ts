import { execFileSync } from "node:child_process";
import about from "../config/about.json";
import copy from "../config/copy.json";
import links from "../config/links.json";
import projects from "../config/projects.json";
import site from "../config/site.json";
import skills from "../config/skills.json";
import { loadButtons } from "./buttons";
import type { PublicContent } from "./content-types";

const ownerSrc = "/88x31/kayte.png";
let cachedCommit: string | undefined;

/**
 * Reads the deployed revision once so content requests do not spawn git every time.
 */
function currentCommit(): string {
    if (cachedCommit) return cachedCommit;
    const fromEnv = process.env.GITHUB_SHA?.slice(0, 7);
    try {
        cachedCommit = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], {
            encoding: "utf8"
        }).trim();
    } catch {
        cachedCommit = fromEnv || "source";
    }
    return cachedCommit;
}

/**
 * Assembles the public page payload from data files. Nothing here is written into the HTML body.
 */
export async function loadPublicContent(): Promise<PublicContent> {
    const commit = currentCommit();
    const commitUrl = commit === "source" ? site.repository : `${site.repository}/commit/${commit}`;
    const buttons = (await loadButtons()).filter((button) => button.src !== ownerSrc);
    const ownerAlt = copy.buttons.ownerAlt;
    const ownerImage = new URL(ownerSrc, site.meta.siteUrl).href;

    return {
        header: site.header,
        profile: site.profile,
        stats: site.stats,
        about,
        skills,
        projects,
        links,
        buttons: {
            owner: {
                src: ownerSrc,
                alt: ownerAlt,
                hint: copy.buttons.copy,
                copied: copy.buttons.copied,
                failed: copy.buttons.failed,
                embed: `<a href="${site.meta.siteUrl}"><img src="${ownerImage}" alt="${ownerAlt.replaceAll('"', "&quot;")}"></a>`
            },
            items: buttons.map((button) => ({
                src: button.src,
                href: button.href,
                iframe: button.iframe,
                alt:
                    button.alt ??
                    decodeURIComponent(button.src.split("/").pop() || "button").replace(
                        /\.[^.]+$/,
                        ""
                    )
            })),
            counterTitle: copy.buttons.counterTitle
        },
        copy,
        source: {
            label: commit,
            url: commitUrl
        }
    };
}
