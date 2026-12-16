// The blog publisher (run by the daily workflow; the same script is in haven/web/publish-blog.mjs).
// The content bank is the source of truth: posts are written and approved in the dashboard
// (admin.cayken.io), and this turns them into posts/<slug>.md for the site build.
//
//   node publish.mjs fetch <domain>   write every published post, plus approved ones due today
//                                     (US Eastern), to posts/; remember the new ones
//   node publish.mjs mark <domain>    after the site is live: mark the new ones published and
//                                     ask search engines to crawl them (IndexNow: Bing and others)
//
// Env: MARKETING_API_URL (this app's marketing-api), MARKETING_API_KEY.
import fs from 'node:fs';

const [cmd, domain] = process.argv.slice(2);
const API = process.env.MARKETING_API_URL;
const KEY = process.env.MARKETING_API_KEY;
if (!['fetch', 'mark'].includes(cmd) || !domain) {
  console.error('usage: MARKETING_API_URL=… MARKETING_API_KEY=… node publish.mjs fetch|mark <domain>');
  process.exit(1);
}
if (!API || !KEY) {
  // Until the secrets are set, the site still builds; it just doesn't pull new posts.
  console.warn('MARKETING_API_URL / MARKETING_API_KEY not set: skipping the content bank.');
  process.exit(0);
}
const STATE = '.publishing.json';

async function api(op, args) {
  const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json', 'x-marketing-key': KEY }, body: JSON.stringify({ op, ...args }) });
  const body = await r.json();
  if (!r.ok) throw new Error(`${op}: ${r.status} ${JSON.stringify(body)}`);
  return body;
}
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const quote = (s) => JSON.stringify(String(s ?? '').replace(/\s+/g, ' ').trim());

if (cmd === 'fetch') {
  const posts = await api('blog.site', { day: today });
  fs.mkdirSync('posts', { recursive: true });
  const wanted = new Set();
  for (const p of posts) {
    const day = String(p.day).slice(0, 10);
    const front = [`title: ${quote(p.title)}`, `description: ${quote(p.meta?.description || '')}`, `date: ${day}`, `keyword: ${quote(p.meta?.keyword || '')}`];
    fs.writeFileSync(`posts/${p.slug}.md`, `---\n${front.join('\n')}\n---\n${p.body.trim()}\n`);
    wanted.add(`${p.slug}.md`);
  }
  // Posts taken back in the dashboard (no longer published or approved) leave the site. Only files
  // this command wrote at some point are removed: posts written by hand in posts/ stay.
  const BANK = '.bank-posts.json';
  const fromBank = new Set(fs.existsSync(BANK) ? JSON.parse(fs.readFileSync(BANK, 'utf8')) : []);
  for (const f of fs.readdirSync('posts')) if (f.endsWith('.md') && fromBank.has(f) && !wanted.has(f)) fs.rmSync(`posts/${f}`);
  fs.writeFileSync(BANK, JSON.stringify([...wanted].sort(), null, 1));
  const fresh = posts.filter((p) => p.status === 'approved').map((p) => ({ id: p.id, slug: p.slug }));
  fs.writeFileSync(STATE, JSON.stringify(fresh));
  console.log(`${posts.length} post(s) on the site, ${fresh.length} new today (${today})`);
} else {
  if (!fs.existsSync(STATE)) process.exit(0);
  const fresh = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  const urls = [];
  for (const p of fresh) {
    const url = `https://${domain}/blog/${p.slug}/`;
    if (!fs.existsSync(`blog/${p.slug}/index.html`)) {
      await api('post.failed', { id: p.id, error: 'the build did not make its page' });
      continue;
    }
    await api('post.published', { id: p.id, url });
    urls.push(url);
  }
  fs.rmSync(STATE);
  // IndexNow (Bing, Yandex, Seznam...): the key file sits at the site root.
  const keyFile = fs.readdirSync('.').find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
  if (urls.length && keyFile) {
    const key = keyFile.slice(0, 32);
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: domain, key, keyLocation: `https://${domain}/${keyFile}`, urlList: [...urls, `https://${domain}/blog/`] }),
    });
    console.log(`IndexNow: ${r.status}`);
  }
  console.log(`published: ${urls.join(', ') || 'nothing new'}`);
}
