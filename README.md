# getiwill.app

iWill's website, served by GitHub Pages from this repo: the home page, one link per creator, and the privacy, terms and data-deletion pages (built from the app repo's `docs/legal`).

```
node build.mjs      # rebuild everything, then commit and push
```

## Add a creator link

Add a line to `creators.json`, run `node build.mjs`, commit and push:

```json
{ "slug": "allana", "name": "Allana", "source": "collabstr", "code": "ALLANA", "codeNote": "a free month of Pro" }
```

- `getiwill.app/allana` then goes straight to the App Store on an iPhone (and to Google Play once `playLive` is on). On a computer it shows the page with "Here from Allana?".
- `slug` becomes the App Store campaign (`ct`) and the Play `utm_campaign`, so each creator's installs show up separately in App Store Connect and Play Console.
- `source` is the Play `utm_source` (where you found the creator, e.g. `collabstr`, `tiktok-one`).
- `code` and `codeNote` are optional: the creator's promo code (3-16 capital letters or digits) and what it gives. With a code, an iPhone opens Apple's redeem screen with the code filled in (`"redeem": false` keeps the plain store link); on Android the same code goes into the app's "Have a promo code?" box. Make the code first, on both at once: `node scripts/creator-code.mjs --code ALLANA --name Allana` in D:/iwill.
- Add `?stay` to a link to see the page on a phone without being sent to the store.
- Removing a creator from the list removes their page on the next build. Unknown addresses go to the home page.

## site.json

| Field | What it does |
|---|---|
| `appStoreProviderToken` | The `pt` number from App Store Connect → Analytics → Acquisition → Campaigns → Generate campaign link. Without it, App Store links work but aren't counted per creator. |
| `playLive` | `true` once iWill is public on Google Play: Android badges become links and creator links send Android phones to Play. |
| `customDomain` | `true` writes the `CNAME` file for getiwill.app. Only switch it on once the domain's DNS points at GitHub Pages, or the old github.io links redirect to a dead domain. |

## Accountability buddy page

`getiwill.app/user/<token>` is the page a buddy opens from an iWill invite. GitHub Pages has no such folder, so `404.html` sends it to `/user/#<token>`, and `user/index.html` (built from `buddy/page.js` and `buddy/text.json`) loads the week from the app's `buddy` Supabase function. Email links use `/user/?k=<key>`. The token is never sent to analytics.

- `site.json` `buddy.api` and `buddy.key`: the Supabase functions URL and its publishable key.
- `buddy.oneLink`: the AppsFlyer OneLink template for "Get alerts in the app". Empty means plain store links plus a code to type in the app.
- `buddy/text.json`: the page's words in every app language; English is the fallback.

## Home page numbers and videos

- `node stats.mjs` refreshes `stats.json`: the App Store rating (Apple's public lookup) and the totals of habits done and photos checked (PostHog; needs the query key in `D:/iwill-keys`). The Google Play rating is typed in by hand under `googlePlay`.
- The home page shows a store's rating only from `minRatings` ratings and a counter only from `minCount`, so small numbers stay off the page. Run `node stats.mjs`, then `node build.mjs`.
- `assets/how.mp4` (hero) and `assets/progress.mp4` are silent screen videos that loop while on screen; with motion turned off in a visitor's settings they stay on their poster image and nothing animates.

## Blog

Posts are written and approved in the content dashboard (admin.cayken.io); the content bank in iWill's Supabase project is the source of truth. Every morning at 6 a.m. Eastern the **Daily build** workflow runs `node publish.mjs fetch getiwill.app` (writes every published post plus the approved ones due today to `posts/`), `node build.mjs` (makes `/blog/`, each `/blog/<slug>/`, `sitemap.xml`, `robots.txt`), pushes, and then `node publish.mjs mark getiwill.app` (marks them published and pings IndexNow with the key file at the root).

- Repo secrets: `MARKETING_API_URL` (iWill's `/functions/v1/marketing-api`) and `MARKETING_API_KEY` (in `D:\iwill-keys\marketing.env`). Without them the workflow still builds but pulls nothing.
- A post dated in the future stays hidden until its day (`date` in the front matter).
### Pictures, figures and structure in posts

- **Cover**: `assets/blog/<slug>.jpg` (1200×630) is the share picture, the picture at the top of the post and on the blog's cards. Make it with `node covers.mjs` (this Windows machine: headless Edge + ffmpeg), from the post's front matter: `kicker` (the big words, `*word*` gets the yellow highlight), `topic` (the pill, also shown above the title and on cards) and `screen` (an app screen in `assets/`, e.g. `alarm.jpg`). Commit the jpg. A post without one uses `assets/share.jpg`.
- **Short answer**: a blockquote that starts with bold text (`> **The short answer:** …`) becomes a mint callout. Put one after the intro.
- **In this post**: made from the H2s when a post has 4 or more.
- **Figures**: fenced blocks ```fig-<kind>``` (bars, range, timeline, flow, columns, matrix, stats, steps, phones, note, checklist, month), plain HTML and CSS that follow dark mode and phone widths. The format of each is at the top of `blog-figures.mjs`; the posts in `posts/` have one of each to copy. Only chart numbers the post itself cites, with a `source:`.
- **updated**: `updated: YYYY-MM-DD` in the front matter shows "Updated …" and sets dateModified for Google.
- Posts written in the content bank (admin.cayken.io) can use all of this too, as long as the body keeps the fig blocks. While the Daily build has no MARKETING_API secrets, `posts/` is the source.

- Google Analytics 4: set `"ga4": "G-..."` in `site.json`.
