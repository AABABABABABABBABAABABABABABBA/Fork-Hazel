import type { PublicContent } from "../lib/content-types";

const contentKey = "kayte-content-v1";
const postsKey = "kayte-posts-v1";
const themeKey = "kayte-theme";

type PostSummary = {
    id: string;
    title: string;
    subtitle: string;
    date: string;
    tags: string[];
    image: string | null;
    path: string;
};

type PostDetail = PostSummary & {
    html: string;
};

let current: PublicContent | null = null;
let contentRequest: Promise<PublicContent> | null = null;
let buttonsBound = false;

function readSession(key: string): string | null {
    try {
        return sessionStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeSession(key: string, value: string): void {
    try {
        sessionStorage.setItem(key, value);
    } catch {
        // Private browsing can reject storage. The HTTP cache still applies.
    }
}

function readPath(source: unknown, path: string): string {
    const value = path.split(".").reduce<unknown>((node, key) => {
        if (!node || typeof node !== "object") return undefined;
        return (node as Record<string, unknown>)[key];
    }, source);
    return typeof value === "string" ? value : "";
}

function fillTemplate(template: string, name: string): string {
    return template.replaceAll("{name}", name);
}

function formatDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
    }).format(date);
}

function themeName(): "dark" | "light" {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(next: "dark" | "light", persist: boolean): void {
    document.documentElement.dataset.theme = next;
    if (persist) {
        try {
            localStorage.setItem(themeKey, next);
        } catch {
            // The visual theme still applies for this visit.
        }
    }

    const colors = current?.copy.theme;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
        meta.content =
            next === "dark" ? (colors?.darkColor ?? "#102418") : (colors?.lightColor ?? "#c5e6c8");
    }

    const button = document.querySelector<HTMLButtonElement>("[data-theme-toggle]");
    const label = button?.querySelector("span");
    if (!button || !label || !current) return;
    const action = next === "dark" ? current.copy.theme.light : current.copy.theme.dark;
    label.textContent = action;
    button.setAttribute("aria-pressed", String(next === "dark"));
    button.setAttribute("aria-label", action);
}

function initTheme(): void {
    document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
        applyTheme(themeName() === "dark" ? "light" : "dark", true);
    });

    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
        let stored: string | null = null;
        try {
            stored = localStorage.getItem(themeKey);
        } catch {
            stored = themeKey;
        }
        if (stored) return;
        applyTheme(event.matches ? "dark" : "light", false);
    });
}

function initNav(): void {
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    const toggle = document.querySelector<HTMLButtonElement>("[data-nav-toggle]");
    toggle?.addEventListener("click", () => {
        const open = header?.classList.toggle("nav-open") ?? false;
        toggle.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !header?.classList.contains("nav-open")) return;
        header.classList.remove("nav-open");
        toggle?.setAttribute("aria-expanded", "false");
        toggle?.focus();
    });

    const path = location.pathname.replace(/\/$/, "") || "/";
    for (const link of document.querySelectorAll<HTMLAnchorElement>("[data-nav]")) {
        const href = link.getAttribute("href") || "/";
        const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
        if (active) link.setAttribute("aria-current", "page");
    }
}

function initBackToTop(): void {
    const button = document.querySelector<HTMLButtonElement>("[data-back-to-top]");
    if (!button) return;
    const onScroll = () => {
        button.classList.toggle("is-visible", window.scrollY > 480);
    };
    document.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    button.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

function registerWorker(): void {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    });
}

async function loadContent(): Promise<PublicContent> {
    if (!contentRequest) {
        contentRequest = fetch("/api/content")
            .then(async (response) => {
                if (!response.ok) throw new Error(String(response.status));
                const data = (await response.json()) as PublicContent;
                writeSession(contentKey, JSON.stringify(data));
                return data;
            })
            .catch((error: unknown) => {
                contentRequest = null;
                const cached = readSession(contentKey);
                if (!cached) throw error;
                return JSON.parse(cached) as PublicContent;
            });
    }
    return contentRequest;
}

function fillCopy(content: PublicContent): void {
    for (const node of document.querySelectorAll<HTMLElement>("[data-copy]")) {
        const path = node.dataset.copy;
        if (!path) continue;
        const value = readPath(content, path);
        if (value) node.textContent = value;
    }

    const commit = document.querySelector<HTMLAnchorElement>("[data-commit]");
    if (commit) {
        commit.textContent = content.source.label;
        commit.href = content.source.url;
    }

    const filter = document.querySelector<HTMLInputElement>("[data-project-filter]");
    if (filter) {
        filter.placeholder = content.copy.projects.filterPlaceholder;
        filter.setAttribute("aria-label", content.copy.projects.filterLabel);
    }
}

function renderAbout(content: PublicContent): void {
    const host = document.querySelector("[data-render=about]");
    if (!host) return;
    const fragment = document.createDocumentFragment();
    for (const section of content.about.sections) {
        const heading = document.createElement("h3");
        heading.textContent = section.heading;
        fragment.append(heading);

        if ("paragraphs" in section && section.paragraphs) {
            for (const paragraph of section.paragraphs) {
                const element = document.createElement("p");
                element.textContent = paragraph;
                fragment.append(element);
            }
        }

        if ("items" in section && section.items) {
            const list = document.createElement("ul");
            for (const item of section.items) {
                const element = document.createElement("li");
                element.textContent = item;
                list.append(element);
            }
            fragment.append(list);
        }
    }
    host.replaceChildren(fragment);
}

function renderSkills(content: PublicContent): void {
    const host = document.querySelector("[data-render=skills]");
    if (!host) return;
    const body = document.createElement("div");
    body.className = "window-body";

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = content.copy.skills.eyebrow;

    const heading = document.createElement("h2");
    heading.textContent = content.copy.skills.title;

    const intro = document.createElement("p");
    intro.textContent = content.copy.skills.intro;

    const grid = document.createElement("div");
    grid.className = "skills-grid";
    for (const group of content.skills) {
        const card = document.createElement("section");
        card.className = "skill-group";
        const name = document.createElement("h3");
        name.textContent = group.name;
        const list = document.createElement("ul");
        list.className = "skill-chips";
        for (const item of group.items) {
            const entry = document.createElement("li");
            entry.textContent = item;
            list.append(entry);
        }
        card.append(name, list);
        grid.append(card);
    }

    body.append(eyebrow, heading, intro, grid);
    host.replaceChildren(body);
}

async function writeClipboard(value: string): Promise<void> {
    try {
        await navigator.clipboard.writeText(value);
        return;
    } catch {
        const area = document.createElement("textarea");
        area.value = value;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.append(area);
        area.select();
        const copied = document.execCommand("copy");
        area.remove();
        if (!copied) throw new Error("copy failed");
    }
}

function externalLink(href: string): boolean {
    return !href.startsWith("/") && !href.startsWith("mailto:") && !href.startsWith("#");
}

function renderLinks(content: PublicContent): void {
    const host = document.querySelector("[data-render=links]");
    if (!host) return;
    const fragment = document.createDocumentFragment();
    for (const link of content.links) {
        const anchor = document.createElement("a");
        anchor.href = link.href;
        if (externalLink(link.href)) {
            anchor.target = "_blank";
            anchor.rel = "noreferrer";
        }
        const icon = document.createElement("img");
        icon.src = link.icon;
        icon.alt = "";
        const text = document.createElement("span");
        const label = document.createElement("b");
        label.textContent = link.label;
        const detail = document.createElement("small");
        detail.textContent = link.detail;
        text.append(label, detail);
        anchor.append(icon, text);
        fragment.append(anchor);
    }
    host.replaceChildren(fragment);
}

function renderButtons(content: PublicContent): void {
    const host = document.querySelector<HTMLElement>("[data-render=buttons]");
    if (!host) return;

    if (!buttonsBound) {
        buttonsBound = true;
        let resetTimer = 0;
        host.addEventListener("click", async (event) => {
            const button = (event.target as Element | null)?.closest<HTMLButtonElement>(
                ".owner-button-row"
            );
            const label = button?.querySelector("span");
            const embed = button?.dataset.embed;
            if (!button || !label || !embed) return;
            try {
                await writeClipboard(embed);
                label.textContent = button.dataset.copied || label.textContent;
                window.clearTimeout(resetTimer);
                resetTimer = window.setTimeout(() => {
                    label.textContent = button.dataset.hint || label.textContent;
                }, 2000);
            } catch {
                label.textContent = button.dataset.failed || label.textContent;
            }
        });
    }

    const owner = document.createElement("button");
    owner.type = "button";
    owner.className = "owner-button-row";
    owner.dataset.embed = content.buttons.owner.embed;
    owner.dataset.hint = content.buttons.owner.hint;
    owner.dataset.copied = content.buttons.owner.copied;
    owner.dataset.failed = content.buttons.owner.failed;
    const image = document.createElement("img");
    image.src = content.buttons.owner.src;
    image.width = 88;
    image.height = 31;
    image.alt = content.buttons.owner.alt;
    image.loading = "eager";
    const hint = document.createElement("span");
    hint.textContent = content.buttons.owner.hint;
    owner.append(image, hint);

    const grid = document.createElement("div");
    grid.className = "button-grid-items";
    for (const button of content.buttons.items) {
        if (button.iframe) {
            const frame = document.createElement("iframe");
            frame.src = button.src;
            frame.width = "88";
            frame.height = "31";
            frame.title = content.buttons.counterTitle;
            frame.loading = "lazy";
            grid.append(frame);
            continue;
        }

        const picture = document.createElement("img");
        picture.src = button.src;
        picture.width = 88;
        picture.height = 31;
        picture.alt = button.alt;
        picture.loading = "eager";
        if (button.href) {
            const anchor = document.createElement("a");
            anchor.href = button.href;
            if (externalLink(button.href)) {
                anchor.target = "_blank";
                anchor.rel = "noreferrer";
            }
            anchor.append(picture);
            grid.append(anchor);
        } else {
            const span = document.createElement("span");
            span.className = "button-image";
            span.append(picture);
            grid.append(span);
        }
    }

    host.replaceChildren(owner, grid);
}

function repositoryPath(repo: string): string | null {
    try {
        return new URL(repo).pathname.replace(/^\/|\/$/g, "");
    } catch {
        return null;
    }
}

function createProjectCard(
    project: PublicContent["projects"][number],
    content: PublicContent
): HTMLElement {
    const article = document.createElement("article");
    article.className = project.image
        ? "window project-card project-card-featured"
        : "window project-card";

    if (project.image) {
        const wrap = document.createElement("div");
        wrap.className = "project-image-wrap";
        const img = document.createElement("img");
        img.className = "project-image";
        img.src = project.image;
        img.alt = fillTemplate(content.copy.projects.preview, project.name);
        img.loading = "lazy";
        wrap.append(img);
        article.append(wrap);
    } else {
        const placeholder = document.createElement("div");
        placeholder.className = "project-placeholder";
        placeholder.setAttribute("aria-hidden", "true");
        const mark = document.createElement("span");
        mark.textContent = "</>";
        placeholder.append(mark);
        article.append(placeholder);
    }

    const body = document.createElement("div");
    body.className = "window-body project-card-body";
    const copy = document.createElement("div");
    copy.className = "project-copy";
    const label = document.createElement("p");
    label.className = "project-label";
    label.textContent = content.copy.projects.label;
    const heading = document.createElement("h2");
    heading.textContent = project.name;
    const description = document.createElement("p");
    description.textContent = project.description;
    copy.append(label, heading, description);

    if (project.tags.length > 0) {
        const tags = document.createElement("ul");
        tags.className = "project-tags";
        for (const tag of project.tags) {
            const item = document.createElement("li");
            item.textContent = tag;
            tags.append(item);
        }
        copy.append(tags);
    }

    const links = document.createElement("div");
    links.className = "project-links";
    if (project.demo) {
        const anchor = document.createElement("a");
        anchor.href = project.demo;
        anchor.target = "_blank";
        anchor.rel = "noreferrer";
        const icon = document.createElement("span");
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "↗";
        anchor.append(icon, document.createTextNode(` ${content.copy.projects.demo}`));
        links.append(anchor);
    }
    if (project.repo) {
        const anchor = document.createElement("a");
        anchor.href = project.repo;
        anchor.target = "_blank";
        anchor.rel = "noreferrer";
        const icon = document.createElement("span");
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "</>";
        anchor.append(icon, document.createTextNode(` ${content.copy.projects.repository}`));
        if (project.showStars) {
            const stars = document.createElement("small");
            stars.hidden = true;
            stars.dataset.repository = repositoryPath(project.repo) ?? "";
            anchor.append(stars);
        }
        links.append(anchor);
    }

    body.append(copy, links);
    article.append(body);
    return article;
}

function loadStars(scope: ParentNode): void {
    for (const stars of scope.querySelectorAll<HTMLElement>("[data-repository]")) {
        const repository = stars.dataset.repository;
        if (!repository) continue;
        fetch(`/api/github-stars?repo=${encodeURIComponent(repository)}`)
            .then(async (response) => {
                const data = (await response.json()) as { stars?: number; error?: string };
                if (!response.ok) throw new Error(data.error || "stars");
                return data.stars ?? 0;
            })
            .then((count) => {
                stars.textContent = `${count} ★`;
                stars.hidden = false;
            })
            .catch(() => {
                stars.hidden = true;
            });
    }
}

function renderProjects(content: PublicContent, query: string): void {
    const host = document.querySelector("[data-render=projects]");
    if (!host) return;
    const normalized = query.trim().toLowerCase();
    const matches = content.projects.filter((project) => {
        if (!normalized) return true;
        return [project.name, project.description, ...project.tags]
            .join(" ")
            .toLowerCase()
            .includes(normalized);
    });

    const count = document.querySelector("[data-project-count]");
    if (count) count.textContent = String(matches.length).padStart(2, "0");

    if (matches.length === 0) {
        const empty = document.createElement("p");
        empty.className = "projects-empty";
        empty.textContent = content.copy.projects.empty;
        host.replaceChildren(empty);
        return;
    }

    const fragment = document.createDocumentFragment();
    for (const project of matches) {
        fragment.append(createProjectCard(project, content));
    }
    host.replaceChildren(fragment);
    loadStars(host);
}

function initProjectFilter(content: PublicContent): void {
    const filter = document.querySelector<HTMLInputElement>("[data-project-filter]");
    filter?.addEventListener("input", () => {
        renderProjects(content, filter.value);
    });
}

function renderPostCard(post: PostSummary, content: PublicContent): HTMLElement {
    const article = document.createElement("article");
    article.className = "window post-card";
    if (post.image) {
        const link = document.createElement("a");
        link.className = "post-card-image";
        link.href = post.path;
        link.tabIndex = -1;
        const image = document.createElement("img");
        image.src = post.image;
        image.alt = "";
        image.loading = "lazy";
        link.append(image);
        article.append(link);
    }

    const body = document.createElement("div");
    body.className = "window-body post-card-body";
    const date = document.createElement("p");
    date.className = "post-date";
    const time = document.createElement("time");
    time.dateTime = post.date;
    time.textContent = formatDate(post.date);
    date.append(time);

    const heading = document.createElement("h2");
    const title = document.createElement("a");
    title.href = post.path;
    title.textContent = post.title;
    heading.append(title);

    const subtitle = document.createElement("p");
    subtitle.className = "post-subtitle";
    subtitle.textContent = post.subtitle;
    body.append(date, heading, subtitle);

    if (post.tags.length > 0) {
        const tags = document.createElement("ul");
        tags.className = "tag-list";
        tags.setAttribute("aria-label", content.copy.blog.tags);
        for (const tag of post.tags) {
            const item = document.createElement("li");
            item.textContent = tag;
            tags.append(item);
        }
        body.append(tags);
    }

    const read = document.createElement("a");
    read.className = "read-post";
    read.href = post.path;
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = " →";
    read.append(document.createTextNode(content.copy.blog.read), arrow);
    body.append(read);
    article.append(body);
    return article;
}

async function renderPosts(content: PublicContent): Promise<void> {
    const host = document.querySelector("[data-render=posts]");
    if (!host) return;

    let posts: PostSummary[] | null = null;
    try {
        const response = await fetch("/api/posts");
        if (!response.ok) throw new Error(String(response.status));
        posts = (await response.json()) as PostSummary[];
        writeSession(postsKey, JSON.stringify(posts));
    } catch {
        const cached = readSession(postsKey);
        if (cached) posts = JSON.parse(cached) as PostSummary[];
    }

    if (!posts) {
        host.textContent = content.copy.status.unavailable;
        return;
    }
    if (posts.length === 0) {
        const empty = document.createElement("div");
        empty.className = "window empty-blog";
        const note = document.createElement("p");
        note.textContent = content.copy.blog.empty;
        empty.append(note);
        host.replaceChildren(empty);
        return;
    }

    const list = document.createElement("div");
    list.className = "post-list";
    for (const post of posts) list.append(renderPostCard(post, content));
    host.replaceChildren(list);
}

function paintPost(host: HTMLElement, post: PostDetail, content: PublicContent): void {
    const back = document.createElement("a");
    back.className = "back-to-blog";
    back.href = "/blog";
    back.textContent = `← ${content.copy.blog.back}`;

    const article = document.createElement("article");
    article.className = "window blog-post";
    const header = document.createElement("header");
    header.className = "post-header";
    const date = document.createElement("p");
    date.className = "post-date";
    const time = document.createElement("time");
    time.dateTime = post.date;
    time.textContent = formatDate(post.date);
    date.append(time);
    const heading = document.createElement("h1");
    heading.textContent = post.title;
    const lede = document.createElement("p");
    lede.className = "post-lede";
    lede.textContent = post.subtitle;
    header.append(date, heading, lede);

    if (post.tags.length > 0) {
        const tags = document.createElement("ul");
        tags.className = "tag-list";
        tags.setAttribute("aria-label", content.copy.blog.tags);
        for (const tag of post.tags) {
            const item = document.createElement("li");
            item.textContent = tag;
            tags.append(item);
        }
        header.append(tags);
    }

    const copyLink = document.createElement("button");
    copyLink.type = "button";
    copyLink.className = "copy-link";
    copyLink.textContent = content.copy.blog.copyLink;
    copyLink.addEventListener("click", async () => {
        try {
            await writeClipboard(location.href);
            copyLink.textContent = content.copy.blog.copied;
            window.setTimeout(() => {
                copyLink.textContent = content.copy.blog.copyLink;
            }, 2000);
        } catch {
            copyLink.textContent = content.copy.buttons.failed;
        }
    });
    header.append(copyLink);
    article.append(header);

    if (post.image) {
        const figure = document.createElement("figure");
        figure.className = "post-cover";
        const image = document.createElement("img");
        image.src = post.image;
        image.alt = fillTemplate(content.copy.blog.cover, post.title);
        figure.append(image);
        article.append(figure);
    }

    const body = document.createElement("div");
    body.className = "post-content";
    body.innerHTML = post.html;
    article.append(body);
    host.replaceChildren(back, article);
}

async function renderPost(content: PublicContent): Promise<void> {
    const host = document.querySelector<HTMLElement>("[data-render=post]");
    const id = host?.dataset.postId;
    if (!host || !id) return;
    const cacheKey = `kayte-post:${id}`;

    try {
        const response = await fetch(`/api/posts/${encodeURIComponent(id)}`);
        if (!response.ok) throw new Error(String(response.status));
        const post = (await response.json()) as PostDetail;
        writeSession(cacheKey, JSON.stringify(post));
        paintPost(host, post, content);
    } catch {
        const cached = readSession(cacheKey);
        if (!cached) {
            host.textContent = content.copy.blog.missing;
            return;
        }
        paintPost(host, JSON.parse(cached) as PostDetail, content);
    }
}

function initContact(content: PublicContent): void {
    const form = document.querySelector<HTMLFormElement>("[data-contact-form]");
    if (!form) return;
    const status = form.querySelector<HTMLElement>("[data-contact-status]");
    const submit = form.querySelector<HTMLButtonElement>("button[type=submit]");
    const submitLabel = submit?.querySelector("span");

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const payload = {
            name: String(data.get("name") || ""),
            email: String(data.get("email") || ""),
            message: String(data.get("message") || ""),
            company: String(data.get("company") || "")
        };
        const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim());
        if (!payload.name.trim() || !emailLooksValid || !payload.message.trim()) {
            if (status) status.textContent = content.copy.contact.invalid;
            return;
        }

        if (submit) submit.disabled = true;
        if (submitLabel) submitLabel.textContent = content.copy.contact.sending;
        if (status) status.textContent = "";

        try {
            const response = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (response.status === 400) {
                if (status) status.textContent = content.copy.contact.invalid;
                return;
            }
            if (response.status === 429) {
                if (status) status.textContent = content.copy.contact.limited;
                return;
            }
            if (!response.ok) throw new Error(String(response.status));
            if (status) status.textContent = content.copy.contact.success;
            form.reset();
        } catch {
            if (status) status.textContent = content.copy.contact.error;
        } finally {
            if (submit) submit.disabled = false;
            if (submitLabel) submitLabel.textContent = content.copy.contact.submit;
        }
    });
}

function initCopyEmail(content: PublicContent): void {
    const button = document.querySelector<HTMLButtonElement>("[data-copy-email]");
    const link = document.querySelector<HTMLAnchorElement>("[data-email-link]");
    const email = content.links.find((item) => item.href.startsWith("mailto:"));
    if (link && email) {
        link.href = email.href;
        link.textContent = email.detail;
    }
    if (!button || !email) return;
    button.addEventListener("click", async () => {
        const label = button.querySelector("span");
        try {
            await writeClipboard(email.detail);
            if (label) label.textContent = content.copy.contact.emailCopied;
            window.setTimeout(() => {
                if (label) label.textContent = content.copy.contact.copyEmail;
            }, 2000);
        } catch {
            if (label) label.textContent = content.copy.buttons.failed;
        }
    });
}

function showLoadError(): void {
    const main = document.querySelector("main");
    if (!main || main.querySelector(".content-error")) return;
    const note = document.createElement("p");
    note.className = "content-error";
    note.textContent = current?.copy.status.unavailable ?? "Content is unavailable right now.";
    main.prepend(note);
    main.setAttribute("aria-busy", "false");
}

/**
 * Fills every page from cached JSON responses and wires the extra site controls.
 */
export function bootSite(): void {
    initTheme();
    initNav();
    initBackToTop();
    registerWorker();

    loadContent()
        .then((content) => {
            current = content;
            fillCopy(content);
            applyTheme(themeName(), false);
            renderAbout(content);
            renderSkills(content);
            renderButtons(content);
            renderLinks(content);
            renderProjects(content, "");
            initProjectFilter(content);
            initContact(content);
            initCopyEmail(content);
            document.querySelector("main")?.setAttribute("aria-busy", "false");
            document.dispatchEvent(new CustomEvent("site-content", { detail: content }));
            return Promise.all([renderPosts(content), renderPost(content)]);
        })
        .catch(() => {
            showLoadError();
        });
}
