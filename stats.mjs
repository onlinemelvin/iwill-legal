// Refreshes stats.json, the numbers the home page may show (see proof() in build.mjs):
//   node stats.mjs          then: node build.mjs
// - App Store rating: Apple's public lookup.
// - habitsDone / photosChecked: PostHog (events task_done and photo_checked), when the query key
//   is on this machine (D:/iwill-keys/cayken-admin.env, POSTHOG_QUERY_KEY). Skipped without it.
// - googlePlay: by hand, from the app's Play page (Google has no public rating API).
// A number that can't be fetched keeps its last value. Nothing here goes into the page but the totals.
import fs from 'fs';

const site = JSON.parse(fs.readFileSync('site.json', 'utf8'));
const stats = fs.existsSync('stats.json') ? JSON.parse(fs.readFileSync('stats.json', 'utf8')) : {};
stats.minRatings ??= 5;
stats.minCount ??= 1000;
stats.googlePlay ??= { rating: null, count: 0 };

try {
  const app = (await (await fetch(`https://itunes.apple.com/lookup?id=${site.appStoreId}&country=us`)).json()).results?.[0];
  if (app) stats.appStore = { rating: app.averageUserRating ?? null, count: app.userRatingCount ?? 0 };
} catch (e) {
  console.log('App Store rating not refreshed:', e.message);
}

const KEYS = 'D:/iwill-keys/cayken-admin.env';
const key = fs.existsSync(KEYS) ? /^POSTHOG_QUERY_KEY=["']?([^"'\r\n]+)/m.exec(fs.readFileSync(KEYS, 'utf8'))?.[1] : null;
if (key) {
  try {
    const r = await fetch('https://us.posthog.com/api/projects/776901/query/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query: "select countIf(event = 'task_done'), countIf(event = 'photo_checked') from events where event in ('task_done', 'photo_checked')" } }),
    });
    const [done, photos] = (await r.json()).results[0];
    stats.habitsDone = done;
    stats.photosChecked = photos;
  } catch (e) {
    console.log('PostHog counts not refreshed:', e.message);
  }
} else console.log('No PostHog key here: counts kept as they were.');

stats.updated = new Date().toISOString().slice(0, 10);
fs.writeFileSync('stats.json', JSON.stringify(stats, null, 2) + '\n');
console.log(stats);
