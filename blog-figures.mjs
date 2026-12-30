// Blog post rendering: figures written as fenced blocks in the Markdown, a table of contents,
// heading anchors, callouts and captioned images. build.mjs calls renderPost(); nothing here runs
// on its own.
//
// A figure is a fenced code block whose language is fig-<kind>:
//
//   ```fig-bars
//   title: Still keeping their resolution
//   unit: %
//   1 week | 77
//   1 month | 55
//   caption: A sentence under the figure (Markdown allowed).
//   source: [Who measured it](https://…)
//   ```
//
// Lines "key: value" with a known key (title, caption, source, unit, max, highlight, axis, marker,
// month, mark, x, y, score, loop) set options; every other line is a data row, fields split by " | ".
// Kinds: bars, range, timeline, flow, columns, matrix, stats, steps, phones, note, checklist, month.
// They are plain HTML and CSS (no images), so they follow the site font, dark mode and phone widths.
import { Marked } from 'marked';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const slugify = (s) =>
  String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;|&#\d+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const KEYS = new Set(['title', 'caption', 'source', 'unit', 'max', 'highlight', 'axis', 'marker', 'month', 'mark', 'x', 'y', 'score', 'loop']);

function parseFigure(text) {
  const opts = { marker: [], mark: [] };
  const rows = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([a-z]+):\s*(.*)$/);
    if (m && KEYS.has(m[1])) {
      if (Array.isArray(opts[m[1]])) opts[m[1]].push(m[2].split(' | ').map((s) => s.trim()));
      else opts[m[1]] = m[2];
    } else rows.push(line.split(' | ').map((s) => s.trim()));
  }
  return { opts, rows };
}

// Small line icons (24px grid, currentColor). Names are used in timeline, flow and columns rows.
const ICONS = {
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  bottle: '<path d="M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3z"/><path d="M8 12h8"/>',
  meal: '<path d="M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 2-3 5-3 8h3v10"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 10v3l2 2M4 4l3-2M20 4l-3-2"/>',
  bed: '<path d="M3 18V7M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  tap: '<path d="M9 11V5a2 2 0 0 1 4 0v6l4 1a2 2 0 0 1 1.5 2.3L17 21H9l-4-5 1-1.5a2 2 0 0 1 3 0z"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  door: '<path d="M6 21V3h12v18M3 21h18"/><circle cx="14.5" cy="12" r="1"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
};
// Inline Markdown where ___ (3+ underscores) is a blank to fill in, not emphasis.
const withBlanks = (md, text) =>
  md.parseInline(String(text).replace(/_{3,}/g, '\u0001')).replace(/\u0001/g, '<span class="blank"></span>');
const icon = (name) =>
  ICONS[name] ? `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>` : '';

function figureShell(kind, opts, inner, md) {
  const title = opts.title ? `<div class="fig-title">${md.parseInline(opts.title)}</div>` : '';
  const note = [opts.caption && md.parseInline(opts.caption), opts.source && `Source: ${md.parseInline(opts.source)}`].filter(Boolean).join(' ');
  return `<figure class="fig fig-${kind}">${title}${inner}${note ? `<figcaption>${note}</figcaption>` : ''}</figure>\n`;
}

const FIGS = {
  // Horizontal bars, one series: label | value | note. highlight: <label> darkens one bar.
  bars({ opts, rows }, md) {
    const max = Number(opts.max) || Math.max(...rows.map((r) => Number(r[1])));
    const unit = opts.unit ?? '';
    const hi = opts.highlight;
    return `<div class="bars">${rows
      .map(([label, v, note]) => {
        const w = Math.max(1.5, (Number(v) / max) * 100);
        return `<div class="bar-row${hi && hi !== label ? ' dim' : ''}" title="${esc(label)}: ${esc(v)}${esc(unit)}"><span class="bar-label">${md.parseInline(label)}${note ? `<small>${md.parseInline(note)}</small>` : ''}</span><span class="bar-track"><span class="bar" style="width:${w.toFixed(1)}%"></span><span class="bar-val">${esc(v)}${esc(unit)}</span></span></div>`;
      })
      .join('')}</div>`;
  },

  // Ranges on one axis: label | from | to | middle | middle label | [second point | its label].
  // axis: 0 | 365 | days, ticks: from the axis. marker: <value> | <label> draws a line through every row.
  range({ opts, rows }, md) {
    const [a0, a1, unit = ''] = (opts.axis ?? `0 | ${Math.max(...rows.map((r) => Number(r[2])))}`).split(' | ');
    const lo = Number(a0), hi = Number(a1);
    const pct = (v) => (((Number(v) - lo) / (hi - lo)) * 100).toFixed(2);
    const markers = opts.marker.map(([v, label]) => ({ v, label }));
    const markerLines = markers.map((m) => `<span class="rng-marker" style="left:${pct(m.v)}%"></span>`).join('');
    const ticks = 4;
    const tickHtml = Array.from({ length: ticks + 1 }, (_, i) => {
      const v = Math.round(lo + ((hi - lo) * i) / ticks);
      return `<span style="left:${pct(v)}%">${v}</span>`;
    }).join('');
    const pin = (v, label, cls) => {
      const [m0, m1] = String(v).split('-').map(Number);
      const mid = m1 ? (m0 + m1) / 2 : m0;
      const band = m1 ? `<span class="rng-band ${cls}" style="left:${pct(m0)}%;width:${(pct(m1) - pct(m0)).toFixed(2)}%"></span>` : '';
      return `${band}<span class="rng-dot ${cls}" style="left:${pct(mid)}%"></span><span class="rng-pin ${cls}" style="left:${pct(mid)}%">${esc(label)}</span>`;
    };
    return `<div class="rng">${markers.length ? `<div class="rng-keys">${markers.map((m) => `<span class="rng-key" style="left:${pct(m.v)}%">${md.parseInline(m.label)}</span>`).join('')}</div>` : ''}${rows
      .map(([label, from, to, mid, midLabel, mid2, mid2Label]) => `<div class="rng-row"><div class="rng-label">${md.parseInline(label)}</div><div class="rng-track" title="${esc(label)}: ${esc(from)} to ${esc(to)} ${esc(unit)}">${markerLines}<span class="rng-span" style="left:${pct(from)}%;width:${(pct(to) - pct(from)).toFixed(2)}%"></span><span class="rng-end" style="left:${pct(from)}%">${esc(from)}</span><span class="rng-end end" style="left:${pct(to)}%">${esc(to)}</span>${mid ? pin(mid, midLabel ?? mid, 'mid') : ''}${mid2 ? pin(mid2, mid2Label ?? mid2, 'alt') : ''}</div></div>`)
      .join('')}<div class="rng-axis">${tickHtml}</div>${unit ? `<div class="rng-unit">${esc(unit)}</div>` : ''}</div>`;
  },

  // A day as a vertical timeline: time | icon | text | [strong]. "strong" marks the key moments.
  timeline({ rows }, md) {
    return `<ol class="tl">${rows
      .map(([time, ic, text, strong]) => `<li class="${strong ? 'strong' : ''}"><time>${esc(time)}</time><span class="tl-dot">${icon(ic)}</span><span class="tl-text">${md.parseInline(text)}</span></li>`)
      .join('')}</ol>`;
  },

  // Steps joined by arrows: icon | heading | text. loop: <text> adds the arrow back to the start.
  flow({ opts, rows }, md) {
    return `<div class="flow${opts.loop ? ' loop' : ''}">${rows
      .map(([ic, head, text], i) => `${i ? '<span class="flow-arrow" aria-hidden="true">→</span>' : ''}<div class="flow-step">${icon(ic)}<b>${md.parseInline(head)}</b>${text ? `<span>${md.parseInline(text)}</span>` : ''}</div>`)
      .join('')}</div>${opts.loop ? `<div class="flow-back"><span aria-hidden="true">↺</span> ${md.parseInline(opts.loop)}</div>` : ''}`;
  },

  // Side-by-side columns: icon | heading | item; item; item | verdict. The last column is the accent.
  columns({ rows }, md) {
    return `<div class="cols" style="--n:${rows.length}">${rows
      .map(([ic, head, items, verdict]) => `<div class="col">${icon(ic)}<b>${md.parseInline(head)}</b><ul>${items.split('; ').map((it) => `<li>${md.parseInline(it)}</li>`).join('')}</ul>${verdict ? `<p>${md.parseInline(verdict)}</p>` : ''}</div>`)
      .join('')}</div>`;
  },

  // 2×2: x: <question> and y: <question>; rows: no-no | yes-no | no-yes | yes-yes (x first) | item; item.
  matrix({ opts, rows }, md) {
    const cell = (key) => {
      const r = rows.find((row) => row[0] === key);
      const items = r && r[1] ? r[1].split('; ') : [];
      const best = key === 'yes-yes';
      const [xa, ya] = key.split('-').map((v) => (v === 'yes' ? 'Yes' : 'No'));
      const tag = `<span class="mx-tag">${md.parseInline(opts.x ?? '')} <b>${xa}</b><br>${md.parseInline(opts.y ?? '')} <b>${ya}</b></span>`;
      return `<div class="mx-cell${best ? ' best' : ''}${items.length ? '' : ' empty'}">${items.length ? tag : ''}${items.length ? `<ul>${items.map((it) => `<li>${md.parseInline(it)}</li>`).join('')}</ul>` : '<span>Nothing here</span>'}${r?.[2] ? `<p>${md.parseInline(r[2])}</p>` : ''}</div>`;
    };
    return `<div class="mx"><div class="mx-y"><span>${md.parseInline(opts.y ?? '')}</span></div><div class="mx-grid"><span class="mx-tick y1">Yes</span><span class="mx-tick y0">No</span>${cell('no-yes')}${cell('yes-yes')}${cell('no-no')}${cell('yes-no')}</div><div class="mx-xt"><span>No</span><span>Yes</span></div><div class="mx-x">${md.parseInline(opts.x ?? '')}</div></div>`;
  },

  // Headline numbers: number | what it means.
  stats({ rows }, md) {
    return `<div class="stats">${rows.map(([n, text]) => `<div class="stat"><b>${esc(n)}</b><span>${md.parseInline(text)}</span></div>`).join('')}</div>`;
  },

  // Rising steps, no values: heading | text. For "more of X helps more" findings without numbers.
  steps({ rows }, md) {
    return `<div class="stairs${rows.length > 4 ? ' many' : ''}" style="--n:${rows.length}">${rows
      .map(([head, text], i) => `<div class="stair" style="--i:${i + 1}"><b>${md.parseInline(head)}</b>${text ? `<span>${md.parseInline(text)}</span>` : ''}</div>`)
      .join('')}</div>`;
  },

  // App screens in phone frames: /assets/file.jpg | caption.
  phones({ rows }, md) {
    return `<div class="phones">${rows
      .map(([src, cap, alt]) => `<div class="mini-phone"><div class="frame"><img src="${esc(src)}" alt="${esc(alt ?? cap)}" loading="lazy" width="540" height="1169"></div>${cap ? `<span>${md.parseInline(cap)}</span>` : ''}</div>`)
      .join('')}</div>`;
  },

  // A sticky note to copy. ____ becomes a blank to fill in.
  note({ rows }, md) {
    return `<div class="sticky">${rows.map((r) => `<p>${withBlanks(md, r.join(' | '))}</p>`).join('')}</div>`;
  },

  // A test to score: question | hint. score: the line under it.
  checklist({ opts, rows }, md) {
    return `<ol class="check">${rows.map(([q, hint]) => `<li><span class="box" aria-hidden="true"></span><span><b>${md.parseInline(q)}</b>${hint ? `<small>${md.parseInline(hint)}</small>` : ''}</span></li>`).join('')}</ol>${opts.score ? `<div class="check-score">${withBlanks(md, opts.score)}</div>` : ''}`;
  },

  // A month: month: 2027-01; mark: day | label (marked days and their key).
  month({ opts }, md) {
    const [y, m] = opts.month.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const marks = new Map(opts.mark.map(([d, label]) => [Number(d), label]));
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<span></span>');
    for (let d = 1; d <= days; d++) cells.push(`<span class="${marks.has(d) ? 'on' : ''}"${marks.has(d) ? ` title="${esc(marks.get(d))}"` : ''}>${d}</span>`);
    const name = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return `<div class="cal"><div class="cal-head">${esc(name)}</div><div class="cal-grid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<i>${d}</i>`).join('')}${cells.join('')}</div><ul class="cal-key">${[...marks].map(([d, label]) => `<li><span>${d}</span>${md.parseInline(label)}</li>`).join('')}</ul></div>`;
  },
};

/** Markdown → { html, toc } for a blog post. */
export function renderPost(markdown) {
  const toc = [];
  const used = new Set();
  const md = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        if (depth > 3) return `<h${depth}>${inner}</h${depth}>\n`;
        let id = slugify(inner) || 'section';
        while (used.has(id)) id += '-2';
        used.add(id);
        // inner is HTML already, so the TOC text is too (tags dropped, entities kept).
        if (depth === 2) toc.push({ id, text: inner.replace(/<[^>]+>/g, '') });
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${depth}>\n`;
      },
      code({ text, lang }) {
        const kind = /^fig-([a-z]+)$/.exec(lang ?? '')?.[1];
        if (!kind) return false;
        if (!FIGS[kind]) throw new Error(`unknown figure kind fig-${kind}`);
        const fig = parseFigure(text);
        return figureShell(kind, fig.opts, FIGS[kind](fig, md), md);
      },
      image({ href, title, text }) {
        const img = `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy">`;
        return title ? `<figure class="fig fig-image">${img}<figcaption>${esc(title)}</figcaption></figure>` : img;
      },
      blockquote({ tokens }) {
        const body = this.parser.parse(tokens);
        return `<blockquote${/^<p><strong>/.test(body.trim()) ? ' class="callout"' : ''}>${body}</blockquote>\n`;
      },
    },
  });
  let html = md.parse(markdown);
  // Tables sit in a scrolling frame so wide ones don't break phones.
  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');
  // A paragraph that holds only a figure (an image with a caption) shouldn't wrap it in <p>.
  html = html.replace(/<p>(<figure[\s\S]*?<\/figure>)<\/p>/g, '$1');
  return { html, toc };
}

/** "In this post": the H2s as a list of links, placed before the first H2. */
export function withToc(html, toc, min = 4) {
  if (toc.length < min) return html;
  const numbered = toc.some((t) => /^\d+\.\s/.test(t.text));
  const nav = `<nav class="toc" aria-label="In this post"><b>In this post</b><ol${numbered ? ' class="plain"' : ''}>${toc.map((t) => `<li><a href="#${t.id}">${t.text}</a></li>`).join('')}</ol></nav>\n`;
  const i = html.indexOf('<h2 ');
  return i < 0 ? html : html.slice(0, i) + nav + html.slice(i);
}

export const FIGURE_CSS = `
.doc.post{font-size:18px;line-height:1.7}.doc.post p,.doc.post li{color:var(--ink)}
.doc.post h2{font-size:26px;line-height:1.2;letter-spacing:-.01em;margin:44px 0 12px;scroll-margin-top:16px}
.doc.post h3{font-size:20px;margin:28px 0 6px;scroll-margin-top:16px}
.doc.post h2,.doc.post h3{position:relative}
.anchor{position:absolute;left:-22px;opacity:0;text-decoration:none;color:var(--muted);font-weight:700}
h2:hover .anchor,h3:hover .anchor{opacity:1}
.doc.post a{color:var(--accent-ink);text-decoration-thickness:1.5px;text-underline-offset:3px}
@media (prefers-color-scheme:dark){.doc.post a{color:#8fe3cf}}
.crumbs{font-size:14px;font-weight:700;color:var(--muted);margin:0 0 6px}.crumbs a{color:var(--accent-ink);text-decoration:none}
.cover{margin:6px 0 26px;border-radius:18px;overflow:hidden;border:1px solid var(--line);aspect-ratio:1200/630;background:var(--bg)}
.cover img{width:100%;height:100%;object-fit:cover}
.toc{margin:26px 0 8px;padding:16px 20px;border-radius:16px;background:var(--bg);border:1px solid var(--line)}
.toc b{display:block;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
.toc ol{margin:0;padding-left:20px;columns:2;column-gap:28px;font-size:15px;line-height:1.45}.toc li{margin:5px 0;break-inside:avoid}
.toc ol.plain{list-style:none;padding-left:0}.toc a{color:var(--ink)!important;text-decoration:none;font-weight:700}.toc a:hover{text-decoration:underline}
.doc blockquote.callout{border:0;margin:24px 0;padding:16px 20px;border-radius:16px;background:color-mix(in srgb,var(--accent) 30%,var(--card));color:var(--ink)}
.callout p{margin:6px 0}.callout ul{margin:6px 0}
.table-wrap{overflow-x:auto;margin:20px 0;border:1px solid var(--line);border-radius:16px}
.doc .table-wrap table{display:table;margin:0;font-size:15px;line-height:1.45}
.table-wrap th{background:color-mix(in srgb,var(--accent) 30%,var(--card))}
@media (max-width:640px){.doc .table-wrap table{min-width:560px}}
.table-wrap td,.table-wrap th{padding:11px 14px}.table-wrap tr:last-child td{border-bottom:0}
.table-wrap td:first-child{font-weight:700}
.fig{margin:28px 0;padding:20px;border-radius:20px;border:1px solid var(--line);background:var(--bg)}
.fig-title{font-weight:800;font-size:17px;line-height:1.3;margin:0 0 14px}
.fig figcaption{font-size:14px;line-height:1.5;color:var(--muted);margin-top:14px}
.fig figcaption a{color:inherit!important}
.fig-image{padding:0;overflow:hidden}.fig-image figcaption{padding:0 16px 14px}
.ico{width:22px;height:22px;flex:none}
/* bars */
.bars{display:grid;gap:10px}
.bar-row{display:grid;grid-template-columns:minmax(110px,34%) 1fr;gap:12px;align-items:center;font-size:15px}
.bar-label{font-weight:700;line-height:1.25}.bar-label small{display:block;font-weight:500;color:var(--muted);font-size:13px}
.bar-track{display:flex;align-items:center;gap:8px}
.bar{height:22px;border-radius:0 4px 4px 0;background:#2a9d86}
.dim .bar{background:color-mix(in srgb,#2a9d86 38%,var(--bg))}
.bar-val{font-weight:800;font-variant-numeric:tabular-nums}.dim .bar-val{color:var(--soft)}
/* range */
.rng{position:relative;padding:0 6px}
.rng-keys{position:relative;height:22px;margin-left:var(--lw,0)}
.rng-key{position:absolute;transform:translateX(-4px);font-size:12px;font-weight:800;color:#b45309;white-space:nowrap}
.rng-row{margin:6px 0 2px}.rng-label{font-weight:700;font-size:15px;margin-bottom:4px}
.rng-track{position:relative;height:52px}
.rng-span{position:absolute;top:24px;height:6px;border-radius:4px;background:color-mix(in srgb,#2a9d86 35%,var(--bg))}
.rng-band{position:absolute;top:21px;height:12px;border-radius:4px}
.rng-band.mid{background:#2a9d86}.rng-band.alt{background:#7c6bd6}
.rng-dot{position:absolute;top:19px;width:12px;height:12px;margin-left:-6px;border-radius:50%;border:2px solid var(--bg)}
.rng-dot.mid{background:#1f7a68}.rng-dot.alt{background:#5b4bc4}
.rng-pin{position:absolute;top:0;transform:translateX(-50%);font-size:12.5px;font-weight:800;white-space:nowrap}
.rng-pin.alt{top:36px;color:#5b4bc4}@media (prefers-color-scheme:dark){.rng-pin.alt{color:#b3a8f5}}
.rng-end{position:absolute;top:36px;transform:translateX(-50%);font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.rng-marker{position:absolute;top:14px;height:22px;width:2px;margin-left:-1px;background:#d97706;opacity:.8}
.rng-axis{position:relative;height:18px;border-top:1px solid var(--line);margin-top:6px}
.rng-axis span{position:absolute;top:2px;transform:translateX(-50%);font-size:12px;color:var(--muted)}
.rng-unit{text-align:right;font-size:12px;color:var(--muted);margin-top:2px}
/* timeline */
.doc .tl{list-style:none;margin:0;padding:0;position:relative}
.tl:before{content:"";position:absolute;left:79px;top:14px;bottom:14px;width:2px;background:var(--line)}
.tl li{display:grid;grid-template-columns:62px 36px 1fr;gap:0 10px;align-items:center;margin:0 0 10px!important;font-size:15.5px;line-height:1.4}
.tl time{font-weight:800;font-size:14px;color:var(--muted);text-align:right;font-variant-numeric:tabular-nums}
.tl-dot{position:relative;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--card);border:2px solid var(--line);color:var(--soft)}
.tl .strong .tl-dot{background:#2a9d86;border-color:#2a9d86;color:#fff}.tl .strong time{color:var(--ink)}.tl .strong .tl-text{font-weight:800}
.tl-dot .ico{width:18px;height:18px}
/* flow */
.flow{display:flex;align-items:stretch;gap:8px}
.flow-step{flex:1;display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:14px;background:var(--card);border:1px solid var(--line);font-size:14.5px;line-height:1.4}
.flow-step b{font-size:15.5px;line-height:1.25}.flow-step span{color:var(--soft)}.flow-step .ico{color:#2a9d86}
.flow-arrow{align-self:center;font-weight:800;color:var(--muted)}
.flow-back{margin-top:10px;text-align:center;font-size:14.5px;font-weight:700;color:#b45309;padding:8px;border:2px solid color-mix(in srgb,#d97706 35%,transparent);border-top:0;border-radius:0 0 14px 14px}
.flow-back span{font-size:18px}
@media (prefers-color-scheme:dark){.flow-back,.rng-key{color:#f5b35c}}
@media (max-width:640px){.flow{flex-direction:column}.flow-arrow{transform:rotate(90deg)}.flow-back{border-radius:14px;border-top:2px solid color-mix(in srgb,#d97706 35%,transparent)}}
/* columns */
.cols{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:10px}
.col{padding:14px;border-radius:14px;background:var(--card);border:1px solid var(--line);font-size:14.5px;line-height:1.4}
.col b{display:block;font-size:15.5px;margin:6px 0 4px}.doc .col ul{margin:0;padding-left:18px}.col li{margin:3px 0}
.col p{margin:10px 0 0;font-weight:800;font-size:14px}.col .ico{color:var(--muted)}
.col:last-child{border:2px solid #2a9d86}.col:last-child .ico{color:#2a9d86}
@media (max-width:640px){.cols{grid-template-columns:1fr}}
/* matrix */
.mx{display:grid;grid-template-columns:26px 1fr;grid-template-rows:auto auto auto;gap:4px 8px}
.mx-y{grid-row:1;display:flex;align-items:center;justify-content:center}.mx-y span{writing-mode:vertical-rl;transform:rotate(180deg);font-size:13px;font-weight:800;color:var(--soft);white-space:nowrap}
.mx-grid{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-left:30px}
.mx-tick{position:absolute;left:0;font-size:12px;font-weight:700;color:var(--muted)}.mx-tick.y1{top:25%;transform:translateY(-50%)}.mx-tick.y0{top:75%;transform:translateY(-50%)}
.mx-cell{min-height:96px;padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--line);font-size:14.5px;line-height:1.4}
.doc .mx-cell ul{margin:0;padding-left:18px}.mx-cell li{margin:3px 0;font-weight:700}.mx-cell p{margin:8px 0 0;color:var(--soft);font-size:13.5px}
.mx-cell.best{border:2px solid #2a9d86;background:color-mix(in srgb,var(--accent) 22%,var(--card))}
.mx-cell.empty{display:grid;place-items:center;color:var(--muted);background:transparent;border-style:dashed}
.mx-xt{grid-column:2;display:grid;grid-template-columns:1fr 1fr;padding-left:30px;text-align:center;font-size:12px;font-weight:700;color:var(--muted)}
.mx-x{grid-column:2;text-align:center;font-size:13px;font-weight:800;color:var(--soft);padding-left:30px}
.mx-tag{display:none;font-size:12.5px;line-height:1.4;color:var(--muted);margin-bottom:8px}.mx-tag b{color:var(--ink)}
@media (max-width:640px){.mx{display:block}.mx-y,.mx-xt,.mx-x,.mx-tick,.mx-cell.empty{display:none}.mx-grid{grid-template-columns:1fr;padding:0}.mx-cell{min-height:0}.mx-cell.best{order:-1}.mx-tag{display:block}}
/* stats */
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
.stat{padding:16px;border-radius:14px;background:var(--card);border:1px solid var(--line)}
.stat b{display:block;font-size:38px;line-height:1;letter-spacing:-.02em;margin-bottom:8px;color:#1f7a68}
@media (prefers-color-scheme:dark){.stat b{color:#8fe3cf}}
.stat span{font-size:14.5px;line-height:1.4;color:var(--soft);display:block}
/* steps */
.stairs{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:8px;align-items:end}
.stair{display:flex;flex-direction:column;justify-content:flex-end;gap:4px;padding:14px;border-radius:14px 14px 4px 4px;min-height:calc(70px + var(--i) * 34px);background:color-mix(in srgb,#2a9d86 calc(8% + var(--i) / var(--n) * 34%),var(--card));font-size:14px;line-height:1.35}
.stair b{font-size:16px}.stair span{color:var(--ink);opacity:.85}
@media (min-width:641px){.stairs.many{grid-template-columns:repeat(3,1fr);align-items:stretch}.many .stair{min-height:0;justify-content:flex-start;border-radius:14px}}
@media (max-width:640px){.stairs{grid-template-columns:1fr}.stair{min-height:0;border-radius:12px;margin-left:calc((var(--i) - 1) * 18px)}}
/* phones */
.phones{display:flex;flex-wrap:wrap;justify-content:center;gap:18px}
.mini-phone{width:min(200px,42%);text-align:center;font-size:14px;line-height:1.35;color:var(--soft);font-weight:700}
.mini-phone .frame{border-radius:28px;padding:6px;background:#17191B;box-shadow:0 18px 40px -18px rgba(23,25,27,.45);margin-bottom:10px}
.mini-phone img{border-radius:23px;width:100%;aspect-ratio:540/1169;object-fit:cover}
/* sticky note */
.fig-note{background:transparent;border:0;padding:0}
.sticky{max-width:440px;margin:0 auto;padding:22px 24px 18px;background:#fff59d;color:#2b2a1f;border-radius:4px 4px 20px 4px;box-shadow:0 16px 30px -18px rgba(60,50,0,.55);transform:rotate(-1.2deg);font-size:17px;line-height:1.5}
.sticky p{margin:0 0 12px;color:#2b2a1f!important}.sticky p:last-child{margin:0}
.blank{display:inline-block;width:110px;border-bottom:2px solid #6b6420;margin:0 3px;vertical-align:-3px}
.fig-note figcaption{text-align:center}.fig-note .fig-title{text-align:center}
/* checklist */
.doc .check{list-style:none;margin:0;padding:0;display:grid;gap:8px;counter-reset:q}
.check li{display:flex;gap:12px;align-items:flex-start;margin:0!important;padding:12px 14px;border-radius:14px;background:var(--card);border:1px solid var(--line);counter-increment:q}
.check .box{flex:none;width:22px;height:22px;margin-top:2px;border:2px solid #2a9d86;border-radius:6px}
.check b{display:block;line-height:1.3}.check b:before{content:counter(q) ". ";color:var(--muted)}
.check small{display:block;color:var(--soft);font-size:14px;line-height:1.4;margin-top:3px}
.check-score{margin-top:12px;font-weight:800;text-align:right}
/* month */
.cal{max-width:420px;margin:0 auto}
.cal-head{text-align:center;font-weight:800;margin-bottom:8px}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;font-size:14px;font-variant-numeric:tabular-nums}
.cal-grid i{font-style:normal;font-size:12px;font-weight:800;color:var(--muted)}
.cal-grid span{display:grid;place-items:center;aspect-ratio:1;border-radius:50%;background:color-mix(in srgb,var(--accent) 35%,var(--card))}
.cal-grid span:empty{background:transparent}
.cal-grid span.on{background:#d97706;color:#fff;font-weight:800}
.doc .cal-key{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:6px;font-size:14px}
.cal-key li{display:flex;gap:10px;align-items:center;margin:0!important}
.cal-key span{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#d97706;color:#fff;font-weight:800;font-size:12px}
@media (max-width:640px){.doc.post{font-size:17px}.toc ol{columns:1}.fig{padding:16px;margin:24px -6px}.anchor{display:none}}
/* blog index */
.blog{max-width:980px}
.feat{display:grid;grid-template-columns:1.25fr 1fr;gap:0;align-items:stretch;text-decoration:none;background:var(--card);border:1px solid var(--line);border-radius:24px;overflow:hidden;margin-bottom:18px}
.feat img{width:100%;height:100%;object-fit:cover;aspect-ratio:1200/630}
.feat div{padding:22px 24px;display:flex;flex-direction:column;justify-content:center;gap:8px}
.feat b{font-size:24px;line-height:1.2;font-weight:800}.feat span{color:var(--soft);font-size:15.5px}
.feat em,.card em{font-style:normal;font-size:12.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--accent-ink)}
.grid-posts{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:16px}
.card{display:flex;flex-direction:column;height:100%;text-decoration:none;background:var(--card);border:1px solid var(--line);border-radius:20px;overflow:hidden;transition:transform .15s}
.card:hover,.feat:hover{transform:translateY(-2px)}
.card img{width:100%;aspect-ratio:1200/630;object-fit:cover;border-bottom:1px solid var(--line)}
.card div{padding:14px 16px 16px;display:flex;flex-direction:column;gap:5px}
.card b{font-size:18px;line-height:1.25;font-weight:800}.card span{color:var(--soft);font-size:14.5px;line-height:1.45}
.doc .grid-posts li{margin:0}
@media (max-width:820px){.feat{grid-template-columns:1fr}.grid-posts{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.card,.feat{transition:none}.card:hover,.feat:hover{transform:none}}
`;
