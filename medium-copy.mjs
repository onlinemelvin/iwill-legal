// node medium-copy.mjs <slug>: writes m/<slug>/index.html in the site repo, a plain copy for Medium's import tool
// (noindex; no canonical tag, or Medium imports the blog page instead: set the canonical in Medium's story settings; tables become lists; figures dropped except the cover).
import fs from 'node:fs';
const slug = process.argv[2];
const raw = fs.readFileSync(`posts/${slug}.md`, 'utf8').replace(/\r\n/g, '\n');
const [, fm, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
const title = fm.match(/^title:\s*"(.*)"$/m)[1];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => `<a href="${u.startsWith('/') ? 'https://getiwill.app' + u : u}">${t}</a>`);
const lines = body.split('\n'); const out = []; let i = 0;
const flush = (tag, items) => out.push(`<${tag}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${tag}>`);
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim()) { i++; continue; }
  if (l.startsWith('```')) { i++; while (i < lines.length && !lines[i].startsWith('```')) i++; i++; continue; }
  if (l.startsWith('## ')) { out.push(`<h2>${inline(l.slice(3))}</h2>`); i++; continue; }
  if (l.startsWith('> ')) { out.push(`<blockquote><p>${inline(l.slice(2))}</p></blockquote>`); i++; continue; }
  if (l.startsWith('|')) {
    const rows = []; while (i < lines.length && lines[i].startsWith('|')) { rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim())); i++; }
    const head = rows[0]; const items = rows.slice(2).map((r) => `**${r[0]}** (${r[1]}). ${head[2]}: ${r[2].charAt(0).toLowerCase() + r[2].slice(1)}. ${head[3]}: ${r[3].charAt(0).toLowerCase() + r[3].slice(1)}.`);
    flush('ul', items); continue;
  }
  if (/^- /.test(l)) { const it = []; while (i < lines.length && /^- /.test(lines[i])) { it.push(lines[i].slice(2)); i++; } flush('ul', it); continue; }
  if (/^\d+\. /.test(l)) { const it = []; while (i < lines.length && /^\d+\. /.test(lines[i])) { it.push(lines[i].replace(/^\d+\. /, '')); i++; } flush('ol', it); continue; }
  out.push(`<p>${inline(l)}</p>`); i++;
}
const url = `https://getiwill.app/blog/${slug}/`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="robots" content="noindex"></head><body><article><h1>${esc(title)}</h1><img src="https://getiwill.app/assets/blog/${slug}.jpg" alt="${esc(title)}">${out.join('\n')}</article></body></html>\n`;
fs.mkdirSync(`m/${slug}`, { recursive: true }); fs.writeFileSync(`m/${slug}/index.html`, html); console.log('wrote', `m/${slug}/index.html`, html.length);
// After Medium has imported it: replace m/<slug>/index.html with a redirect to the blog post (the
// "Originally published at" line on Medium links here), and set the canonical in Medium's story settings.
