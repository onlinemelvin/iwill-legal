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
import { renderPost, withToc, FIGURE_CSS } from './blog-figures.mjs';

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
.sub{color:var(--soft);font-size:18px;margin:-16px 0 26px;max-width:40em}
.stage{position:relative;justify-self:center}
.glow{position:absolute;inset:-12% -18%;z-index:-1;border-radius:50%;background:radial-gradient(closest-side,var(--glow2),transparent);animation:drift 16s ease-in-out infinite alternate}
.phone video{display:block;border-radius:34px;width:100%;height:auto;aspect-ratio:540/1168;object-fit:cover;background:var(--bg)}
.bob{animation:bob 6s ease-in-out infinite}
.chip{position:absolute;white-space:nowrap;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:9px 14px;font-weight:800;font-size:14px;box-shadow:0 14px 34px -14px rgba(23,25,27,.35)}
.chip-a{top:14%;left:-64px;animation:bob 7s ease-in-out -2s infinite}.chip-b{bottom:16%;right:-56px;animation:bob 8s ease-in-out -4s infinite}
.stats{display:flex;flex-wrap:wrap;gap:14px;margin:0 0 20px}.stat{flex:1 1 140px;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px 20px}
.stat i{font-style:normal}.stat b{display:block;font-weight:800;font-size:30px;letter-spacing:-.02em;line-height:1.15}.stat span{color:var(--soft);font-size:15px}.stat .star{color:#e8a700;font-size:24px}
.marquee{overflow:hidden;padding:6px 0 10px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
.track{display:flex;gap:12px;width:max-content;animation:slide 48s linear infinite}
.track span{white-space:nowrap;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:9px 16px;font-weight:700;font-size:15px;color:var(--soft)}
.feature{display:grid;grid-template-columns:.8fr 1.2fr;gap:48px;align-items:center}.feature h2{margin-bottom:28px}
.points.one{grid-template-columns:1fr}.feature.flip{grid-template-columns:1.2fr .8fr}.band-link{margin:24px 0 0;font-weight:800}.band-link a{color:#A0EEDD}.band .phone{background:#000;width:min(270px,72vw)}
.tiers{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-bottom:22px}
.tier{background:var(--card);border:1px solid var(--line);border-radius:28px;padding:22px}.tier.pro{background:color-mix(in srgb,var(--accent) 26%,var(--card))}
.tier h3{font-weight:800;font-size:21px;margin:0 0 10px}.tier ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.tier li{position:relative;padding-left:28px;color:var(--soft)}.tier li:before{content:"✓";position:absolute;left:0;top:0;font-weight:800;color:var(--accent-ink)}
.faq{display:grid;gap:12px;max-width:760px}
.faq details{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:0 20px}
.faq summary{cursor:pointer;list-style:none;font-weight:800;font-size:18px;padding:16px 28px 16px 0;position:relative}
.faq summary::-webkit-details-marker{display:none}.faq summary:after{content:"+";position:absolute;right:0;top:12px;font-size:24px;font-weight:700;color:var(--accent-ink);transition:transform .2s}
.faq details[open] summary:after{transform:rotate(45deg)}.faq p{margin:0 0 18px;color:var(--soft)}
.js .reveal{opacity:0;transform:translateY(18px);transition:opacity .6s ease,transform .6s cubic-bezier(.2,.7,.2,1)}.js .reveal.in{opacity:1;transform:none}
.eyebrow+h2{margin-top:14px}
h1 .mark{background-repeat:no-repeat;background-size:0 100%;animation:mark .9s .5s cubic-bezier(.2,.7,.2,1) forwards}
.badge{transition:transform .2s}.badge:hover{transform:translateY(-2px)}
.step,.points li,.plan,.tier{transition:transform .25s cubic-bezier(.2,.7,.2,1),box-shadow .25s}
.step:hover,.points li:hover,.plan:hover{transform:translateY(-4px);box-shadow:0 22px 44px -26px rgba(23,25,27,.35)}
.ratings{display:flex;flex-wrap:wrap;gap:8px 18px;margin:16px 0 0}
.rated{display:inline-flex;align-items:center;gap:7px;font-size:15px;color:var(--soft)}.rated b{color:var(--ink);font-weight:800}
.stars{font-size:17px;letter-spacing:1px;line-height:1;background:linear-gradient(90deg,#e8a700 var(--fill),var(--line) var(--fill));-webkit-background-clip:text;background-clip:text;color:transparent}
.band{display:grid;grid-template-columns:1.1fr .9fr;gap:44px;align-items:center;border-radius:36px;padding:48px 44px;background:#17191B;color:#EEF2F1;position:relative;overflow:hidden}
.band:before{content:"";position:absolute;width:520px;height:520px;right:-140px;top:-180px;border-radius:50%;background:radial-gradient(closest-side,rgba(160,238,221,.28),transparent);animation:drift 14s ease-in-out infinite alternate}
.band>*{position:relative}.band h2{margin-bottom:28px}.band .sub{color:#b9c3c0}
.band .eyebrow{color:#bff3e6;background:rgba(160,238,221,.16)}
.ticks{list-style:none;margin:0;padding:0;display:grid;gap:12px}.ticks li{position:relative;padding-left:30px;color:#b9c3c0}.ticks b{color:#EEF2F1;font-weight:800}
.ticks li:before{content:"✓";position:absolute;left:0;top:0;font-weight:800;color:#A0EEDD}
.buddy-card{background:#fff;color:#17191B;border-radius:28px;padding:20px;display:grid;gap:10px;box-shadow:0 30px 70px -30px rgba(0,0,0,.6);max-width:360px;justify-self:center;width:100%}
.buddy-card b{display:block;font-weight:800;line-height:1.25}.buddy-card span{font-size:14px;color:#4b5157}
.bc-top{display:flex;align-items:center;gap:12px;margin-bottom:4px}.bc-top b{font-size:19px}
.bc-avatar{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#D0B8F2;color:#17191B!important;font-weight:800;font-size:18px!important}
.bc-row{display:flex;align-items:center;gap:12px;background:#F4FBF9;border-radius:16px;padding:10px 12px}
.bc-dot{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #dde9e5;display:grid;place-items:center;font-weight:800;font-size:13px!important}
.bc-dot.ok{background:#A0EEDD;border-color:#A0EEDD;color:#0d5b4c!important}
.bc-cheers{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}.bc-cheers span{border:1px solid #dde9e5;border-radius:999px;padding:7px 12px;font-weight:700;color:#17191B}
.bc-cheers .on{background:#17191B;color:#fff;border-color:#17191B;animation:tap 5s ease-in-out infinite}
.bc-sent{font-size:14px;font-weight:700;color:#0d5b4c;animation:sent 5s ease-in-out infinite}
.plan{position:relative}.plan .tag{position:absolute;top:18px;right:18px;margin:0}
section .cta{background:#17191B;border-color:#17191B;color:#EEF2F1;position:relative;overflow:hidden}section .cta p{color:#b9c3c0}
.cta:before{content:"";position:absolute;width:560px;height:560px;left:50%;top:-330px;margin-left:-280px;border-radius:50%;background:radial-gradient(closest-side,rgba(160,238,221,.3),transparent)}.cta>*{position:relative}
@keyframes mark{to{background-size:100% 100%}}
@keyframes tap{0%,18%{transform:scale(1)}22%{transform:scale(.93)}28%,100%{transform:scale(1)}}
@keyframes sent{0%,24%{opacity:0;transform:translateY(6px)}32%,88%{opacity:1;transform:none}100%{opacity:0}}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes drift{from{transform:translate(-4%,-3%) scale(1)}to{transform:translate(5%,4%) scale(1.12)}}
@keyframes slide{to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.bob,.chip,.glow,.track,.band:before,.bc-cheers .on,.bc-sent{animation:none}h1 .mark{animation:none;background-size:100% 100%}.js .reveal{opacity:1;transform:none;transition:none}}
.plans{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
.sale{display:grid;grid-template-columns:1.2fr 1fr;gap:14px 32px;align-items:center;background:#17191B;color:#EEF2F1;border:1px solid #2a3533;border-radius:28px;padding:22px 24px;margin:0 0 22px}.sale>div>b{display:block;font-weight:800;font-size:21px;line-height:1.25;margin-bottom:4px}.sale span,.sale li{color:#b9c3c0;font-size:16px}.sale li b{color:#EEF2F1}.sale a{color:#A0EEDD;font-weight:800}.sale ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.plan{background:var(--card);border:1px solid var(--line);border-radius:28px;padding:22px 22px 24px}
.plan.best{border:2px solid var(--ink)}
.plan .tag{display:inline-block;font-weight:800;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--accent-ink);background:color-mix(in srgb,var(--accent) 55%,transparent);border-radius:999px;padding:4px 10px;margin-bottom:10px}
.plan h3{font-weight:800;font-size:21px;margin:0 0 4px}.plan .price{font-weight:800;font-size:34px;letter-spacing:-.02em;line-height:1.1}.plan .price small{font-size:16px;font-weight:700;color:var(--soft);letter-spacing:0}
.plan p{color:var(--soft);font-size:16px;margin:8px 0 0}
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
@media (max-width:820px){.sale{grid-template-columns:1fr}.hero{grid-template-columns:1fr;gap:34px;padding-top:12px}.steps{grid-template-columns:1fr}.points{grid-template-columns:1fr}.plans{grid-template-columns:1fr}.tiers{grid-template-columns:1fr}.feature,.feature.flip{grid-template-columns:1fr;gap:28px}.band{grid-template-columns:1fr;padding:32px 22px;gap:28px;border-radius:28px}.chip-a{left:-10px}.chip-b{right:-10px}section{padding:40px 0}.top a.nav{display:none}.doc{margin:10px 16px 48px;padding:22px 18px}.blog{margin:10px 16px 48px}}
`;

/** Marks the page with the phone it's on (is-ios / is-android), so it shows the right badge. */
const DEVICE = `(function(){var u=navigator.userAgent,d=document.documentElement;d.classList.add('js');var ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);if(ios)d.classList.add('is-ios');else if(/Android/.test(u))d.classList.add('is-android');})();`;

// Google Analytics 4: set "ga4": "G-XXXXXXX" in site.json to turn it on for every page.
const GA4 = /^G-[A-Z0-9]{4,20}$/.test(site.ga4 ?? '')
  ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${site.ga4}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${site.ga4}');</script>`
  : '';

// PostHog, in its own website project (never the app's: the admin counts anyone with an event as an
// app user): set "posthog": { "key": "phc_…", "host": "https://us.i.posthog.com" } in site.json.
// Cookieless (memory persistence), no recordings, no autocapture: page views, time on page, where
// visitors came from, and store_click {store, page} when an App Store or Google Play link is tapped.
const PH = /^phc_[A-Za-z0-9]{20,}$/.test(site.posthog?.key ?? '')
  ? `<script>!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},o="init capture register get_distinct_id opt_out_capturing".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);posthog.init(${JSON.stringify(site.posthog.key)},{api_host:${JSON.stringify(site.posthog.host || 'https://us.i.posthog.com')},persistence:'memory',person_profiles:'identified_only',autocapture:false,disable_session_recording:true,capture_pageview:true,capture_pageleave:true});document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var s=/apps\\.apple\\.com/.test(a.href)?'app_store':/play\\.google\\.com/.test(a.href)?'google_play':'';if(s)posthog.capture('store_click',{store:s,page:location.pathname})},true);</script>`
  : '';

// path: the page's address after the domain ('' for home, 'privacy/'); gives it a canonical link and og:url.
function head({ title, description, base, noindex = false, extra = '', analytics = true, path, image = 'assets/share.jpg', type = 'website', blog = false }) {
  const url = path === undefined ? '' : `https://${site.domain}/${path}`;
  return `<!doctype html>
<html lang="en"${site.playLive ? '' : ' class="play-soon"'}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>${url ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">` : ''}
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}<meta name="apple-itunes-app" content="app-id=${site.appStoreId}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="https://${site.domain}/${image}"><meta property="og:type" content="${type}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F4FBF9">${site.pinterestVerify ? `<meta name="p:domain_verify" content="${site.pinterestVerify}"/>` : ''}
<link rel="icon" type="image/png" href="${base}assets/favicon.png"><link rel="apple-touch-icon" href="${base}assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&display=swap" rel="stylesheet">
<script>${DEVICE}</script>${analytics ? GA4 + PH : ''}${extra}
<style>${STYLE}${blog ? FIGURE_CSS : ''}</style></head><body>`;
}

function topBar(base) {
  return `<div class="wrap"><header class="top"><a class="brand" href="${base}"><img src="${base}assets/logo.png" alt="" width="34" height="34">iWill</a><a class="nav" href="${base}#how">How it works</a><a class="nav" href="${base}#pricing">Pricing</a><a class="nav" href="${base}blog/">Blog</a><a class="nav" href="${base}privacy/">Privacy</a></header></div>`;
}

function footer(base) {
  return `<div class="wrap"><footer><span class="by">© ${new Date().getFullYear()} iWill, by <a href="https://cayken.io/">CayKen</a></span><a href="${base}blog/">Blog</a><a href="${base}about/">About</a><a href="${base}press/">Press</a><a href="${base}privacy/">Privacy</a><a href="${base}terms/">Terms</a><a href="${base}delete-data/">Delete your data</a><a href="https://www.trustpilot.com/review/getiwill.app" rel="noopener">Trustpilot</a><a href="https://gohaven.app/">Haven, our family app</a><a href="mailto:${site.contact}">Contact</a></footer></div></body></html>`;
}

/** The two store badges, tagged for this page's source. */
function badges(base, links) {
  const apple = `<a class="badge badge-apple" href="${esc(links.apple)}"><img src="${base}assets/app-store-badge.svg" alt="Download on the App Store" width="162" height="54"></a>`;
  const play = site.playLive
    ? `<a class="badge badge-play" href="${esc(links.play)}"><img src="${base}assets/google-play-badge.png" alt="Get it on Google Play" width="207" height="80"></a>`
    : `<span class="soon" aria-label="Coming soon to Google Play"><span class="badge-play"><img src="${base}assets/google-play-badge.png" alt="" width="207" height="80"></span><span>Coming soon</span></span>`;
  return `<div class="badges">${apple}${play}</div>${site.playLive ? '' : '<p class="android-note">iWill is on iPhone now. The Android version is coming soon to Google Play.</p>'}`;
}

// Sections fade up as they scroll into view; counters count up; videos only play while on screen.
// With motion turned off in the phone's settings, everything is simply there and videos stay on their poster.
const MOTION = `(function(){var still=matchMedia('(prefers-reduced-motion: reduce)').matches;var els=[].slice.call(document.querySelectorAll('.reveal'));
if(still||!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});if(still)[].forEach.call(document.querySelectorAll('video'),function(v){v.removeAttribute('autoplay');v.pause()});return}
var seen=new IntersectionObserver(function(list){list.forEach(function(x,i){if(!x.isIntersecting)return;var e=x.target;seen.unobserve(e);setTimeout(function(){e.classList.add('in')},Math.min(i,4)*70);
[].forEach.call(e.querySelectorAll('[data-count]'),function(b){var to=+b.getAttribute('data-count'),t0=performance.now();(function tick(t){var k=Math.min(1,(t-t0)/1400);b.textContent=Math.round(to*(1-Math.pow(1-k,3))).toLocaleString('en-US');if(k<1)requestAnimationFrame(tick)})(t0)})})},{rootMargin:'0px 0px -8% 0px'});
els.forEach(function(e){seen.observe(e)});
var play=new IntersectionObserver(function(list){list.forEach(function(x){var v=x.target;if(x.isIntersecting){var p=v.play();if(p&&p.catch)p.catch(function(){})}else v.pause()})},{threshold:.25});
[].forEach.call(document.querySelectorAll('video'),function(v){play.observe(v)})})();`;

// Numbers shown on the home page (stats.json, refreshed by `node stats.mjs`), always rounded down.
// A store's rating shows its count from `minRatings` ratings, a counter shows from `minCount`.
const stats = fs.existsSync('stats.json') ? JSON.parse(fs.readFileSync('stats.json', 'utf8')) : {};
const big = (n) => Number(n).toLocaleString('en-US');

/** 1316 -> "1,300": rounded down, so the page never claims more than is true. Shown with a "+". */
const floorTo = (n, step) => Math.floor(n / step) * step;

function proof() {
  const items = [];
  const add = (n, step, label) => {
    if (n) items.push(`<div class="stat"><b><i data-count="${floorTo(n, step)}">${big(floorTo(n, step))}</i>+</b><span>${label}</span></div>`);
  };
  add(stats.peopleFirst30Days, 100, 'people tried iWill in its first 30 days');
  if (stats.habitsDone >= (stats.minCount ?? 1000)) add(stats.habitsDone, 100, 'habits done with iWill');
  add(stats.countries, 10, 'countries where iWill has been used');
  items.push('<div class="stat"><b><i data-count="17">17</i></b><span>languages in the app</span></div>');
  return `<div class="stats reveal">${items.join('')}</div>`;
}

function rated(base) {
  const items = [];
  for (const [key, label] of [['appStore', 'on the App Store'], ['googlePlay', 'on Google Play']]) {
    const r = stats[key];
    if (!r || !r.rating || !r.count) continue;
    const n = Number(r.rating).toFixed(1);
    const count = r.count >= (stats.minRatings ?? 5) ? ` (${big(r.count)})` : '';
    items.push(`<span class="rated" role="img" aria-label="Rated ${n} out of 5 ${label}"><span class="stars" style="--fill:${(Number(r.rating) / 5) * 100}%" aria-hidden="true">★★★★★</span><b>${n}</b> ${label}${count}</span>`);
  }
  return items.length ? `<div class="ratings">${items.join('')}</div>` : '';
}

const HABITS = ['Get out of bed', 'Make my bed', 'Drink a glass of water', 'Work out', 'Stretch for 5 minutes', 'Take my vitamins', 'Read 10 pages', 'Walk the dog', 'Study for an hour', 'Floss', 'Meditate', 'Go to bed on time'];

// The home page's "Guides" list: the posts closest to page 1 in Google and the ones for our
// main searches (Search Console, 2026-12-21). A link from the home page is the strongest
// internal link the site can give. Titles and descriptions come from each post's front matter.
const HOME_GUIDES = [
  'alarm-that-makes-you-get-out-of-bed',
  'alarm-app-for-heavy-sleepers',
  'habit-tracker-that-asks-for-proof',
  'best-accountability-apps',
  'best-habit-tracker-app-compared',
  'drink-water-reminder-app',
  'stickk-alternative',
  'new-year-proof-challenge',
  'alarm-clock-that-makes-you-take-a-picture',
  'new-years-resolution-statistics',
];
function homeGuides(base) {
  const field = (src, name) => {
    const m = src.match(new RegExp(`^${name}:\\s*(".*")\\s*$`, 'm'));
    return m ? JSON.parse(m[1]) : null;
  };
  const items = HOME_GUIDES.flatMap((slug) => {
    if (!fs.existsSync(`posts/${slug}.md`)) return [];
    const src = fs.readFileSync(`posts/${slug}.md`, 'utf8').split(/^---\s*$/m)[1] ?? '';
    const title = field(src, 'title');
    if (!title || field(src, 'draft') === 'true') return [];
    return [`<li><a href="${base}blog/${slug}/"><b>${esc(title)}</b><span>${esc(field(src, 'description') ?? '')}</span></a></li>`];
  });
  return items.length
    ? `<section>
    <span class="eyebrow reveal">Guides</span>
    <h2 class="reveal">From the iWill blog</h2>
    <ul class="posts guides reveal">${items.join('')}</ul>
    <p class="fine"><a href="${base}blog/">All posts</a></p>
  </section>

  `
    : '';
}

const FAQ = [
  ['Is iWill free?', 'Yes. The free plan covers alarms for all your habits, photo proof on one of them, and this week’s progress. iWill Pro adds photo proof on every habit, your full history, the calendars and heatmaps, the widget, an accountability buddy and more.'],
  ['Does it ring when the app is closed or my phone is locked?', 'Yes. The alarm rings with the app closed and the phone locked, and it keeps ringing until you show you did the thing.'],
  ['What if I really can’t do it right now?', 'Each alarm has one short snooze. For a real emergency there is Emergency Silence: it stops the ringing for an hour, up to three times a month, and shows in your history as silenced.'],
  ['What happens to my photos?', 'A photo is sent for the check and is not kept afterwards. With Pro you can keep a private journal of your proof photos, on your phone only.'],
  ['What does my accountability buddy see?', 'How your week is going: what you did, what’s coming up and what you missed. They get a message when you miss one and a wrap-up on Sunday, and they can send you a cheer. It’s free for them and they don’t need the app.'],
  ['Which phones and languages does iWill work on?', 'iPhones with iOS 26 or later, and Android phones. The app comes in 17 languages, including Spanish, French, German, Portuguese, Japanese, Korean, Chinese and Arabic.'],
  ['Can I pay once instead of subscribing?', 'Yes. Lifetime is a single payment of $59.99 and nothing renews. Monthly and yearly start with a free trial.'],
];

/** A looping, silent screen video in a phone frame; the poster shows until it plays (and for people who turned motion off). */
function phoneVideo(base, name, poster, alt, extra = '') {
  return `<div class="phone${extra}"><video autoplay muted loop playsinline preload="metadata" poster="${base}assets/${poster}" aria-label="${esc(alt)}" width="540" height="1168"><source src="${base}assets/${name}.mp4" type="video/mp4"></video></div>`;
}

/** The New Year Proof Challenge, on the home page until January 31, 2027 (the daily build takes it down). */
function challenge(base) {
  if (new Date() >= new Date('2027-02-01T05:00:00Z')) return '';
  return `<section id="challenge">
    <div class="band reveal">
      <div>
        <span class="eyebrow">January 1 to 31 · Free</span>
        <h2>The New Year Proof Challenge</h2>
        <p class="sub">Pick one habit. Prove it with a photo every day in January, and watch the month fill in.</p>
        <ul class="ticks">
          <li><b>One habit,</b> small enough for your worst day.</li>
          <li><b>One photo a day.</b> The free plan covers it.</li>
          <li><b>Join any day in January.</b> From the 1st it’s on the app’s Today screen.</li>
        </ul>
        <p class="band-link"><a href="${base}blog/new-year-proof-challenge/">How it works, with a printable tracker</a></p>
      </div>
      <div class="phone"><img src="${base}assets/home/challenge.jpg" alt="The New Year Proof Challenge in iWill: a January calendar with 21 days proven" loading="lazy" width="540" height="1169"></div>
    </div>
  </section>

  `;
}

/**
 * The New Year sale (domain/sale.ts in the app): 50% off the first year of the yearly plan, through
 * January 4, 2027. The script hides it on the visitor's own January 5, the daily build removes it.
 * Not on creator pages, which carry their own code.
 */
function sale() {
  if (new Date() >= new Date('2027-01-05T12:00:00Z')) return '';
  return `<div class="sale" id="sale">
      <div><b>New Year sale: 50% off your first year</b><span>Yearly is $14.99 for the first year instead of $29.99, through January 4. It then renews at $29.99 a year unless you cancel. Paid up front, with no free trial. For new and returning subscribers.</span></div>
      <ul>
        <li><b>iPhone:</b> <a href="${esc(redeemUrl('NEWYEAR50'))}">use the code NEWYEAR50</a> in the App Store.</li>
        <li><b>Android:</b> open iWill Pro in the app. Yearly is already half price there.</li>
      </ul>
    </div>
    <script>if(new Date()>=new Date(2027,0,5))document.getElementById('sale').remove()</script>
    `;
}

function landing({ base, links, welcome = '' }) {
  return `${topBar(base)}
<main>
<div class="wrap">
  <div class="hero">
    <div>
      ${welcome}
      <span class="eyebrow">Habit tracker with a photo alarm</span>
      <h1>The alarm that won’t stop until you <span class="mark">do it</span></h1>
      <p class="lede">Set a reminder for anything: get out of bed, work out, drink water. When it rings, take a photo that proves you did it. Only then does it stop.</p>
      ${badges(base, links)}
      ${rated(base)}<p class="fine">Free on iPhone and Android. Pro from $2.50 a month with a subscription, or $59.99 once for lifetime.</p>
    </div>
    <div class="stage">
      <span class="glow" aria-hidden="true"></span>
      ${phoneVideo(base, 'how', 'home.jpg', 'iWill in use: today’s habits, the alarm ringing at 6:30 AM, the photo, and the check passing', ' bob')}
      <span class="chip chip-a" aria-hidden="true">🔥 13 day streak</span>
      <span class="chip chip-b" aria-hidden="true">✓ Photo checked</span>
    </div>
  </div>
  ${proof()}
</div>

<div class="marquee" aria-hidden="true"><div class="track">${[...HABITS, ...HABITS].map((h) => `<span>${esc(h)}</span>`).join('')}</div></div>

<div class="wrap">
  ${challenge(base)}<section id="how">
    <span class="eyebrow reveal">How it works</span>
    <h2 class="reveal">Three steps, no way around them</h2>
    <div class="steps">
      <div class="step reveal"><span class="n">1</span><h3>Pick what you’ll do</h3><p>Make your bed, drink water, stretch, work out. Choose when it rings and how you’ll prove it.</p><img src="${base}assets/home/new-habit.jpg" alt="Adding a habit in iWill: Drink some water, every day at 8:00 AM, with a photo check" loading="lazy" width="540" height="1169"></div>
      <div class="step reveal"><span class="n">2</span><h3>It rings like an alarm</h3><p>Even with the app closed or the phone locked. You get one short snooze.</p><img src="${base}assets/home/alarm-rings.jpg" alt="The iWill alarm ringing at 6:30 AM: Get out of bed" loading="lazy" width="540" height="1169"></div>
      <div class="step reveal"><span class="n">3</span><h3>Take the photo. Done</h3><p>An AI check confirms it in a few seconds, the ringing stops and your streak grows. No photo, and it rings again.</p><img src="${base}assets/camera.jpg" alt="iWill asking for a photo: Show us, make my bed" loading="lazy" width="540" height="1169"></div>
    </div>
  </section>

  <section id="progress">
    <div class="feature">
      ${phoneVideo(base, 'progress', 'progress-poster.jpg', 'A habit’s month as a calendar, its last 12 months as a heatmap, the year in review with a heatmap per habit, and the Progress tab', ' reveal')}
      <div>
        <span class="eyebrow reveal">Progress</span>
        <h2 class="reveal">See how you’re really doing</h2>
        <p class="sub reveal">Every habit keeps its own colour. A day you did it is filled in, a day you missed goes grey. With iWill Pro.</p>
        <ul class="points one">
          <li class="reveal"><b>A calendar for every habit</b><span>Each habit’s month on one screen, and a report on how the whole month went.</span></li>
          <li class="reveal"><b>Your year, habit by habit</b><span>A heatmap of the last 12 months for each habit, and a year in review you can share in December.</span></li>
          <li class="reveal"><b>On your Home Screen</b><span>A widget with your next alarm, your last 7 days and today’s progress.</span></li>
        </ul>
      </div>
    </div>
  </section>

  <section id="journal">
    <div class="feature flip">
      <div>
        <span class="eyebrow reveal">Proof journal</span>
        <h2 class="reveal">Look back at every time you did it</h2>
        <p class="sub reveal">With iWill Pro, your proof photos become a private journal: the made beds, the walks, the open books, day by day.</p>
        <ul class="points one">
          <li class="reveal"><b>Only on your phone</b><span>The journal stays on your device. We don’t keep your photos.</span></li>
          <li class="reveal"><b>Sorted by habit</b><span>See one habit at a time, with the day and the time of each photo.</span></li>
        </ul>
      </div>
      <div class="phone reveal"><img src="${base}assets/home/proof-journal.jpg" alt="The proof journal in iWill: photos of habits done, grouped by day" loading="lazy" width="540" height="1169"></div>
    </div>
  </section>

  <section id="buddy">
    <div class="band reveal">
      <div>
        <span class="eyebrow">Accountability buddy</span>
        <h2>Someone who knows if you did it</h2>
        <p class="sub">Pick a friend. They see whether you did what you said you would, and they hear about it when you don’t.</p>
        <ul class="ticks">
          <li><b>They see your week.</b> What’s done, what’s still to come and what was missed.</li>
          <li><b>They’re told when you miss one,</b> with a short wrap-up every Sunday.</li>
          <li><b>They cheer you on</b> with a reaction or a few words of their own.</li>
          <li><b>Free for them.</b> It opens from a link; they don’t need iWill. Inviting a buddy is part of iWill Pro.</li>
        </ul>
      </div>
      <div class="buddy-card" role="img" aria-label="What a buddy sees: Maya’s week, 9 of 10 done this week, with a cheer being sent">
        <div class="bc-top"><span class="bc-avatar">M</span><div><b>Maya’s week</b><span>9 of 10 done this week</span></div></div>
        <div class="bc-row"><span class="bc-dot ok">✓</span><div><b>Get out of bed</b><span>photo checked ✓</span></div></div>
        <div class="bc-row"><span class="bc-dot ok">✓</span><div><b>Morning workout</b><span>photo checked ✓</span></div></div>
        <div class="bc-row"><span class="bc-dot"></span><div><b>Read 10 pages</b><span>Coming up at 9:30 PM</span></div></div>
        <div class="bc-cheers"><span>You got this</span><span class="on">Proud of you</span><span>🔥</span></div>
        <div class="bc-sent">Your cheer has been sent to Maya</div>
      </div>
    </div>
  </section>

  <section>
    <span class="eyebrow reveal">Why it works</span>
    <h2 class="reveal">Built for people who mean it</h2>
    <ul class="points">
      <li class="reveal"><b>An alarm for heavy sleepers</b><span>It doesn’t stop because you hit a button. It stops when you’re up and you’ve shown it.</span></li>
      <li class="reveal"><b>Snooze once, not forever</b><span>A few minutes, then it’s back. “Later” stops being an option.</span></li>
      <li class="reveal"><b>No reusing old photos</b><span>Proof comes from iWill’s own camera, taken right then.</span></li>
      <li class="reveal"><b>It rings when your phone is locked</b><span>App closed, screen off: it still goes off, and it keeps going until you’ve shown it.</span></li>
      <li class="reveal"><b>Rest days that keep your streak</b><span>With Pro, plan a day off ahead. Nothing rings, and your streak carries over.</span></li>
      <li class="reveal"><b>Private by design</b><span>Your photo is checked and not kept. Your reminders stay on your phone.</span></li>
    </ul>
  </section>

  <section id="pricing">
    <span class="eyebrow reveal">Pricing</span>
    <h2 class="reveal">Free to start. Pro when you want it all</h2>
    <div class="tiers">
      <div class="tier reveal"><h3>Free</h3><ul><li>Alarms for all your habits</li><li>Photo proof on one habit</li><li>This week’s progress and your streak</li></ul></div>
      <div class="tier pro reveal"><h3>iWill Pro</h3><ul><li>Photo proof on every habit</li><li>Your full history, stats and patterns</li><li>Month calendars, heatmaps and monthly reports</li><li>Home Screen widget</li><li>Accountability buddy, free for them</li><li>Private proof journal</li><li>Rest days, alarm sounds and colour themes</li></ul></div>
    </div>
    ${welcome ? '' : sale()}<div class="plans">
      <div class="plan reveal"><h3>Monthly</h3><div class="price">$4.99 <small>a month</small></div><p>Starts with a free trial. Cancel any time.</p></div>
      <div class="plan best reveal"><span class="tag">Most popular</span><h3>Yearly</h3><div class="price">$29.99 <small>a year</small></div><p>That’s $2.50 a month. Starts with a free trial.</p></div>
      <div class="plan reveal"><span class="tag">Best value</span><h3>Lifetime</h3><div class="price">$59.99 <small>once</small></div><p>Pay once and keep Pro for good. Nothing renews.</p></div>
    </div>
    <p class="fine">Prices in US dollars. The App Store and Google Play show the price in your currency.</p>
  </section>

  <section id="faq">
    <span class="eyebrow reveal">FAQ</span>
    <h2 class="reveal">Questions, answered</h2>
    <div class="faq">
      ${FAQ.map(([q, a]) => `<details class="reveal"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n      ')}
    </div>
  </section>

  ${homeGuides(base)}<section>
    <div class="cta reveal">
      <h2>Do the thing you said you would</h2>
      <p>Start with one small habit tomorrow morning.</p>
      ${badges(base, links)}
    </div>
  </section>
</div>
</main>
<script>${MOTION}</script>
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
    publisher: { '@type': 'Organization', name: 'CayKen', url: 'https://cayken.io/' },
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'iWill', alternateName: ['iWill app', 'getiwill'], url: `https://${site.domain}/` },
  // The brand as an entity, tied to its official profiles, so a search for "iWill" can find this site.
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'iWill',
    alternateName: 'iWill app',
    url: `https://${site.domain}/`,
    logo: `https://${site.domain}/assets/logo.png`,
    email: 'hello@getiwill.app',
    sameAs: [
      `https://apps.apple.com/app/id${site.appStoreId}`,
      `https://play.google.com/store/apps/details?id=${site.playPackage}`,
      'https://www.pinterest.com/getiwill/',
      'https://www.youtube.com/@getiwill',
      'https://dev.to/getiwill',
      'https://www.trustpilot.com/review/getiwill.app',
      'https://doi.org/10.5281/zenodo.25503524',
    ],
    parentOrganization: { '@type': 'Organization', name: 'CayKen', url: 'https://cayken.io/' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  },
]).replace(/</g, '\\u003c');

// Home page.
fs.writeFileSync(
  'index.html',
  head({
    title: 'iWill app: Habit tracker & alarm that won’t stop until you do it',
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
  if (['assets', 'privacy', 'terms', 'delete-data', 'blog', 'posts', 'about', 'press', 'user', 'buddy'].includes(c.slug) || slugs.has(c.slug)) throw new Error(`creators.json: "${c.slug}" is taken`);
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
  if (data.updated && !/^\d{4}-\d{2}-\d{2}$/.test(data.updated)) throw new Error(`posts/${file}: updated must be YYYY-MM-DD`);
  const words = m[2].replace(/```fig-[\s\S]*?```/g, ' ').split(/\s+/).length;
  // Cover: assets/blog/<slug>.jpg (made by `node covers.mjs`), else the site's share image.
  const cover = fs.existsSync(`assets/blog/${slug}.jpg`) ? `assets/blog/${slug}.jpg` : null;
  return { slug, ...data, cover, body: m[2], minutes: Math.max(2, Math.round(words / 220)) };
}
const posts = (fs.existsSync('posts') ? fs.readdirSync('posts').filter((f) => f.endsWith('.md')) : [])
  .map(readPost)
  .filter((p) => p.draft !== 'true' && p.date <= today)
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
// The author (site.json "author"): every post carries their byline, and /about/ is their page.
// Photo: put a square JPEG in assets/ and set "photo": "assets/author.jpg".
const author = site.author ?? { name: 'iWill', role: '', bio: [], links: [] };
const authorUrl = `https://${site.domain}/about/`;
const authorLd = {
  '@type': 'Person', name: author.name, url: authorUrl, jobTitle: author.role || undefined,
  worksFor: { '@type': 'Organization', name: 'CayKen', url: 'https://cayken.io/' }, sameAs: author.links?.length ? author.links.map((l) => l.url) : undefined,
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
// base: the way from this page to the site root; to: from this page to /blog/.
const coverImg = (p, base, eager) =>
  `<img src="${base}${p.cover ?? 'assets/share.jpg'}" alt="" width="1200" height="630"${eager ? '' : ' loading="lazy"'}>`;
const postCard = (p, base, to) =>
  `<li><a class="card" href="${to}${p.slug}/">${coverImg(p, base)}<div>${p.topic ? `<em>${esc(p.topic)}</em>` : ''}<b>${esc(p.title)}</b><span>${esc(p.description)}</span></div></a></li>`;

fs.mkdirSync('blog', { recursive: true });
for (const p of posts) {
  const url = `https://${site.domain}/blog/${p.slug}/`;
  const image = p.cover ?? 'assets/share.jpg';
  // A "## Frequently asked questions" section of "### Question" + answer paragraphs becomes FAQPage data.
  const faqPart = p.body.split(/^## Frequently asked questions\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
  const faq = [...faqPart.matchAll(/^### (.+)\n+([\s\S]*?)(?=^### |(?![\s\S]))/gm)].map(([, q, a]) => [plain(q), plain(a)]).filter(([, a]) => a);
  const jsonld = JSON.stringify([
    ...(faq.length
      ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }]
      : []),
    {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description,
      datePublished: p.date, dateModified: p.updated ?? p.date, mainEntityOfPage: url, image: `https://${site.domain}/${image}`,
      keywords: p.keyword || undefined,
      author: authorLd, publisher: { '@type': 'Organization', name: 'iWill', url: `https://${site.domain}/`, logo: { '@type': 'ImageObject', url: `https://${site.domain}/assets/logo.png` } },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Blog', item: `https://${site.domain}/blog/` },
        { '@type': 'ListItem', position: 2, name: p.title, item: url },
      ],
    },
  ]).replace(/</g, '\\u003c');
  const extra = `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="article:published_time" content="${p.date}"><script type="application/ld+json">${jsonld}</script>`;
  // Related posts: ones this post links to first, then the newest others.
  const linked = posts.filter((o) => o.slug !== p.slug && p.body.includes(`/blog/${o.slug}/`));
  const others = [...linked, ...posts.filter((o) => o.slug !== p.slug && !linked.includes(o))].slice(0, 2);
  const links = { apple: appStoreUrl(`blog-${p.slug}`), play: playUrl('blog', 'web', p.slug) };
  const { html, toc } = renderPost(p.body);
  const meta = `${longDate(p.date)}${p.updated && p.updated !== p.date ? ` · Updated ${longDate(p.updated)}` : ''} · ${p.minutes} min read`;
  fs.mkdirSync(`blog/${p.slug}`, { recursive: true });
  fs.writeFileSync(
    `blog/${p.slug}/index.html`,
    head({ title: `${p.title} · iWill`, description: p.description, base: '../../', extra, image, type: 'article', blog: true }) +
      `${topBar('../../')}<main class="doc post"><p class="crumbs"><a href="../">Blog</a>${p.topic ? ` · ${esc(p.topic)}` : ''}</p><h1>${esc(p.title)}</h1><p class="post-meta">${meta}</p>${byline('../../')}${
        p.cover ? `<div class="cover">${coverImg(p, '../../', true)}</div>` : ''
      }${withToc(html, toc)}
<div class="post-cta"><h2>The alarm that won’t stop until you do it</h2><p>iWill keeps ringing until you take a photo that proves you did it. Free to use.</p>${badges('../../', links)}</div>
${others.length ? `<div class="more"><h2>Read next</h2><ul class="grid-posts">${others.map((o) => postCard(o, '../../', '../')).join('')}</ul></div>` : ''}</main>${footer('../../')}`,
  );
}
fs.writeFileSync(
  'blog/index.html',
  head({ title: 'The iWill blog: waking up, habits and doing what you said', description: 'Practical ideas for getting out of bed, building habits that stick and keeping promises to yourself, from the makers of iWill.', base: '../', extra: `<link rel="canonical" href="https://${site.domain}/blog/"><meta property="og:url" content="https://${site.domain}/blog/">`, blog: true }) +
    `${topBar('../')}<main class="blog"><span class="eyebrow">The iWill blog</span><h1>Do the thing you said you would</h1><p class="lede">Waking up, building habits and keeping promises to yourself.</p>${
      posts.length
        ? `<a class="feat" href="${posts[0].slug}/">${coverImg(posts[0], '../', true)}<div><em>${esc(posts[0].topic || 'Latest')}</em><b>${esc(posts[0].title)}</b><span>${esc(posts[0].description)}</span></div></a>${
            posts.length > 1 ? `<ul class="grid-posts">${posts.slice(1).map((p) => postCard(p, '../', '')).join('')}</ul>` : ''
          }`
        : '<p class="lede">The first posts are on their way.</p>'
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
    extra: `<link rel="canonical" href="${authorUrl}"><meta property="og:url" content="${authorUrl}"><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: authorLd }).replace(/</g, '\\u003c')}</script>`,
  }) +
    `${topBar('../')}<main class="doc"><div class="author-head">${avatar('../', 72)}<div><h1>Hi, I'm ${esc(author.name)}</h1>${
      author.role ? `<p class="post-meta">${esc(author.role.startsWith('iWill') ? author.role : author.role[0].toUpperCase() + author.role.slice(1))}</p>` : ''
    }</div></div>${(author.bio ?? []).map((b) => `<p>${esc(b)}</p>`).join('')}${
      author.links?.length ? `<p>${author.links.map((l) => `<a href="${esc(l.url)}" rel="me noopener" target="_blank">${esc(l.label)}</a>`).join(' · ')}</p>` : ''
    }${posts.length ? `<div class="more"><h2>My latest posts</h2><ul class="posts">${posts.slice(0, 6).map((o) => postItem(o, '../blog/')).join('')}</ul></div>` : ''}</main>${footer('../')}`,
);

// The press kit (getiwill.app/press/), from press.md. {{images}} becomes this grid: each picture
// shows a small JPEG from assets/press/thumbs/ and links to the full file in assets/press/.
// After changing those files, remake assets/press/iwill-press-kit.zip (see README).
const PRESS_IMAGES = [
  ['challenge-calendar.png', 'New Year Proof Challenge: January so far'],
  ['challenge-today-card.png', 'The challenge card on Today'],
  ['01-alarm-rings.png', 'The alarm rings and asks for proof'],
  ['02-take-the-photo.png', 'Taking the proof photo'],
  ['03-ai-check-done.png', 'The AI check confirms it'],
  ['04-today.png', 'Today: the day’s habits'],
  ['05-progress.png', 'Progress: streaks and the last 12 months'],
  ['06-month-calendar.png', 'A habit’s month calendar'],
  ['07-proof-journal.png', 'The proof journal'],
  ['08-accountability-buddy.png', 'What an accountability buddy sees'],
  ['09-new-habit.png', 'Setting up a new habit'],
  ['icon-1024.png', 'App icon, 1024 × 1024 (also 512 and 256)'],
  ['logo-mark.png', 'Logo mark, transparent PNG'],
];
if (fs.existsSync('press.md')) {
  const url = `https://${site.domain}/press/`;
  const thumb = (f) => `../assets/press/thumbs/${f.replace(/\.png$/, '.jpg')}`;
  const grid =
    `<ul class="press-grid">${PRESS_IMAGES.map(
      ([f, caption]) =>
        `<li><a href="../assets/press/${f}" target="_blank" rel="noopener"><img src="${thumb(f)}" alt="${esc(caption)}"></a><span>${esc(caption)}</span></li>`,
    ).join('')}</ul>` +
    `<p><a class="press-zip" href="../assets/press/iwill-press-kit.zip" download>Download every image (zip)</a> <span class="post-meta">· <a href="../assets/press/icon-512.png">icon 512</a> · <a href="../assets/press/icon-256.png">icon 256</a></span></p>`;
  // The release shows the challenge's two screenshots right under its list.
  const challengeGrid = `<ul class="press-grid press-pair">${PRESS_IMAGES.filter(([f]) => f.startsWith('challenge-'))
    .map(([f, caption]) => `<li><a href="../assets/press/${f}" target="_blank" rel="noopener"><img src="${thumb(f)}" alt="${esc(caption)}"></a><span>${esc(caption)}</span></li>`)
    .join('')}</ul>`;
  const body = marked.parse(fs.readFileSync('press.md', 'utf8').replace(/<!--[\s\S]*?-->/, '')).replace(/<p>\{\{images\}\}<\/p>/, grid).replace(/<p>\{\{challenge-images\}\}<\/p>/, challengeGrid)
    // Ids on the section headings, for the "Jump to" links at the top.
    .replace(/<h2>([^<]+)<\/h2>/g, (_, t) => `<h2 id="${t.toLowerCase().replace(/&#39;|'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}">${t}</h2>`);
  fs.mkdirSync('press', { recursive: true });
  fs.writeFileSync(
    'press/index.html',
    head({
      title: 'iWill press kit: facts, screenshots and the New Year Proof Challenge',
      description: 'Facts, quotable text, raw screenshots and the press contact for iWill, the habit app that keeps ringing until you send a photo. News: the New Year Proof Challenge, January 2027.',
      base: '../',
      path: 'press/',
      extra: `<style>.press-grid{list-style:none;padding:0!important;margin:18px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px}.press-grid li{margin:0!important}.press-grid img{width:100%;border-radius:14px;border:1px solid var(--line);background:var(--bg)}.press-grid span{display:block;font-size:13px;color:var(--soft);line-height:1.35;margin-top:6px}.press-zip{display:inline-block;font-weight:800;text-decoration:none;background:var(--ink);color:var(--bg);border-radius:999px;padding:10px 18px;margin-right:6px}.doc td:first-child{white-space:nowrap}.press-pair{grid-template-columns:repeat(2,minmax(0,220px))}@media (max-width:600px){.press-grid,.press-pair{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}</style>`,
    }) + `${topBar('../')}<main class="doc">${body}</main>${footer('../')}`,
  );
}

// Remove pages of posts that were taken out (or moved back to a later date).
const madePosts = fs.existsSync('.posts') ? JSON.parse(fs.readFileSync('.posts', 'utf8')) : [];
for (const old of madePosts) if (!posts.some((p) => p.slug === old) && fs.existsSync(`blog/${old}`)) fs.rmSync(`blog/${old}`, { recursive: true });
fs.writeFileSync('.posts', JSON.stringify(posts.map((p) => p.slug)));

// For search engines: every public page, and where the sitemap is.
const pages = ['', 'blog/', ...posts.map((p) => `blog/${p.slug}/`), 'about/', ...(fs.existsSync('press.md') ? ['press/'] : []), 'privacy/', 'terms/'];
fs.writeFileSync(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((pg) => {
      const post = posts.find((p) => pg === `blog/${p.slug}/`);
      return `  <url><loc>https://${site.domain}/${pg}</loc>${post ? `<lastmod>${post.updated ?? post.date}</lastmod>` : ''}</url>`;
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
