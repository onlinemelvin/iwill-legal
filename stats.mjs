// Refreshes stats.json, the numbers the home page may show (see proof() in build.mjs):
//   node stats.mjs          then: node build.mjs
// - App Store rating: Apple's public lookup.
// - habitsDone / photosChecked / peopleFirst30Days (opened the app Nov 29 to Dec 28, 2026) /
//   countries: PostHog, when the query key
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

// Real people only: leaves out the owner's city, Apple's reviewers, Google's pre-launch robots
// (Android, US, no city) and the closed testers' Android 1.0.2.
const QUERY = `select countIf(event = 'task_done'), countIf(event = 'photo_checked'),
  uniqIf(person_id, event in ('Application Installed', 'Application Opened') and timestamp < '2026-12-29'),
  uniqIf(properties.$geoip_country_code, event = 'Application Opened')
from events where timestamp >= '2026-11-29'
  and ifNull(properties.$geoip_city_name, '') not in ('Odessa', 'Land O\\' Lakes', 'Cupertino')
  and not (properties.$os = 'Android' and ifNull(properties.$geoip_country_code, '') = 'US' and ifNull(properties.$geoip_city_name, '') = '')
  and not (properties.$os = 'Android' and properties.$app_version = '1.0.2')`;

const KEYS = 'D:/iwill-keys/cayken-admin.env';
const key = fs.existsSync(KEYS) ? /^POSTHOG_QUERY_KEY=["']?([^"'\r\n]+)/m.exec(fs.readFileSync(KEYS, 'utf8'))?.[1] : null;
if (key) {
  try {
    const r = await fetch('https://us.posthog.com/api/projects/776901/query/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query: QUERY } }),
    });
    const [done, photos, people, countries] = (await r.json()).results[0];
    stats.habitsDone = done;
    stats.photosChecked = photos;
    stats.peopleFirst30Days = people;
    stats.countries = countries;
  } catch (e) {
    console.log('PostHog counts not refreshed:', e.message);
  }
} else console.log('No PostHog key here: counts kept as they were.');

stats.updated = new Date().toISOString().slice(0, 10);
fs.writeFileSync('stats.json', JSON.stringify(stats, null, 2) + '\n');
console.log(stats);
