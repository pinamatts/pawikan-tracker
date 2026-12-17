/* Pawikan Tracker — moderator desk */
const SB = 'https://onxdrazvjfbddhopnvet.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_kHlXmivbipWFHeKJpRnMnw_Gxv8q0ia';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let TOK = localStorage.getItem('pk_tok') || '';
let D = null, TAB = 'reports';

async function rpc(name, body = {}) {
  const r = await fetch(SB + name, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Server error ' + r.status);
  const j = await r.json();
  if (j && j.ok === false && j.error === 'Signed out.') { signOut(); throw new Error('Signed out. Please sign in again.'); }
  return j;
}
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => el.style.display = 'none', 2600); }
function signOut() { TOK = ''; localStorage.removeItem('pk_tok'); $('#app').hidden = true; $('#login').hidden = false; $('#logout').hidden = true; }

$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#login-msg'); m.className = 'msg';
  const r = await rpc('pk_login', { p_pass: $('#pass').value.trim() }).catch(err => ({ ok: false, error: err.message }));
  if (!r.ok) { m.className = 'msg bad'; m.textContent = r.error; return; }
  TOK = r.token; localStorage.setItem('pk_tok', TOK); $('#pass').value = ''; start();
});
$('#logout').addEventListener('click', async e => { e.preventDefault(); await rpc('pk_logout', { p_tok: TOK }).catch(() => { }); signOut(); });
document.querySelectorAll('[role=tab]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === b)); TAB = b.dataset.t; draw();
}));

async function start() {
  $('#login').hidden = true; $('#app').hidden = false; $('#logout').hidden = false;
  await reload();
}
async function reload() {
  const r = await rpc('pk_admin_list', { p_tok: TOK });
  if (!r.ok) return;
  D = r;
  const pr = D.reports.filter(x => x.status === 'pending').length, po = D.orgs.filter(x => x.status === 'pending').length;
  $('#ct-r').hidden = !pr; $('#ct-r').textContent = pr; $('#ct-o').hidden = !po; $('#ct-o').textContent = po;
  draw();
}
function draw() { ({ reports: drawReports, orgs: drawOrgs, counts: drawCounts, towns: drawTowns, text: drawText })[TAB](); }

const COND = { dead: 'Dead', 'alive-stranded': 'Alive, stranded', 'alive-injured': 'Alive, injured', released: 'Rescued & released', unsure: 'Not sure' };

function drawReports() {
  const p = $('#pane');
  if (!D.reports.length) { p.innerHTML = '<p class="empty">No reports yet.</p>'; return; }
  p.innerHTML = `<p class="note">Verify only what you can confirm (a photo that matches, a call-back, or an official post). Verified reports show on the public map without the reporter's name or contact.</p>` +
    D.reports.map(r => `<div class="item ${r.status}" data-id="${r.id}">
    <div class="row"><span class="st ${r.status}">${r.status}</span><b>${esc(r.town || '—')}</b><span class="meta">${esc(r.place || '')}</span></div>
    <div class="meta">Seen ${esc(r.seen_on || '?')} · ${esc(COND[r.condition] || r.condition)} · ${r.n} turtle(s)${r.species_guess ? ' · ' + esc(r.species_guess) : ''} · sent ${new Date(r.created_at).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</div>
    <div class="meta">Reporter: ${esc(r.reporter_name || '—')} · ${esc(r.reporter_contact || 'no contact')}</div>
    ${r.photo ? `<img class="ph" src="${r.photo}" alt="Report photo">` : ''}
    <div class="mini">
      <div><label>Town</label><input data-f="town" value="${esc(r.town || '')}"></div>
      <div><label>Lat</label><input data-f="lat" value="${r.lat ?? ''}" inputmode="decimal"></div>
      <div><label>Lng</label><input data-f="lng" value="${r.lng ?? ''}" inputmode="decimal"></div>
      <div><label>How many</label><input data-f="n" type="number" min="1" value="${r.n}"></div>
      <div style="grid-column:1/-1"><label>Public note (optional)</label><input data-f="note" value="${esc(r.admin_note || '')}" placeholder="e.g. Confirmed by MAO San Fernando"></div>
    </div>
    <div class="row">
      <button class="btn small" data-s="verified">Verify</button>
      <button class="btn ghost small" data-s="duplicate">Duplicate</button>
      <button class="btn ghost small" data-s="rejected">Reject</button>
      ${r.photo ? '<button class="btn ghost small" data-s="drop">Remove photo</button>' : ''}
      ${r.lat && r.lng ? `<a class="note" href="https://www.google.com/maps?q=${r.lat},${r.lng}" target="_blank" rel="noopener">Open in Google Maps</a>` : ''}
    </div></div>`).join('');
  p.querySelectorAll('.item').forEach(it => it.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', async () => {
    const r = D.reports.find(x => x.id === it.dataset.id);
    const v = f => $(`[data-f=${f}]`, it).value.trim();
    const patch = { town: v('town'), n: v('n') || '1' };
    if (v('lat') && v('lng')) { patch.lat = v('lat'); patch.lng = v('lng'); }
    const status = b.dataset.s === 'drop' ? r.status : b.dataset.s;
    if (b.dataset.s === 'drop') patch.drop_photo = 'true';
    await rpc('pk_admin_report_set', { p_tok: TOK, p_id: r.id, p_status: status, p_note: v('note'), p_patch: patch });
    toast('Saved'); reload();
  })));
}

function parseEMV(s) { const o = {}; let i = 0; while (i + 4 <= s.length) { const t = s.slice(i, i + 2), l = parseInt(s.slice(i + 2, i + 4), 10); if (isNaN(l)) break; o[t] = s.slice(i + 4, i + 4 + l); i += 4 + l; } return o; }
async function readQR(file) {
  const bmp = await createImageBitmap(file);
  const mk = (max, type, q) => { const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); return { c, x, url: c.toDataURL(type, q) }; };
  const big = mk(1400, 'image/png'); const id = big.x.getImageData(0, 0, big.c.width, big.c.height);
  const hit = jsQR(id.data, big.c.width, big.c.height, { inversionAttempts: 'attemptBoth' });
  const small = mk(640, 'image/jpeg', .9);
  if (!hit) return { image: small.url, payload: '', payee: '' };
  const e = parseEMV(hit.data);
  return { image: small.url, payload: hit.data, payee: e['59'] ? e['59'].trim() + (e['60'] ? ', ' + e['60'].trim() : '') : '' };
}

function drawOrgs() {
  const p = $('#pane');
  const blank = { id: '', name: '', status: 'pending' };
  p.innerHTML = `<p class="note">Approve a QR only after opening the "official post" link and seeing the <b>same QR</b> there, and checking that the payee name read from the QR belongs to the organization. Organizations without a verified QR can still be approved; they show "Donate through their official page".</p>
    <div class="row" style="margin-bottom:1rem"><button class="btn small" id="add-org">Add an organization</button></div>` +
    [...D.orgs].map(o => orgCard(o)).join('');
  $('#add-org').addEventListener('click', () => { p.insertAdjacentHTML('afterbegin', orgCard(blank)); wireOrg(p.firstElementChild); });
  p.querySelectorAll('.item').forEach(wireOrg);
}
function orgCard(o) {
  const f = (k, label, ph = '') => `<div><label>${label}</label><input data-f="${k}" value="${esc(o[k] || '')}" placeholder="${ph}"></div>`;
  return `<div class="item ${o.status}" data-id="${o.id}">
    <div class="row"><span class="st ${o.status}">${o.status}</span><b>${esc(o.name || 'New organization')}</b>${o.in_response ? '<span class="badge">Responding in Romblon</span>' : ''}</div>
    ${o.contact_name || o.contact_info ? `<div class="meta">Submitted by ${esc(o.contact_name || '')} · ${esc(o.contact_info || '')}</div>` : ''}
    <div class="row" style="align-items:flex-start">
      ${o.qr_image ? `<img class="qrimg" src="${o.qr_image}" alt="QR">` : '<div class="qrimg" style="display:grid;place-items:center;color:var(--mute);font-size:.8rem">No QR</div>'}
      <div style="flex:1;min-width:220px;display:grid;gap:.4rem">
        ${o.payee_from_qr ? `<div>Pays to (read from QR): <span class="payee">${esc(o.payee_from_qr)}</span></div>` : o.qr_image ? '<div class="payee" style="background:var(--coral-soft)">No payee name inside this QR. Check by hand.</div>' : ''}
        ${o.proof_url ? `<a href="${esc(o.proof_url)}" target="_blank" rel="noopener">Open the official post they linked ↗</a>` : ''}
        ${o.qr_payload ? `<pre class="payload">${esc(o.qr_payload)}</pre>` : ''}
        <div><label>Replace QR image</label><input type="file" accept="image/*" data-qr></div>
      </div>
    </div>
    <div class="mini">
      ${f('name', 'Name')}${f('channel', 'Channel', 'GCash')}${f('account_name', 'Account name')}${f('sort', 'Order', '100')}
      ${f('facebook', 'Facebook URL')}${f('website', 'Website')}${f('donate_url', 'Official donation page')}${f('proof_url', 'Official post with QR')}
      <div style="grid-column:1/-1"><label>What they do</label><textarea data-f="role_text">${esc(o.role_text || '')}</textarea></div>
      <div style="grid-column:1/-1"><label>Verification note (public)</label><input data-f="verified_note" value="${esc(o.verified_note || '')}" placeholder="e.g. QR matched to their 15 Dec Facebook post"></div>
      <div><label>Responding in Romblon?</label><select data-f="in_response"><option value="true" ${o.in_response ? 'selected' : ''}>Yes</option><option value="false" ${o.in_response ? '' : 'selected'}>No, general conservation</option></select></div>
    </div>
    <div class="row">
      <button class="btn small" data-s="approved">Approve &amp; publish</button>
      <button class="btn ghost small" data-s="save">Save only</button>
      <button class="btn ghost small" data-s="rejected">Reject / hide</button>
      ${o.qr_image ? '<button class="btn ghost small" data-s="dropqr">Remove QR</button>' : ''}
      ${o.status === 'rejected' && o.id ? '<button class="btn ghost small" data-s="delete">Delete</button>' : ''}
    </div><div class="qrnote note"></div></div>`;
}
function wireOrg(it) {
  let newQR = null;
  $('[data-qr]', it).addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    newQR = await readQR(file);
    $('.qrnote', it).textContent = newQR.payload ? `New QR read. Pays to: ${newQR.payee || '(no name in QR)'}. Click Save or Approve.` : 'No QR found in that picture.';
    if (!newQR.payload) newQR = null;
  });
  it.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', async () => {
    const s = b.dataset.s, id = it.dataset.id || null;
    if (s === 'delete') { if (!confirm('Delete this rejected entry for good?')) return; await rpc('pk_admin_org_delete', { p_tok: TOK, p_id: id }); toast('Deleted'); return reload(); }
    const p = {};
    it.querySelectorAll('[data-f]').forEach(x => p[x.dataset.f] = x.value.trim());
    if (!p.sort) delete p.sort;
    if (s === 'approved' || s === 'rejected') p.status = s;
    if (s === 'dropqr') { p.qr_image = ''; p.qr_payload = ''; p.payee_from_qr = ''; }
    if (newQR) { p.qr_image = newQR.image; p.qr_payload = newQR.payload; p.payee_from_qr = newQR.payee; }
    if (!p.name) { toast('Name is required'); return; }
    await rpc('pk_admin_org_set', { p_tok: TOK, p_id: id, p });
    toast('Saved'); reload();
  }));
}

function drawCounts() {
  const p = $('#pane');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  p.innerHTML = `<form class="item" id="cf"><h3 style="margin:0">Add a new official count</h3>
    <p class="note" style="margin:0">Use the cumulative total as officially stated, with the link. The headline uses the latest Romblon figure.</p>
    <div class="mini"><div><label>As of</label><input name="as_of" type="date" value="${today}" required></div>
    <div><label>Area</label><input name="area" value="Romblon" list="areas" required><datalist id="areas"><option>Romblon</option><option>Oriental Mindoro</option><option>Masbate</option></datalist></div>
    <div><label>Cumulative total</label><input name="cumulative" type="number" min="0" required></div>
    <div><label>Who said it</label><input name="source_name" placeholder="Task Force Pawikan via GMA" required></div>
    <div style="grid-column:1/-1"><label>Source link</label><input name="source_url" type="url" required></div>
    <div style="grid-column:1/-1"><label>Note (optional)</label><input name="note"></div></div>
    <div class="row"><button class="btn small">Add count</button></div></form>
    <table class="t"><thead><tr><th>As of</th><th>Area</th><th>Total</th><th>Source</th><th></th></tr></thead><tbody>
    ${D.counts.map(c => `<tr><td class="mono">${c.as_of}</td><td>${esc(c.area)}</td><td class="mono">${c.cumulative}</td><td><a href="${esc(c.source_url || '')}" target="_blank" rel="noopener">${esc(c.source_name || 'link')}</a>${c.note ? `<div class="note">${esc(c.note)}</div>` : ''}</td><td><button class="btn ghost small" data-del="${c.id}">Remove</button></td></tr>`).join('')}
    </tbody></table>`;
  $('#cf').addEventListener('submit', async e => {
    e.preventDefault(); const p = Object.fromEntries(new FormData(e.target));
    await rpc('pk_admin_count_add', { p_tok: TOK, p }); toast('Count added'); reload();
  });
  p.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Remove this count?')) return;
    await rpc('pk_admin_count_del', { p_tok: TOK, p_id: +b.dataset.del }); toast('Removed'); reload();
  }));
}

function drawTowns() {
  const p = $('#pane');
  p.innerHTML = `<p class="note">Update a town's count when an official town breakdown is published. Leave the count blank if no figure is known. Add a row for any new place, including outside Romblon.</p>
  <table class="t"><thead><tr><th>Town</th><th>Province</th><th>Count</th><th>As of</th><th>Source link</th><th>Lat, Lng</th><th></th></tr></thead><tbody>
  ${[...D.towns, { name: '', province: 'Romblon' }].map(t => `<tr>
    <td><input data-f="name" value="${esc(t.name)}" ${t.name ? 'readonly' : 'placeholder="New place"'}></td>
    <td><input data-f="province" value="${esc(t.province || 'Romblon')}"></td>
    <td><input data-f="count" type="number" min="0" value="${t.count ?? ''}" style="width:5rem"></td>
    <td><input data-f="as_of" type="date" value="${t.as_of || ''}"></td>
    <td><input data-f="source_url" value="${esc(t.source_url || '')}"></td>
    <td><input data-f="ll" value="${t.lat ? t.lat + ', ' + t.lng : ''}" placeholder="12.3, 122.1" style="width:9rem"></td>
    <td><button class="btn small" data-save>Save</button></td></tr>`).join('')}</tbody></table>`;
  p.querySelectorAll('[data-save]').forEach(b => b.addEventListener('click', async () => {
    const tr = b.closest('tr'); const v = f => $(`[data-f=${f}]`, tr).value.trim();
    const [lat, lng] = v('ll').split(',').map(s => s.trim());
    if (!v('name')) { toast('Name is required'); return; }
    await rpc('pk_admin_town_set', { p_tok: TOK, p: { name: v('name'), province: v('province'), count: v('count'), as_of: v('as_of'), source_url: v('source_url'), lat: lat || null, lng: lng || null } });
    toast('Saved'); reload();
  }));
}

function lines(arr, keys) { return (arr || []).map(o => keys.map(k => o[k] || '').join(' | ')).join('\n'); }
function unlines(txt, keys) { return txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split('|').map(s => s.trim()); const o = {}; keys.forEach((k, i) => { if (p[i]) o[k] = p[i]; }); return o; }); }

function drawText() {
  const m = D.meta || {}, st = m.status || {}, sp = m.species || {};
  const p = $('#pane');
  p.innerHTML = `<form class="item" id="tf">
    <h3 style="margin:0">Investigation status</h3>
    <div class="mini"><div><label>Pill text</label><input name="pill" value="${esc(st.pill || 'Cause still unknown')}"></div>
    <div><label>Cause (short, in the hero)</label><input name="cause" value="${esc(st.cause || 'unknown')}"></div>
    <div><label>Last checked</label><input name="updated" type="date" value="${st.updated || ''}"></div>
    <div><label>First strandings date</label><input name="first" type="date" value="${m.first_date?.date || '2026-11-27'}"></div>
    <div style="grid-column:1/-1"><label>Status paragraph</label><textarea name="text">${esc(st.text || '')}</textarea></div></div>
    <h3 style="margin:.6rem 0 0">Species breakdown</h3>
    <div class="mini">${['green', 'hawksbill', 'olive_ridley', 'loggerhead', 'leatherback', 'unidentified'].map(k => `<div><label>${k.replace('_', ' ')}</label><input name="sp_${k}" type="number" min="0" value="${sp[k] ?? ''}"></div>`).join('')}
    <div><label>Out of total</label><input name="sp_of_total" type="number" value="${sp.of_total ?? ''}"></div>
    <div><label>As of</label><input name="sp_as_of" type="date" value="${sp.as_of || ''}"></div>
    <div><label>Source name</label><input name="sp_source_name" value="${esc(sp.source_name || '')}"></div>
    <div><label>Source link</label><input name="sp_source_url" value="${esc(sp.source_url || '')}"></div></div>
    <h3 style="margin:.6rem 0 0">Investigation facts</h3><p class="note" style="margin:0">One per line: <code>Label | Text | Link</code></p>
    <textarea name="facts" style="min-height:12rem">${esc(lines(m.investigation, ['k', 'text', 'url']))}</textarea>
    <h3 style="margin:.6rem 0 0">Hotlines</h3><p class="note" style="margin:0">One per line: <code>Office name | Number | Note | Link</code></p>
    <textarea name="hot">${esc(lines(m.hotlines, ['name', 'number', 'note', 'url']))}</textarea>
    <h3 style="margin:.6rem 0 0">Extra sources</h3><p class="note" style="margin:0">One per line: <code>Name | Link</code></p>
    <textarea name="srcs">${esc(lines(m.sources, ['name', 'url']))}</textarea>
    <div class="row"><button class="btn">Save page text</button></div></form>`;
  $('#tf').addEventListener('submit', async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const species = {}; Object.keys(f).filter(k => k.startsWith('sp_')).forEach(k => { const v = f[k]; if (v !== '') species[k.slice(3)] = /^\d+$/.test(v) ? +v : v; });
    const save = (k, v) => rpc('pk_admin_meta_set', { p_tok: TOK, p_key: k, p_val: v });
    await Promise.all([
      save('status', { pill: f.pill, cause: f.cause, updated: f.updated, text: f.text }),
      save('first_date', { date: f.first }),
      save('species', species),
      save('investigation', unlines(f.facts, ['k', 'text', 'url'])),
      save('hotlines', unlines(f.hot, ['name', 'number', 'note', 'url'])),
      save('sources', unlines(f.srcs, ['name', 'url'])),
    ]);
    toast('Page text saved'); reload();
  });
}

if (TOK) start().catch(() => signOut());
