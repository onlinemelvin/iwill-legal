// Makes each blog post's cover, assets/blog/<slug>.jpg (1200×630): the share picture on social
// sites, the picture at the top of the post and on the blog's cards. Runs on this Windows machine
// only (headless Microsoft Edge + ffmpeg), so the covers are committed; build.mjs just uses them.
//
//   node covers.mjs            # every post that has no cover yet
//   node covers.mjs --all      # redo them all
//   node covers.mjs <slug>     # redo one
//
// Front matter it reads: kicker (the big words; *word* gets the yellow highlight), topic (the pill)
// and screen (an app screen in assets/, e.g. alarm.jpg). Without a kicker, the title is used.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
if (!EDGE) throw new Error('Microsoft Edge not found');
const args = process.argv.slice(2);
const all = args.includes('--all');
const only = args.filter((a) => !a.startsWith('--'));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const front = (file) => {
  const m = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/);
  return Object.fromEntries(m[1].split('\n').filter(Boolean).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')]; }));
};
const root = path.resolve('.').replace(/\\/g, '/');
const tmp = fs.mkdtempSync(path.join(process.env.TEMP || '/tmp', 'covers-'));
fs.mkdirSync('assets/blog', { recursive: true });

function page({ kicker, topic, screen }) {
  const words = esc(kicker).replace(/\*(.+?)\*/g, '<span class="mark">$1</span>');
  const size = kicker.length > 34 ? 66 : kicker.length > 22 ? 76 : 88;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;800&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{font-family:Manrope,sans-serif;color:#17191B;background:linear-gradient(115deg,#d9f6ee 0%,#eef8f6 45%,#e6e0fb 100%);position:relative}
body:before{content:"";position:absolute;inset:0;background:radial-gradient(closest-side at 22% 30%,rgba(160,238,221,.75),transparent),radial-gradient(closest-side at 85% 80%,rgba(205,193,250,.7),transparent)}
.l{position:absolute;left:84px;top:70px;bottom:70px;width:640px;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:14px;font-weight:800;font-size:34px}.brand img{width:52px}
.pill{align-self:flex-start;margin-top:auto;font-weight:800;font-size:19px;letter-spacing:.08em;text-transform:uppercase;color:#0d5b4c;background:rgba(160,238,221,.9);padding:9px 18px;border-radius:999px}
h1{font-weight:800;font-size:${size}px;line-height:1.04;letter-spacing:-.03em;margin:22px 0 0}
.mark{background:linear-gradient(transparent 58%,#fff176 58%,#fff176 92%,transparent 92%);padding:0 4px;margin:0 -4px}
.site{margin-top:auto;font-weight:600;font-size:22px;color:#4b5157}
.phone{position:absolute;right:70px;top:58px;width:330px;border-radius:48px;padding:11px;background:#17191B;transform:rotate(6deg);box-shadow:0 40px 80px -30px rgba(23,25,27,.55)}
.phone img{display:block;width:100%;border-radius:38px;aspect-ratio:540/1169;object-fit:cover;object-position:top}
</style></head><body>
<div class="l"><div class="brand"><img src="file:///${root}/assets/logo.png" alt="">iWill</div>${topic ? `<div class="pill">${esc(topic)}</div>` : '<div style="margin-top:auto"></div>'}<h1>${words}</h1><div class="site">getiwill.app/blog</div></div>
<div class="phone"><img src="file:///${root}/assets/${esc(screen || 'alarm.jpg')}" alt=""></div>
</body></html>`;
}

let made = 0;
for (const f of fs.readdirSync('posts').filter((f) => f.endsWith('.md'))) {
  const slug = f.replace(/\.md$/, '');
  const out = `assets/blog/${slug}.jpg`;
  if (only.length ? !only.includes(slug) : !all && fs.existsSync(out)) continue;
  const fm = front(`posts/${f}`);
  const html = path.join(tmp, `${slug}.html`);
  const png = path.join(tmp, `${slug}.png`);
  fs.writeFileSync(html, page({ kicker: fm.kicker || fm.title, topic: fm.topic, screen: fm.screen }));
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=6000', `--screenshot=${png}`, `file:///${html.replace(/\\/g, '/')}`], { stdio: 'ignore' });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-q:v', '3', out]);
  console.log(`made ${out}`);
  made++;
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${made} cover(s)`);
