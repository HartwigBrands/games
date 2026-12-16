// HB Free Asset Finder re-scan. Run on demand only (GitHub > Actions > Asset scan > Run workflow,
// or `node admin/assets/scan.mjs` on any computer with Node 20+). Never scheduled.
// 1) Re-reads every license page in catalog.json and checks the expected license words are still there.
// 2) Lists NEW free CC0-tagged packs from itch.io feeds as candidates. Candidates are NEVER cleared:
//    a person reads the page (and any License.txt) and adds them to catalog.json by hand.
import { readFile, writeFile } from 'node:fs/promises';
const here = new URL('.', import.meta.url);
const cat = JSON.parse(await readFile(new URL('catalog.json', here), 'utf8'));
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; HB-asset-scan/1.0)', accept: 'text/html,application/json,application/xml;q=0.9,*/*;q=0.8' };
const FEEDS = (process.env.FEEDS || [
  'https://itch.io/game-assets/free/tag-cc0.xml',
  'https://itch.io/game-assets/newest/free/tag-cc0.xml',
].join(' ')).split(/\s+/).filter(Boolean);

async function get(url) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000);
  try { const r = await fetch(url, { headers: UA, signal: ac.signal, redirect: 'follow' }); return { code: r.status, text: await r.text() }; }
  catch (e) { return { code: 0, text: String(e.message || e) }; } finally { clearTimeout(t); }
}
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');

const rows = [];
for (const it of cat.items) {
  if (!it.licenseUrl || !it.expect) { rows.push([it, 'manual', 'no license page to auto-check']); continue; }
  const { code, text } = await get(it.licenseUrl);
  let res, note = '';
  if (code === 0) { res = 'unreachable'; note = text.slice(0, 80); }
  else if (code === 403 || code === 429 || (/Just a moment|security verification|cf-challenge/i.test(text.slice(0, 5000)) && !plain(text).toLowerCase().includes(it.expect.toLowerCase()))) { res = 'blocked'; note = `HTTP ${code}: open in a browser`; }
  else if (code >= 400) { res = 'CHANGED?'; note = `HTTP ${code}: page moved or gone`; }
  else {
    let hay = text;
    if (/registry\.npmjs\.org/.test(it.licenseUrl)) { try { hay = JSON.stringify(JSON.parse(text).license || 'none'); } catch {} }
    else hay = plain(text);
    const found = hay.toLowerCase().includes(it.expect.toLowerCase());
    res = found ? 'ok' : (it.status === 'check' || it.status === 'no') ? 'still unclear' : 'CHANGED?';
    if (!found) note = `"${it.expect}" not found on the page`;
  }
  rows.push([it, res, note]);
}

const known = new Set(cat.items.map(i => i.url.replace(/\/$/, '')));
const cands = new Map(); const feedNotes = [];
for (const f of FEEDS) {
  const { code, text } = await get(f);
  const items = [...text.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]);
  feedNotes.push(`${f}: HTTP ${code}, ${items.length} items`);
  for (const x of items) {
    const title = (x.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) || [])[1]?.trim();
    const link = (x.match(/<link>([\s\S]*?)<\/link>/) || [])[1]?.trim().replace(/\/$/, '');
    if (title && link && !known.has(link)) cands.set(link, title);
  }
}

const day = new Date().toISOString().slice(0, 10);
const bad = rows.filter(r => r[1] === 'CHANGED?');
let md = `# HB asset scan ${day}\n\n`;
md += `**${rows.filter(r => r[1] === 'ok').length} ok, ${bad.length} need a look, ${rows.filter(r => /blocked|unreachable|manual/.test(r[1])).length} must be checked by hand in a browser.**\n\n`;
md += `Rules: only CC0 or clearly commercial-OK licenses are cleared. Anything unclear stays "check". Non-commercial, share-alike/GPL, personal-only = no. Listed is not used: log in Art/CREDITS.md only when it ships.\n\n`;
md += `## License re-check\n\n| Result | Source | Status in catalog | Note | Page |\n|---|---|---|---|---|\n`;
for (const [it, res, note] of rows.sort((a, b) => (a[1] === 'ok') - (b[1] === 'ok'))) md += `| ${res} | ${it.name} | ${it.status} | ${note.replace(/\|/g, '/')} | ${it.licenseUrl || it.url} |\n`;
md += `\n## New candidates (NOT cleared)\n\nOpen each page, read the license text and any License.txt, then add it to admin/assets/catalog.json with the right status.\n\n`;
md += cands.size ? [...cands].slice(0, 60).map(([l, t]) => `- [ ] ${t.replace(/\|/g, '/')}: ${l}`).join('\n') + '\n' : '_No feed items came back (itch.io may block bots; use the checklist by hand)._\n';
md += `\nFeeds: ${feedNotes.join('; ')}\n`;
const out = process.env.OUT || `asset-scan-${day}.md`;
await writeFile(out, md);
if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, md, { flag: 'a' });
console.log(md);
