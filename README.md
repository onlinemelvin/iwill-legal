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
- `code` and `codeNote` are optional: the creator's discount code (3-16 capital letters or digits, no letter I, since Play saves I as 1) and what it gives. With a code, an iPhone opens Apple's redeem screen with the code filled in (`"redeem": false` keeps the plain store link). `playCode` only when the Play code differs. Make the codes first: `node scripts/creator-code.mjs --code ALLANA` in D:/iwill (Apple), Play Console promo codes (Android).
- Add `?stay` to a link to see the page on a phone without being sent to the store.
- Removing a creator from the list removes their page on the next build. Unknown addresses go to the home page.

## site.json

| Field | What it does |
|---|---|
| `appStoreProviderToken` | The `pt` number from App Store Connect → Analytics → Acquisition → Campaigns → Generate campaign link. Without it, App Store links work but aren't counted per creator. |
| `playLive` | `true` once iWill is public on Google Play: Android badges become links and creator links send Android phones to Play. |
| `customDomain` | `true` writes the `CNAME` file for getiwill.app. Only switch it on once the domain's DNS points at GitHub Pages, or the old github.io links redirect to a dead domain. |
