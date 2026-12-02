# Kayte

Personal site for Kayte, a 15-year-old professional full-stack developer.

The page shell is HTML. Profile, about, skills, projects, buttons, and blog posts are loaded from JSON (`/api/content` and `/api/posts`) and rendered in the browser. Those responses send cache headers, the browser keeps a session copy, and a service worker caches them with the static assets.

## Scripts

```sh
pnpm dev
pnpm build
pnpm start
```

`DISCORD_USER_ID` is required. See `.env.example`.

## Left unchanged on purpose

These still say Hazel because renaming them would point at accounts, files, or counters that are not Kayte's:

- GitHub project repositories under `https://github.com/hazelcaffe/...`
- Email `hazel@qwq.sh`
- Discord, TikTok, Instagram, YouTube, and Steam profile URLs that use `hazelcaffe`
- X/Twitter `@hazelcaffed` (including the Twitter card `twitter:creator`)
- Guestbook `https://hazelcaffe.atabook.org`
- Visitor badge `https://incr.easrng.net/badge?key=hazelcaffe`
- Canonical site origin `https://qwq.sh`
- This fork's GitHub URL, `Fork-Hazel`, which is the repository name
