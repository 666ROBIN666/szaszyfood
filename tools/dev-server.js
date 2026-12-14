// Helyi próbaszerver: kiszolgálja a docs/ mappát, és a /sync címen ugyanúgy viselkedik, mint a Google-szkript (Code.gs).
// Kulcs: teszt. Csak fejlesztéshez; az adatok a memóriában vannak.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'docs'), TOKEN = 'teszt';
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
const rows = new Map(); let seq = 0;

function sync(req){
  if (req.token !== TOKEN) return {ok: false, error: 'auth'};
  for (const d of req.docs || []) {
    const cur = rows.get(d.k);
    if (cur && cur.t > d.t) continue;
    rows.set(d.k, {k: d.k, t: d.t, d: d.d ? 1 : 0, seq: ++seq, v: d.d ? null : JSON.parse(JSON.stringify(d.v))});
  }
  const since = Number(req.since || 0), MAX = 2000;
  const newer = [...rows.values()].filter(r => r.seq > since).sort((a, b) => a.seq - b.seq);
  const page = newer.slice(0, MAX), more = newer.length > MAX;
  return {ok: true, cursor: more ? page[page.length - 1].seq : seq, more, docs: page.map(({k, t, d, v}) => ({k, t, d, v}))};
}

http.createServer((q, r) => {
  const cors = {'Access-Control-Allow-Origin': '*'};
  if (q.method === 'POST' && q.url === '/sync') {
    let body = ''; q.on('data', c => body += c);
    q.on('end', () => { let out; try { out = sync(JSON.parse(body)); } catch (e) { out = {ok: false, error: String(e)}; }
      r.writeHead(200, {...cors, 'Content-Type': 'application/json'}); r.end(JSON.stringify(out)); });
    return;
  }
  if (q.url === '/_rows') { r.writeHead(200, {'Content-Type': 'application/json'}); return r.end(JSON.stringify([...rows.values()])); }
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end('nincs'); }
    r.writeHead(200, {'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream'}); r.end(d); });
}).listen(8765, () => console.log('próbaszerver: http://localhost:8765  (szinkron: /sync, kulcs: teszt)'));
