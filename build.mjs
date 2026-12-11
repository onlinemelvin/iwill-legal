// Builds getiwill.app: the home page, one link page per creator, and the legal pages.
//
//   node build.mjs
//
// - site.json: store ids, the App Store campaign provider token, whether Google Play is live,
//   and whether the custom domain is on (writes CNAME).
// - creators.json: one entry per creator link, e.g.
//     { "slug": "allana", "name": "Allana", "source": "collabstr", "code": "ALLANA", "codeNote": "a free month of Pro" }
//   becomes getiwill.app/allana/. On a phone it goes straight to the right store, tagged with the
//   slug (App Store Connect: campaign; Play Console: utm_campaign). On a computer it shows the page.
//   With a code, an iPhone goes to Apple's "redeem this code" screen instead: one tap starts the
//   free month and the App Store offers the download (those visitors are then counted by code
//   redemptions, not by campaign). "redeem": false keeps the plain store link.
//   Codes: letters and digits, 3-16. The same code works on Android, typed into the app's
//   "Have a promo code?" box (made with scripts/creator-code.mjs in D:/iwill).
// - Legal pages come from D:/iwill/docs/legal/*.md (the source of truth).
import fs from 'fs';
import { marked } from 'marked';

const site = JSON.parse(fs.readFileSync('site.json', 'utf8'));
const creators = JSON.parse(fs.readFileSync('creators.json', 'utf8'));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** The App Store link, tagged with a campaign when the provider token is set (App Store Connect → Analytics → Campaigns). */
function appStoreUrl(campaign) {
  const base = `https://apps.apple.com/app/apple-store/id${site.appStoreId}`;
  if (!site.appStoreProviderToken) return base;
  return `${base}?pt=${encodeURIComponent(site.appStoreProviderToken)}&ct=${encodeURIComponent(campaign.slice(0, 40))}&mt=8`;
}

/** Apple's offer-code redemption screen with the code filled in. */
function redeemUrl(code) {
  return `https://apps.apple.com/redeem?ctx=offercodes&id=${site.appStoreId}&code=${encodeURIComponent(code)}`;
}

/** The Google Play link, with the install referrer Play Console reports as source / medium / campaign. */
function playUrl(source, medium, campaign) {
  const referrer = `utm_source=${source}&utm_medium=${medium}&utm_campaign=${campaign}`;
  return `https://play.google.com/store/apps/details?id=${site.playPackage}&referrer=${encodeURIComponent(referrer)}`;
}

const STYLE = `
:root{--ink:#17191B;--soft:#4b5157;--muted:#6b7378;--bg:#F4FBF9;--card:#fff;--line:#dde9e5;--accent:#A0EEDD;--accent-ink:#0d5b4c;--glow1:#e4dcfb;--glow2:#bdf0e3;--mark:#fff176}
@media (prefers-color-scheme:dark){:root{--ink:#EEF2F1;--soft:#b3bcba;--muted:#8d9795;--bg:#111615;--card:#182020;--line:#2a3533;--accent:#2f7f6e;--accent-ink:#bff3e6;--glow1:#2a2540;--glow2:#123a33;--mark:#6b6420}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;overflow-x:clip}
body{margin:0;background:var(--bg);color:var(--ink);font:500 17px/1.6 Manrope,system-ui,sans-serif;overflow-x:hidden}
a{color:inherit}img{max-width:100%;height:auto;display:block}.hero>div,.step{min-width:0}strong{font-weight:800}
.wrap{max-width:1040px;margin:0 auto;padding:0 20px}
.top{display:flex;align-items:center;gap:18px;padding:22px 0}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;text-decoration:none;margin-right:auto}
.brand img{width:34px;height:auto}
.top a.nav{color:var(--soft);text-decoration:none;font-weight:700;font-size:15px}
.hero{position:relative;display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center;padding:28px 0 56px}
.hero:before{content:"";position:absolute;inset:-40px -20px auto;height:620px;z-index:-1;background:radial-gradient(closest-side at 28% 42%,var(--glow1),transparent),radial-gradient(closest-side at 78% 45%,var(--glow2),transparent)}
.eyebrow{display:inline-block;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--accent-ink);background:color-mix(in srgb,var(--accent) 55%,transparent);padding:6px 12px;border-radius:999px}
h1{font-weight:800;font-size:clamp(40px,6.4vw,68px);line-height:1.02;letter-spacing:-.03em;margin:18px 0 18px}
h1 .mark{background:linear-gradient(transparent 62%,var(--mark) 62%,var(--mark) 92%,transparent 92%)}
.lede{font-size:clamp(18px,2.1vw,21px);color:var(--soft);max-width:34em;margin:0 0 28px}
.badges{display:flex;flex-wrap:wrap;align-items:center;gap:14px}
.badge{display:inline-flex;align-items:center;text-decoration:none}
.badge-apple img{height:54px!important;width:auto}
.badge-play img{height:80px!important;width:auto;margin:-13px -10px}
.soon{display:inline-flex;align-items:center;gap:6px}.soon img{opacity:.45}.soon span{font-size:14px;font-weight:700;color:var(--muted)}
.fine{font-size:14px;color:var(--muted);margin:14px 0 0}
.is-ios .badge-play,.is-ios .soon{display:none}
.android-note{display:none;font-size:15px;color:var(--soft);margin:12px 0 0}
.is-android.play-soon .android-note{display:block}
.phone{justify-self:center;width:min(300px,78vw);border-radius:44px;padding:10px;background:#17191B;box-shadow:0 30px 80px -20px rgba(23,25,27,.35)}
.phone img{border-radius:34px;width:100%;aspect-ratio:1170/2532;object-fit:cover;object-position:top}
.welcome{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:14px 18px;margin:0 0 22px;max-width:34em}
.welcome b{font-weight:800}.code{font:800 18px/1 ui-monospace,Menlo,monospace;letter-spacing:.06em;background:color-mix(in srgb,var(--accent) 55%,transparent);padding:8px 12px;border-radius:12px}
section{padding:56px 0}
h2{font-weight:800;font-size:clamp(28px,3.6vw,40px);line-height:1.1;letter-spacing:-.02em;margin:0 0 28px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.step{background:var(--card);border:1px solid var(--line);border-radius:28px;padding:20px 20px 0;overflow:hidden;display:flex;flex-direction:column}
.step .n{font-weight:800;color:var(--accent-ink);font-size:14px;letter-spacing:.06em}
.step h3{font-weight:800;font-size:21px;line-height:1.2;margin:6px 0 6px}
.step p{color:var(--soft);margin:0 0 18px;font-size:16px}
.step img{margin-top:auto;border-radius:22px 22px 0 0;aspect-ratio:1170/1500;object-fit:cover;object-position:top;border:1px solid var(--line);border-bottom:0}
.points{display:grid;grid-template-columns:repeat(2,1fr);gap:16px 28px;padding:0;margin:0;list-style:none}
.points li{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:18px 20px}
.points b{display:block;font-weight:800;font-size:18px;margin-bottom:2px}.points span{color:var(--soft);font-size:16px}
.cta{text-align:center;background:var(--card);border:1px solid var(--line);border-radius:32px;padding:44px 20px}
.cta .badges{justify-content:center}.cta h2{margin-bottom:12px}.cta p{color:var(--soft);margin:0 0 24px}
footer{padding:36px 0 48px;color:var(--muted);font-size:14px;display:flex;flex-wrap:wrap;gap:10px 22px}
footer a{color:var(--soft);text-decoration:none;font-weight:700}footer .by{margin-right:auto}
.doc{max-width:760px;margin:10px auto 60px;padding:28px 24px;background:var(--card);border:1px solid var(--line);border-radius:24px}
.doc h1{font-size:34px;line-height:1.15;letter-spacing:-.5px;margin:0 0 8px}.doc h2{font-size:22px;margin:32px 0 8px}
.doc table{width:100%;border-collapse:collapse;font-size:15px;display:block;overflow-x:auto}
.doc th,.doc td{text-align:left;vertical-align:top;padding:10px 8px;border-bottom:1px solid var(--line)}.doc th{font-weight:800}
.doc h3{font-size:19px;margin:24px 0 6px}.doc ul,.doc ol{padding-left:22px}.doc li{margin:4px 0}.doc blockquote{margin:18px 0;padding:4px 18px;border-left:4px solid var(--accent);color:var(--soft)}
.post-meta{color:var(--muted);font-size:14px;font-weight:700;margin:0 0 6px}
.post-cta{margin:36px 0 6px;padding:24px 22px;border-radius:20px;background:color-mix(in srgb,var(--accent) 28%,var(--card));border:1px solid var(--line)}
.post-cta h2{margin:0 0 6px;font-size:22px}.post-cta p{margin:0 0 16px;color:var(--soft)}
.blog{max-width:760px;margin:10px auto 60px}.blog h1{font-size:clamp(34px,5vw,48px);margin:8px 0 10px}.blog .lede{margin-bottom:26px}
.posts{list-style:none;padding:0;margin:0;display:grid;gap:14px}
.posts a{display:block;text-decoration:none;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px 20px}
.posts b{display:block;font-size:19px;font-weight:800;line-height:1.25;margin-bottom:4px}.posts span{color:var(--soft);font-size:15px}
.more{margin-top:34px}.more h2{font-size:20px;margin:0 0 12px}.doc .posts{padding:0}.doc .posts li{margin:0}
.byline{display:flex;align-items:center;gap:10px;margin:4px 0 22px;font-size:15px;color:var(--soft)}.byline a{font-weight:800;color:var(--ink)}
.avatar{flex:none;display:inline-grid;place-items:center;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-weight:800;object-fit:cover}
.author-head{display:flex;align-items:center;gap:18px;margin-bottom:10px}.author-head h1{margin:0}
@media (max-width:820px){.hero{grid-template-columns:1fr;gap:34px;padding-top:12px}.steps{grid-template-columns:1fr}.points{grid-template-columns:1fr}section{padding:40px 0}.top a.nav{display:none}.doc{margin:10px 16px 48px;padding:22px 18px}.blog{margin:10px 16px 48px}}
`;

/** Marks the page with the phone it's on (is-ios / is-android), so it shows the right badge. */
const DEVICE = `(function(){var u=navigator.userAgent,d=document.documentElement;var ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);if(ios)d.classList.add('is-ios');else if(/Android/.test(u))d.classList.add('is-android');})();`;

// Google Analytics 4: set "ga4": "G-XXXXXXX" in site.json to turn it on for every page.
const GA4 = /^G-[A-Z0-9]{4,20}$/.test(site.ga4 ?? '')
  ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${site.ga4}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${site.ga4}');</script>`
  : '';

// path: the page's address after the domain ('' for home, 'privacy/'); gives it a canonical link and og:url.
function head({ title, description, base, noindex = false, extra = '', analytics = true, path }) {
  const url = path === undefined ? '' : `https://${site.domain}/${path}`;
  return `<!doctype html>
<html lang="en"${site.playLive ? '' : ' class="play-soon"'}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>${url ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">` : ''}
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta name="apple-itunes-app" content="app-id=${site.appStoreId}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="https://${site.domain}/assets/share.jpg"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F4FBF9">
<link rel="icon" type="image/png" href="${base}assets/favicon.png"><link rel="apple-touch-icon" href="${base}assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&display=swap" rel="stylesheet">
<script>${DEVICE}</script>${analytics ? GA4 : ''}${extra}
<style>${STYLE}</style></head><body>`;
}

function topBar(base) {
  return `<div class="wrap"><header class="top"><a class="brand" href="${base}"><img src="${base}assets/logo.png" alt="" width="34" height="34">iWill</a><a class="nav" href="${base}#how">How it works</a><a class="nav" href="${base}blog/">Blog</a><a class="nav" href="${base}privacy/">Privacy</a></header></div>`;
}

function footer(base) {
  return `<div class="wrap"><footer><span class="by">© ${new Date().getFullYear()} iWill, by CayKen</span><a href="${base}blog/">Blog</a><a href="${base}about/">About</a><a href="${base}privacy/">Privacy</a><a href="${base}terms/">Terms</a><a href="${base}delete-data/">Delete your data</a><a href="mailto:${site.contact}">Contact</a></footer></div></body></html>`;
}

/** The two store badges, tagged for this page's source. */
function badges(base, links) {
  const apple = `<a class="badge badge-apple" href="${esc(links.apple)}"><img src="${base}assets/app-store-badge.svg" alt="Download on the App Store" width="162" height="54"></a>`;
  const play = site.playLive
    ? `<a class="badge badge-play" href="${esc(links.play)}"><img src="${base}assets/google-play-badge.png" alt="Get it on Google Play" width="207" height="80"></a>`
    : `<span class="soon" aria-label="Coming soon to Google Play"><span class="badge-play"><img src="${base}assets/google-play-badge.png" alt="" width="207" height="80"></span><span>Coming soon</span></span>`;
  return `<div class="badges">${apple}${play}</div><p class="android-note">iWill is on iPhone now. The Android version is coming soon to Google Play.</p>`;
}

function landing({ base, links, welcome = '' }) {
  return `${topBar(base)}
<main class="wrap">
  <div class="hero">
    <div>
      ${welcome}
      <span class="eyebrow">Snooze-proof photo alarm</span>
      <h1>The alarm that won’t stop until you <span class="mark">do it</span></h1>
      <p class="lede">Set a reminder for anything: get out of bed, work out, drink water. When it rings, take a photo that proves you did it. Only then does it stop.</p>
      ${badges(base, links)}
      <p class="fine">Free to use. Optional iWill Pro with a free trial.</p>
    </div>
    <div class="phone"><img src="${base}assets/alarm.jpg" alt="iWill ringing at 6:30 AM: Get out of bed, photo check, feet on the floor, lights on" width="540" height="1169"></div>
  </div>

  <section id="how">
    <h2>How it works</h2>
    <div class="steps">
      <div class="step"><span class="n">1</span><h3>Pick what you’ll do</h3><p>Make your bed, drink water, stretch, work out. Choose when it rings and how you’ll prove it.</p><img src="${base}assets/home.jpg" alt="Today in iWill: the day’s reminders and your streak" loading="lazy" width="540" height="1169"></div>
      <div class="step"><span class="n">2</span><h3>It rings until you prove it</h3><p>Even with the app closed or the phone locked. Stop it, then take the photo with iWill’s own camera.</p><img src="${base}assets/camera.jpg" alt="iWill asking for a photo: Show us, make my bed" loading="lazy" width="540" height="1169"></div>
      <div class="step"><span class="n">3</span><h3>Done. Your streak grows</h3><p>The AI check confirms the task, the ringing stops, and your consistency keeps building.</p><img src="${base}assets/proof.jpg" alt="iWill confirming: Done. Nicely handled" loading="lazy" width="540" height="1169"></div>
    </div>
  </section>

  <section>
    <h2>Built for people who mean it</h2>
    <ul class="points">
      <li><b>An alarm for heavy sleepers</b><span>It doesn’t stop because you hit a button. It stops when you’re up and you’ve shown it.</span></li>
      <li><b>Snooze once, not forever</b><span>A few minutes, then it’s back. “Later” stops being an option.</span></li>
      <li><b>No reusing old photos</b><span>Proof comes from iWill’s own camera, taken right then.</span></li>
      <li><b>Private by design</b><span>Your photo is checked and not kept. Your reminders stay on your phone.</span></li>
    </ul>
  </section>

  <section>
    <div class="cta">
      <h2>Do the thing you said you would</h2>
      <p>Start with one small habit tomorrow morning.</p>
      ${badges(base, links)}
    </div>
  </section>
</main>
${footer(base)}`;
}

const DESCRIPTION = 'iWill is the alarm that keeps ringing until you take a photo that proves you did it: get out of bed, work out, drink water.';
// The home page's search snippet: says "habit tracker" and "accountability", what people search for.
const HOME_DESCRIPTION =
  'iWill is a habit tracker and alarm that keeps ringing until a photo proves you did it. Add an accountability buddy. Free on iPhone and Android.';

// Tells Google what the site is about: the app on both stores, and who makes it. No ratings here:
// Google only accepts ratings collected on the page itself.
const HOME_LD = JSON.stringify([
  {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    name: 'iWill: Habit & Accountability',
    alternateName: 'iWill',
    description: HOME_DESCRIPTION,
    url: `https://${site.domain}/`,
    image: `https://${site.domain}/assets/logo.png`,
    screenshot: ['alarm', 'home', 'camera', 'proof'].map((s) => `https://${site.domain}/assets/${s}.jpg`),
    operatingSystem: 'iOS, Android',
    applicationCategory: 'LifestyleApplication',
    installUrl: [`https://apps.apple.com/app/id${site.appStoreId}`, `https://play.google.com/store/apps/details?id=${site.playPackage}`],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Organization', name: 'CayKen' },
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'iWill', url: `https://${site.domain}/` },
]).replace(/</g, '\\u003c');

// Home page.
fs.writeFileSync(
  'index.html',
  head({
    title: 'iWill: Habit tracker & alarm that won’t stop until you do it',
    description: HOME_DESCRIPTION,
    base: './',
    path: '',
    extra: `<script type="application/ld+json">${HOME_LD}</script>`,
  }) +
    landing({ base: './', links: { apple: appStoreUrl('website'), play: playUrl('website', 'web', 'home') } }),
);

// One page per creator, at /<slug>/.
const slugs = new Set();
for (const c of creators) {
  if (!/^[a-z0-9-]{2,40}$/.test(c.slug)) throw new Error(`creators.json: "${c.slug}" must be 2-40 lowercase letters, digits or dashes`);
  if (['assets', 'privacy', 'terms', 'delete-data', 'blog', 'posts', 'about', 'user', 'buddy'].includes(c.slug) || slugs.has(c.slug)) throw new Error(`creators.json: "${c.slug}" is taken`);
  slugs.add(c.slug);
  if (c.code !== undefined) {
    if (!/^[A-Z0-9]{3,16}$/.test(c.code)) throw new Error(`creators.json: code "${c.code}" must be 3-16 capital letters or digits`);
  }
  const links = { apple: appStoreUrl(c.slug), play: playUrl(c.source || 'creator', 'creator', c.slug) };
  const iphone = c.code && c.redeem !== false ? redeemUrl(c.code) : links.apple;
  // On a phone: straight to the store (add ?stay to the link to see the page instead).
  const redirect = `<script>(function(){if(/[?&]stay\\b/.test(location.search))return;var d=document.documentElement;if(d.classList.contains('is-ios'))location.replace(${JSON.stringify(iphone)});${
    site.playLive ? `else if(d.classList.contains('is-android'))location.replace(${JSON.stringify(links.play)});` : ''
  }})();</script>`;
  const code = c.code
    ? ` Use code <span class="code">${esc(c.code)}</span>${c.codeNote ? ` for ${esc(c.codeNote)}` : ''}.`
    : '';
  const welcome = `<div class="welcome"><span>Here from <b>${esc(c.name)}</b>? Welcome.${code}</span></div>`;
  fs.mkdirSync(c.slug, { recursive: true });
  fs.writeFileSync(
    `${c.slug}/index.html`,
    head({ title: 'Get iWill', description: DESCRIPTION, base: '../', noindex: true, extra: redirect }) + landing({ base: '../', links, welcome }),
  );
}
// Remove pages of creators taken out of creators.json (folders this build made before).
const made = fs.existsSync('.creators') ? JSON.parse(fs.readFileSync('.creators', 'utf8')) : [];
for (const old of made) if (!slugs.has(old) && fs.existsSync(`${old}/index.html`)) fs.rmSync(old, { recursive: true });
fs.writeFileSync('.creators', JSON.stringify([...slugs]));

// Unknown addresses (a mistyped creator link): back to the home page. A buddy link,
// /user/<token>, goes to the buddy page with the token after # (kept out of server logs).
fs.writeFileSync(
  '404.html',
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>iWill</title><meta name="robots" content="noindex">
<script>(function(){var m=location.pathname.match(/^\\/user\\/([A-Za-z0-9]{16,64})\\/?$/);if(m){location.replace('/user/#'+m[1]);return;}location.replace(location.hostname.endsWith('github.io')?'/iwill-legal/':'/');})();</script></head><body><p><a href="/">Go to iWill</a></p></body></html>`,
);

// The accountability buddy's page (docs/accountability-buddy-plan.md in the app repo):
// getiwill.app/user/<token> lands here as /user/#<token>; emails link to /user/?k=<key>.
// buddy/page.js renders it from iWill's `buddy` function; buddy/text.json has its words.
{
  const text = JSON.parse(fs.readFileSync('buddy/text.json', 'utf8'));
  const config = {
    api: site.buddy.api,
    key: site.buddy.key,
    oneLink: site.buddy.oneLink || '',
    appStore: appStoreUrl('buddy'),
    play: playUrl('buddy', 'web', 'buddy'),
  };
  const style = `<style>
.buddy{max-width:560px;margin:0 auto;padding:0 20px 56px}
.buddy h1{font-size:clamp(32px,7vw,44px);margin:8px 0 6px}.buddy h2{font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:var(--soft);margin:26px 4px 10px}.buddy h3{font-size:17px;margin:18px 0 8px}
.buddy .lede{font-size:20px;font-weight:700;margin:0 0 6px}.muted{color:var(--soft)}.small{font-size:14px}.big{font-size:18px;font-weight:700;margin:0}
.card{background:var(--card);border:1px solid var(--line);border-radius:24px;padding:20px;margin:18px 0}.card h2{margin-top:0}
.item{display:grid;grid-template-columns:30px 1fr;gap:12px;align-items:start;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:14px 16px;margin:8px 0}
.item p{margin:0}.sentence{font-weight:700}.item.due .sentence{font-weight:500;color:var(--soft)}
.mark{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;border:1px solid var(--line);font-weight:800}
.item.done .mark{background:#0E6B55;color:#fff;border-color:#0E6B55}.item.missed .mark{background:#FDE2DE;color:#A4271A;border-color:#FDE2DE}
.reactions{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px}.emoji{font-size:22px;min-width:46px;min-height:42px;border-radius:999px;border:1px solid transparent;background:transparent;cursor:pointer}
.emoji.on{border:1.5px solid var(--ink);background:color-mix(in srgb,var(--accent) 45%,transparent)}.big-emoji .emoji{font-size:30px;min-width:54px;min-height:54px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.chip{font:700 15px Manrope,system-ui,sans-serif;padding:10px 16px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}
.btn{display:inline-block;font:800 16px Manrope,system-ui,sans-serif;background:var(--ink);color:var(--bg);border:0;border-radius:999px;padding:14px 22px;text-decoration:none;cursor:pointer}
.link{font:700 15px Manrope,system-ui,sans-serif;background:none;border:0;padding:0;color:var(--soft);text-decoration:underline;cursor:pointer}
.message{margin-top:16px}.message .row input{min-width:0}.message .btn:disabled{opacity:.5}.toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translate(-50%,16px);max-width:calc(100% - 40px);width:max-content;background:var(--ink);color:var(--bg);font:700 16px Manrope,system-ui,sans-serif;padding:14px 22px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.18);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;text-align:center;z-index:10}.toast.on{opacity:1;transform:translate(-50%,0)}.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.row+.row{margin-top:14px}.row .link{padding:12px 10px}.row input{flex:1;min-width:180px;font:500 17px Manrope,system-ui,sans-serif;padding:12px 16px;border-radius:16px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
.ask label{display:block;margin-bottom:12px}.notice{background:color-mix(in srgb,var(--accent) 45%,transparent);border-radius:18px;padding:14px 18px;font-weight:700;margin:14px 0}
.leave{text-align:center;margin-top:28px}.buddy .badges{display:flex;gap:12px;flex-wrap:wrap;align-items:center}.buddy .badges img{height:48px;width:auto}
</style>`;
  fs.mkdirSync('user', { recursive: true });
  fs.writeFileSync(
    'user/index.html',
    head({ title: 'iWill · Accountability buddy', description: 'How your friend is doing with what they said they’d do.', base: '../', noindex: true, extra: style, analytics: false }) +
      `${topBar('../')}<main class="buddy" id="app" aria-live="polite"><p class="muted">…</p></main>` +
      `<script>var CONFIG=${JSON.stringify(config)};var TEXT=${JSON.stringify(text).replace(/</g, '\\u003c')};</script>` +
      `<script>${fs.readFileSync('buddy/page.js', 'utf8')}</script>` +
      footer('../'),
  );
}

// Legal pages.
const legal = [
  ['privacy', 'Privacy policy', 'privacy.md'],
  ['terms', 'Terms of use', 'terms.md'],
  ['delete-data', 'Delete your data', 'delete-data.md'],
];
// Their source is the app repo; where it isn't (the daily blog job on GitHub), the built pages stay.
const LEGAL_DIR = process.env.LEGAL_DIR ?? 'D:/iwill/docs/legal';
const haveLegal = fs.existsSync(LEGAL_DIR);
for (const [slug, title, file] of haveLegal ? legal : []) {
  const md = fs.readFileSync(`${LEGAL_DIR}/${file}`, 'utf8');
  fs.mkdirSync(slug, { recursive: true });
  fs.writeFileSync(
    `${slug}/index.html`,
    head({ title: `${title} · iWill`, description: `${title} for iWill.`, base: '../', path: `${slug}/` }) +
      `${topBar('../')}<main class="doc">${marked.parse(md)}</main>${footer('../')}`,
  );
}

// Blog: posts/<slug>.md becomes /blog/<slug>/. Front matter between --- lines:
//   title, description (meta, 150-160 characters), date (YYYY-MM-DD), keyword; draft: true hides it.
// A post dated in the future stays hidden until that day, so a batch goes out one a day: the daily
// GitHub workflow rebuilds the site each morning (.github/workflows/daily-build.yml).
const today = new Date().toISOString().slice(0, 10);
function readPost(file) {
  const text = fs.readFileSync(`posts/${file}`, 'utf8').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`posts/${file}: missing front matter`);
  const data = Object.fromEntries(
    m[1].split('\n').filter(Boolean).map((line) => {
      const i = line.indexOf(':');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
    }),
  );
  const slug = file.replace(/\.md$/, '');
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) throw new Error(`posts/${file}: the file name must be lowercase letters, digits and dashes`);
  for (const k of ['title', 'description', 'date']) if (!data[k]) throw new Error(`posts/${file}: no ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error(`posts/${file}: date must be YYYY-MM-DD`);
  const words = m[2].split(/\s+/).length;
  return { slug, ...data, body: m[2], minutes: Math.max(2, Math.round(words / 220)) };
}
const posts = (fs.existsSync('posts') ? fs.readdirSync('posts').filter((f) => f.endsWith('.md')) : [])
  .map(readPost)
  .filter((p) => p.draft !== 'true' && p.date <= today)
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
// The author (site.json "author"): every post carries their byline, and /about/ is their page.
// Photo: put a square JPEG in assets/ and set "photo": "assets/melvin.jpg".
const author = site.author ?? { name: 'iWill', role: '', bio: [], links: [] };
const authorUrl = `https://${site.domain}/about/`;
const authorLd = {
  '@type': 'Person', name: author.name, url: authorUrl, jobTitle: author.role || undefined,
  worksFor: { '@type': 'Organization', name: 'CayKen' }, sameAs: author.links?.length ? author.links.map((l) => l.url) : undefined,
  image: author.photo ? `https://${site.domain}/${author.photo}` : undefined,
};
const avatar = (base, size) =>
  author.photo
    ? `<img class="avatar" src="${base}${esc(author.photo)}" alt="${esc(author.name)}" width="${size}" height="${size}">`
    : `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size / 2.4)}px">${esc(author.name.slice(0, 1))}</span>`;
const byline = (base) =>
  `<div class="byline">${avatar(base, 36)}<span>By <a href="${base}about/">${esc(author.name)}</a>${author.role ? `, ${esc(author.role)}` : ''}</span></div>`;
const longDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const postItem = (p, base) => `<li><a href="${base}${p.slug}/"><b>${esc(p.title)}</b><span>${esc(p.description)}</span></a></li>`;

fs.mkdirSync('blog', { recursive: true });
for (const p of posts) {
  const url = `https://${site.domain}/blog/${p.slug}/`;
  const jsonld = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
    datePublished: p.date, mainEntityOfPage: url, image: `https://${site.domain}/assets/share.jpg`,
    author: authorLd, publisher: { '@type': 'Organization', name: 'iWill', url: `https://${site.domain}/` },
  }).replace(/</g, '\\u003c');
  const extra = `<link rel="canonical" href="${url}"><script type="application/ld+json">${jsonld}</script>`;
  const others = posts.filter((o) => o.slug !== p.slug).slice(0, 3);
  const links = { apple: appStoreUrl(`blog-${p.slug}`), play: playUrl('blog', 'web', p.slug) };
  fs.mkdirSync(`blog/${p.slug}`, { recursive: true });
  fs.writeFileSync(
    `blog/${p.slug}/index.html`,
    head({ title: `${p.title} · iWill`, description: p.description, base: '../../', extra }) +
      `${topBar('../../')}<main class="doc"><p class="post-meta">${longDate(p.date)} · ${p.minutes} min read</p><h1>${esc(p.title)}</h1>${byline('../../')}${marked.parse(p.body)}
<div class="post-cta"><h2>The alarm that won’t stop until you do it</h2><p>iWill keeps ringing until you take a photo that proves you did it. Free to use.</p>${badges('../../', links)}</div>
${others.length ? `<div class="more"><h2>More from the blog</h2><ul class="posts">${others.map((o) => postItem(o, '../')).join('')}</ul></div>` : ''}</main>${footer('../../')}`,
  );
}
fs.writeFileSync(
  'blog/index.html',
  head({ title: 'The iWill blog: waking up, habits and doing what you said', description: 'Practical ideas for getting out of bed, building habits that stick and keeping promises to yourself, from the makers of iWill.', base: '../', extra: `<link rel="canonical" href="https://${site.domain}/blog/">` }) +
    `${topBar('../')}<main class="blog"><span class="eyebrow">The iWill blog</span><h1>Do the thing you said you would</h1><p class="lede">Waking up, building habits and keeping promises to yourself.</p>${
      posts.length ? `<ul class="posts">${posts.map((p) => postItem(p, '')).join('')}</ul>` : '<p class="lede">The first posts are on their way.</p>'
    }</main>${footer('../')}`,
);
// The author's page.
fs.mkdirSync('about', { recursive: true });
fs.writeFileSync(
  'about/index.html',
  head({
    title: `${author.name}, ${author.role || 'author'} · iWill`,
    description: (author.bio?.[0] ?? '').slice(0, 155),
    base: '../',
    extra: `<link rel="canonical" href="${authorUrl}"><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: authorLd }).replace(/</g, '\\u003c')}</script>`,
  }) +
    `${topBar('../')}<main class="doc"><div class="author-head">${avatar('../', 72)}<div><h1>Hi, I'm ${esc(author.name)}</h1>${
      author.role ? `<p class="post-meta">${esc(author.role[0].toUpperCase() + author.role.slice(1))}</p>` : ''
    }</div></div>${(author.bio ?? []).map((b) => `<p>${esc(b)}</p>`).join('')}${
      author.links?.length ? `<p>${author.links.map((l) => `<a href="${esc(l.url)}" rel="me noopener" target="_blank">${esc(l.label)}</a>`).join(' · ')}</p>` : ''
    }${posts.length ? `<div class="more"><h2>My latest posts</h2><ul class="posts">${posts.slice(0, 6).map((o) => postItem(o, '../blog/')).join('')}</ul></div>` : ''}</main>${footer('../')}`,
);

// Remove pages of posts that were taken out (or moved back to a later date).
const madePosts = fs.existsSync('.posts') ? JSON.parse(fs.readFileSync('.posts', 'utf8')) : [];
for (const old of madePosts) if (!posts.some((p) => p.slug === old) && fs.existsSync(`blog/${old}`)) fs.rmSync(`blog/${old}`, { recursive: true });
fs.writeFileSync('.posts', JSON.stringify(posts.map((p) => p.slug)));

// For search engines: every public page, and where the sitemap is.
const pages = ['', 'blog/', ...posts.map((p) => `blog/${p.slug}/`), 'about/', 'privacy/', 'terms/'];
fs.writeFileSync(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((pg) => {
      const post = posts.find((p) => pg === `blog/${p.slug}/`);
      return `  <url><loc>https://${site.domain}/${pg}</loc>${post ? `<lastmod>${post.date}</lastmod>` : ''}</url>`;
    })
    .join('\n')}\n</urlset>\n`,
);
fs.writeFileSync('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: https://${site.domain}/sitemap.xml\n`);

// The custom domain (only once its DNS points at GitHub Pages; see README).
if (site.customDomain) fs.writeFileSync('CNAME', `${site.domain}\n`);
else if (fs.existsSync('CNAME')) fs.rmSync('CNAME');

if (!site.appStoreProviderToken) console.warn('Note: no appStoreProviderToken in site.json, so App Store links are not tagged per creator yet.');
console.log(
  `built: home, ${slugs.size} creator link(s), ${haveLegal ? legal.length : 'no (source not here)'} legal pages, ${posts.length} blog post(s)${
    site.customDomain ? `, CNAME ${site.domain}` : ''
  }`,
);
