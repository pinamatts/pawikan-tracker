/* Pawikan Tracker — public page */
const SB = 'https://onxdrazvjfbddhopnvet.supabase.co/rest/v1/rpc/';
const KEY = 'sb_publishable_kHlXmivbipWFHeKJpRnMnw_Gxv8q0ia';

async function rpc(name, body = {}) {
  const r = await fetch(SB + name, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('Server error ' + r.status);
  return r.json();
}

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const fmtDate = (d, opt = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Date(d + 'T00:00:00+08:00').toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', ...opt }) : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

const SPECIES = [
  ['green', 'Green sea turtle', 'var(--sp-green)'],
  ['hawksbill', 'Hawksbill', 'var(--sp-hawk)'],
  ['olive_ridley', 'Olive ridley', 'var(--sp-olive)'],
  ['loggerhead', 'Loggerhead', '#8a5a44'],
  ['leatherback', 'Leatherback', 'var(--sp-leather)'],
  ['unidentified', 'Not identified', 'var(--sp-unk)'],
];

let DATA = null, MARKS = [], TOTAL = 0;

function latestBy(list) {
  return [...list].sort((a, b) => a.as_of < b.as_of ? -1 : a.as_of > b.as_of ? 1 : a.cumulative - b.cumulative).at(-1);
}

function render(d) {
  DATA = d;
  document.body.classList.remove('loading');
  const meta = d.meta || {};
  const rom = d.counts.filter(c => c.area === 'Romblon');
  const last = latestBy(rom);

  // headline
  countTo($('#big-n'), last ? last.cumulative : 0, 1600);
  $('#tl-latest').textContent = last ? last.cumulative : '–';
  if (last) {
    const u = safeUrl(last.source_url);
    $('#asof').innerHTML = `As of ${esc(fmtDate(last.as_of))}, per ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(last.source_name || host(u))}</a>` : esc(last.source_name || 'official reports')}.${last.note ? ' ' + esc(last.note) : ''}`;
  }
  const first = meta.first_date?.date || '2026-11-27';
  $('#tag-text').textContent = `Sibuyan Sea · since ${fmtDate(first)} · checked ${fmtChecked(meta.status) || fmtDate(last?.as_of || first, { day: 'numeric', month: 'short' })}`;
  const days = Math.max(1, Math.floor((Date.now() - new Date(first + 'T00:00:00+08:00')) / 864e5));

  const areas = {};
  d.counts.filter(c => c.area !== 'Romblon').forEach(c => { areas[c.area] = latestBy([...(areas[c.area] ? [areas[c.area]] : []), c]); });
  const outside = Object.values(areas).reduce((n, a) => n + (a.cumulative || 0), 0);
  const romTowns = d.towns.filter(t => (t.province || 'Romblon') === 'Romblon' && t.count > 0).length;
  const sp = meta.species;
  const greenShare = sp?.green && sp?.of_total ? Math.round(sp.green / sp.of_total * 100) : null;
  const stats = [
    [days, 'days since the first reported stranding'],
    [romTowns, 'Romblon towns with an official count'],
    [outside, `more found outside Romblon (${Object.values(areas).map(a => esc(a.area)).join(', ')})`],
    ...(greenShare ? [[greenShare, '% of those identified so far are green sea turtles', '%']] : []),
  ];
  $('#stats').innerHTML = stats.map(([v, k, suf]) => `<div class="stat"><div class="v"><span data-count="${v}">0</span>${suf || ''}</div><div class="k">${k.replace(/^% /, '')}</div></div>`).join('');
  renderBelt(d.towns);
  if ($('#stats').classList.contains('in')) $('#stats').querySelectorAll('[data-count]').forEach(c => countTo(c, +c.dataset.count));

  renderMarks(last?.cumulative || 0, meta.species);
  $('#tally-cap').textContent = `turtles found dead in Romblon as of ${fmtDate(last?.as_of || first, { day: 'numeric', month: 'short' })}. Colour shows the species, where experts have named it.`;
  renderChart(rom, first);
  renderTimeline(d.counts);
  renderMap(d.towns, d.reports);
  renderTowns(d.towns);
  renderSpecies(meta.species);
  renderProbe(meta);
  renderFeed(meta.updates || [], meta.status);
  renderSuspects(meta.suspects || []);
  if (meta.volunteer?.text) { $('#vol-text').textContent = meta.volunteer.text; $('#act-vol').classList.add('on'); }
  renderHotlines(meta.hotlines || []);
  renderOrgs(d.orgs);
  renderSources(d, meta);
  $('#updated').textContent = meta.status?.updated ? `Last checked ${fmtDate(meta.status.updated)}` : '';
}

function renderMarks(total, sp) {
  const box = $('#marks');
  const cells = [];
  let used = 0;
  const legend = [];
  if (sp) {
    SPECIES.forEach(([k, label, col]) => {
      const n = Math.min(+sp[k] || 0, total - used);
      if (n > 0) { for (let i = 0; i < n; i++) cells.push(col); used += n; legend.push(`<span><i style="background:${col}"></i>${label} <span class="mono">${n}</span></span>`); }
    });
  }
  if (total - used > 0) {
    for (let i = used; i < total; i++) cells.push('var(--sp-none)');
    legend.push(`<span><i style="background:var(--sp-none)"></i>Not yet classified <span class="mono">${total - used}</span></span>`);
  }
  box.innerHTML = cells.map(c => `<span class="mark" style="background:${c}"></span>`).join('');
  $('#legend').innerHTML = legend.join('');
  MARKS = [...box.children]; TOTAL = total; pinTick();
  box.setAttribute('aria-label', `${total} marks, one per turtle found dead in Romblon`);
}

function renderChart(rom, first) {
  const el = $('#chart');
  if (!rom.length) { el.innerHTML = '<p class="empty">No counts yet.</p>'; return; }
  // keep the highest figure per date
  const byDate = {};
  rom.forEach(c => { if (!byDate[c.as_of] || c.cumulative > byDate[c.as_of].cumulative) byDate[c.as_of] = c; });
  const pts = Object.values(byDate).sort((a, b) => a.as_of < b.as_of ? -1 : 1);
  const W = 800, H = 300, L = 40, R = 30, T = 24, B = 34;
  const t0 = new Date(first + 'T00:00:00+08:00').getTime();
  const tN = Math.max(new Date(pts.at(-1).as_of + 'T00:00:00+08:00').getTime(), t0 + 864e5) + 864e5;
  const max = Math.max(...pts.map(p => p.cumulative));
  const yMax = Math.ceil(max * 1.15 / 50) * 50;
  const x = d => L + (new Date(d + 'T00:00:00+08:00').getTime() - t0) / (tN - t0) * (W - L - R);
  const y = v => T + (1 - v / yMax) * (H - T - B);
  let grid = '', axis = '';
  for (let v = 0; v <= yMax; v += 50) { grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`; axis += `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }
  for (let t = t0; t <= tN; t += 864e5 * 3) {
    const d = new Date(t); const iso = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
    axis += `<text x="${x(iso)}" y="${H - 10}" text-anchor="middle">${fmtDate(iso, { day: 'numeric', month: 'short' })}</text>`;
  }
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.as_of).toFixed(1)},${y(p.cumulative).toFixed(1)}`).join(' ');
  const gap = `M${x(first)},${y(0)} L${x(pts[0].as_of).toFixed(1)},${y(pts[0].cumulative).toFixed(1)}`;
  const area = line + ` L${x(pts.at(-1).as_of).toFixed(1)},${y(0)} L${x(pts[0].as_of).toFixed(1)},${y(0)} Z`;
  const gapLbl = `<text class="note" x="${(x(first) + x(pts[0].as_of)) / 2}" y="${y(pts[0].cumulative / 2) - 14}" text-anchor="middle">No counts published before ${fmtDate(pts[0].as_of, { day: 'numeric', month: 'short' })}</text>`;
  const dots = pts.map(p => {
    const u = safeUrl(p.source_url);
    const dot = `<circle class="pt" cx="${x(p.as_of)}" cy="${y(p.cumulative)}" r="5.5"><title>${p.cumulative} as of ${fmtDate(p.as_of)}${p.source_name ? ' · ' + esc(p.source_name) : ''}</title></circle>
      <text class="lbl" x="${x(p.as_of) - 8}" y="${y(p.cumulative) - 11}" text-anchor="end">${p.cumulative}</text>`;
    return u ? `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${p.cumulative} on ${fmtDate(p.as_of)}, open source">${dot}</a>` : dot;
  }).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative pawikan deaths in Romblon over time">
    <g class="grid">${grid}</g><g class="axis">${axis}</g><path class="area" d="${area}"/><path d="${gap}" fill="none" stroke="#d0613f" stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round" opacity=".7"/>${gapLbl}<path class="line" d="${line}"/>${dots}</svg>`;
}

function renderTimeline(counts) {
  const rows = [...counts].sort((a, b) => a.as_of > b.as_of ? -1 : a.as_of < b.as_of ? 1 : b.cumulative - a.cumulative);
  $('#timeline').innerHTML = rows.map((c, i) => {
    const u = safeUrl(c.source_url);
    const src = c.source_name || host(u) || 'Source';
    return `<li${i === 0 ? ' class="lead"' : ''}><span class="d">${esc(fmtDate(c.as_of))}</span><span class="c">${c.cumulative}<span class="area">${esc(c.area)}</span></span>
      <span>${c.note ? esc(c.note) + ' ' : ''}<span class="src">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(src)}</a>` : esc(src)}</span></span></li>`;
  }).join('');
}

let map;
function renderMap(towns, reports) {
  if (!window.L) return;
  if (!map) {
    map = L.map('map', { scrollWheelZoom: false, attributionControl: true }).setView([12.45, 122.35], 8);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors' }).addTo(map);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, pane: 'overlayPane' }).addTo(map);
  }
  const max = Math.max(1, ...towns.map(t => t.count || 0));
  const bounds = [];
  towns.filter(t => t.lat && t.lng).forEach(t => {
    const romblon = (t.province || 'Romblon') === 'Romblon';
    const n = t.count || 0;
    const r = n ? 7 + Math.sqrt(n / max) * 26 : 5;
    const col = romblon ? '#d0613f' : '#8796b3';
    L.circleMarker([t.lat, t.lng], { radius: r, color: col, weight: 1.5, fillColor: col, fillOpacity: n ? .38 : .1 })
      .addTo(map)
      .bindPopup(`<b>${esc(t.name)}</b>${romblon ? '' : ', ' + esc(t.province)}<br>${n ? `<span class="mono">${n}</span> found dead` : 'No figure published yet'}${t.as_of ? `<br><span style="color:#6c6a62">as of ${fmtDate(t.as_of)}</span>` : ''}${safeUrl(t.source_url) ? `<br><a href="${esc(t.source_url)}" target="_blank" rel="noopener">Source</a>` : ''}`);
    bounds.push([t.lat, t.lng]);
  });
  reports.filter(r => r.lat && r.lng).forEach(r => {
    L.circleMarker([r.lat, r.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#4f9c7f', fillOpacity: 1 })
      .addTo(map)
      .bindPopup(`<b>${esc(r.town || 'Community report')}</b><br>${esc(r.place || '')}<br>${r.n > 1 ? r.n + ' turtles, ' : ''}${esc(condLabel(r.condition))}${r.species_guess ? ', ' + esc(r.species_guess) : ''}<br><span style="color:#6c6a62">Seen ${fmtDate(r.seen_on)}</span>${r.note ? `<br>${esc(r.note)}` : ''}${r.photo?.startsWith('data:image/') ? `<img src="${r.photo}" alt="Reported turtle">` : ''}`);
  });
}

const condLabel = c => ({ dead: 'dead', 'alive-stranded': 'alive, stranded', 'alive-injured': 'alive, injured', released: 'rescued and released', unsure: 'condition not known' }[c] || c);

function renderTowns(towns) {
  const rows = towns.filter(t => (t.province || 'Romblon') === 'Romblon');
  const others = towns.filter(t => (t.province || 'Romblon') !== 'Romblon');
  const max = Math.max(1, ...towns.map(t => t.count || 0));
  const tr = t => { const out = (t.province || 'Romblon') !== 'Romblon';
    return `<tr><td>${esc(t.name)}${out ? `<span class="prov">, ${esc(t.province)}</span>` : ''}${t.count ? `<div class="bar${out ? ' out' : ''}" style="width:${(t.count / max * 100).toFixed(0)}%"></div>` : ''}</td><td class="mono">${t.count ?? '–'}</td></tr>`; };
  $('#town-rows').innerHTML = rows.map(tr).join('') + (others.length ? `<tr class="group"><td colspan="2">Outside Romblon</td></tr>` + others.map(tr).join('') : '');
  const withSrc = towns.find(t => t.count && t.source_url);
  const asof = towns.filter(t => t.as_of).map(t => t.as_of).sort().at(-1);
  $('#towns-src').innerHTML = withSrc ? `Town figures as of ${fmtDate(asof)}. <a href="${esc(safeUrl(withSrc.source_url))}" target="_blank" rel="noopener">Source</a>` : 'No official town-by-town breakdown has been published yet.';
  $('#town-list').innerHTML = towns.map(t => `<option value="${esc(t.name)}">`).join('');
}

function renderSpecies(sp) {
  if (!sp) { $('#species').innerHTML = '<p class="empty">No breakdown published yet.</p>'; return; }
  const max = Math.max(1, ...SPECIES.map(([k]) => +sp[k] || 0));
  $('#species').innerHTML = SPECIES.filter(([k]) => +sp[k] > 0).map(([k, label, col]) =>
    `<div class="sp-row"><span>${label}</span><span class="track"><span class="fill" style="display:block;width:${(sp[k] / max * 100).toFixed(1)}%;background:${col}"></span></span><span class="v">${sp[k]}</span></div>`).join('');
  const u = safeUrl(sp.source_url);
  $('#sp-src').innerHTML = `As of ${fmtDate(sp.as_of)}${sp.of_total ? `, out of ${sp.of_total} counted` : ''}. ${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(sp.source_name || host(u))}</a>` : ''}`;
}

function renderProbe(meta) {
  const st = meta.status || {};
  $('#cause-pill').textContent = st.pill || 'Cause still unknown';
  $('#status-text').textContent = st.text || '';
  const facts = meta.investigation || [];
  $('#facts').innerHTML = facts.map(f => {
    const u = safeUrl(f.url);
    return `<li><div>${f.k ? `<span class="k">${esc(f.k)}</span>` : ''}${esc(f.text)}${u ? ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>` : ''}</div></li>`;
  }).join('') || '<li><div>No details yet.</div></li>';
}

function fmtChecked(st) {
  const t = st?.checked_at ? new Date(st.checked_at) : null;
  if (!t || isNaN(t)) return st?.updated ? fmtDate(st.updated, { day: 'numeric', month: 'short' }) : '';
  return t.toLocaleString('en-PH', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
}

function renderFeed(items, st) {
  const c = fmtChecked(st);
  $('#checked').textContent = c ? `Last checked ${c}.` : '';
  const sorted = [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const newest = sorted[0]?.date;
  const li = (u, hidden) => { const url = safeUrl(u.url);
    return `<li class="${u.date === newest ? 'new' : ''}"${hidden ? ' hidden' : ''}><span class="d">${esc(fmtDate(u.date, { day: 'numeric', month: 'short' }))}</span><div class="t">${esc(u.text)}<span class="s">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(u.src || host(url))}</a>` : esc(u.src || '')}</span></div></li>`; };
  $('#feed').innerHTML = sorted.map((u, i) => li(u, i >= 6)).join('') || '<li><span class="d"></span><div class="t">No updates yet.</div></li>';
  const more = $('#feed-more');
  more.hidden = sorted.length <= 6;
  more.onclick = () => { $('#feed').querySelectorAll('li[hidden]').forEach(l => l.hidden = false); more.hidden = true; };
}

const SUS_LABEL = { lead: 'Leading lead', checking: 'Being checked', pending: 'Waiting on lab results', ruled_out: 'Ruled out', confirmed: 'Confirmed' };
const SUS_ORDER = { confirmed: 0, lead: 1, checking: 2, pending: 3, ruled_out: 4 };
function renderSuspects(list) {
  const sorted = [...list].sort((a, b) => (SUS_ORDER[a.status] ?? 5) - (SUS_ORDER[b.status] ?? 5));
  $('#suspect-list').innerHTML = sorted.map((x, i) => {
    const url = safeUrl(x.url);
    const top = i === 0 && (x.status === 'lead' || x.status === 'confirmed');
    const ul = (arr, cls, lbl) => arr?.length ? `<div class="${cls}"><p class="lbl">${lbl}</p><ul>${arr.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
    const head = `<span class="chip ${esc(x.status)}">${SUS_LABEL[x.status] || esc(x.status)}</span><h3>${esc(x.name)}</h3>`;
    const body = ul(x.for, 'for', 'Pointing to it') + `<div>${ul(x.against, 'against', 'Against it')}${x.next ? `<p class="lbl" style="margin-top:${x.against?.length ? 16 : 0}px">What would settle it</p><p class="next">${esc(x.next)}</p>` : ''}</div>`;
    const by = `<p class="by">${x.who ? `Raised by ${esc(x.who)}` : ''}${url ? ` · <a href="${esc(url)}" target="_blank" rel="noopener">${esc(host(url))}</a>` : ''}</p>`;
    return `<article class="sus${top ? ' big' : ''}${x.status === 'ruled_out' ? ' is-out' : ''}" data-reveal>${top ? `<div class="head">${head}</div>` : head}${body}${by}</article>`;
  }).join('');
  $('#suspect-list').querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
}

function renderHotlines(list) {
  $('#hotlines').innerHTML = list.map(h => {
    const tel = (h.number || '').replace(/[^\d+]/g, '');
    const href = tel ? 'tel:' + tel : safeUrl(h.url);
    return `<a class="hot" ${href ? `href="${esc(href)}"` : ''} ${!tel && href ? 'target="_blank" rel="noopener"' : ''}><b>${esc(h.number || h.label || 'Message on Facebook')}</b><span>${esc(h.name)}${h.note ? ' · ' + esc(h.note) : ''}</span></a>`;
  }).join('');
}

function renderOrgs(orgs) {
  if (!orgs.length) { $('#orgs').innerHTML = '<p class="empty">Verified organizations will appear here.</p>'; return; }
  orgs = [...orgs].sort((a, b) => (b.qr_image ? 1 : 0) - (a.qr_image ? 1 : 0));
  $('#orgs').innerHTML = orgs.map(o => {
    const links = [
      safeUrl(o.donate_url) && `<a href="${esc(o.donate_url)}" target="_blank" rel="noopener"><b>Official donation page</b></a>`,
      safeUrl(o.facebook) && `<a href="${esc(o.facebook)}" target="_blank" rel="noopener">Facebook</a>`,
      safeUrl(o.website) && `<a href="${esc(o.website)}" target="_blank" rel="noopener">Website</a>`,
      safeUrl(o.proof_url) && o.proof_url !== o.donate_url && `<a href="${esc(o.proof_url)}" target="_blank" rel="noopener">${o.qr_image ? 'Where this QR is posted' : 'Source'}</a>`,
    ].filter(Boolean).join('');
    const hasQR = o.qr_image?.startsWith('data:image/');
    const qr = hasQR
      ? `<div class="qrbox"><img src="${o.qr_image}" alt="Donation QR for ${esc(o.name)}" data-qr><div class="payee">Pays to<b>${esc(o.payee_from_qr || o.account_name || 'not readable')}</b><span class="src">${esc(o.channel || '')}${o.account_name && o.payee_from_qr && o.account_name !== o.payee_from_qr ? ' · registered as ' + esc(o.account_name) : ''}</span></div></div>`
      : `<div class="noqr">No donation QR verified yet. Donate through their official page${o.donate_url ? '' : ' or message them on Facebook'}.</div>`;
    const kind = `<span class="kind${o.in_response ? ' resp' : ''}">${o.in_response ? 'Responding in Romblon' : 'Sea turtle conservation'}</span>`;
    if (hasQR) return `<article class="org featured"><div class="stack">${kind}<h3>${esc(o.name)}</h3><p>${esc(o.role_text || '')}</p>${o.verified_note ? `<p class="src">${esc(o.verified_note)}</p>` : ''}<div class="links">${links}</div></div>${qr}</article>`;
    return `<article class="org">${kind}<h3>${esc(o.name)}</h3><p>${esc(o.role_text || '')}</p>${o.verified_note ? `<p class="src">${esc(o.verified_note)}</p>` : ''}${qr}<div class="links">${links}</div></article>`;
  }).join('');
  document.querySelectorAll('[data-qr]').forEach(img => img.addEventListener('click', () => {
    const dlg = $('#qr-dlg'); $('img', dlg).src = img.src; dlg.showModal();
  }));
}

function renderSources(d, meta) {
  const seen = new Map();
  const add = (u, name) => { u = safeUrl(u); if (u && !seen.has(u)) seen.set(u, name || host(u)); };
  [...d.counts].sort((a, b) => a.as_of < b.as_of ? -1 : 1).forEach(c => add(c.source_url, c.source_name));
  add(meta.species?.source_url, meta.species?.source_name);
  (meta.investigation || []).forEach(f => add(f.url));
  (meta.sources || []).forEach(s => add(s.url, s.name));
  $('#sources').innerHTML = [...seen].map(([u, n]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('');
}

/* ---------- images ---------- */
async function shrink(file, maxDim, type = 'image/jpeg', q = .72) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return { url: c.toDataURL(type, q), ctx, w: c.width, h: c.height };
}

function parseEMV(s) {
  const out = {}; let i = 0;
  while (i + 4 <= s.length) {
    const tag = s.slice(i, i + 2), len = parseInt(s.slice(i + 2, i + 4), 10);
    if (isNaN(len)) break;
    out[tag] = s.slice(i + 4, i + 4 + len); i += 4 + len;
  }
  return out;
}

async function readQR(file) {
  const big = await shrink(file, 1400, 'image/png');
  const img = big.ctx.getImageData(0, 0, big.w, big.h);
  const hit = window.jsQR ? jsQR(img.data, big.w, big.h, { inversionAttempts: 'attemptBoth' }) : null;
  const small = await shrink(file, 640, 'image/jpeg', .9);
  if (!hit) return { image: small.url, payload: '', payee: '' };
  const emv = parseEMV(hit.data);
  const payee = emv['59'] ? emv['59'].trim() + (emv['60'] ? ', ' + emv['60'].trim() : '') : '';
  return { image: small.url, payload: hit.data, payee, isQRPh: hit.data.startsWith('000201') };
}

/* ---------- report form ---------- */
function setupReport() {
  const f = $('#report-form');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  f.seen_on.max = today; f.seen_on.value = today;
  let photo = '', lat = '', lng = '';
  $('#r-geo').addEventListener('click', () => {
    const out = $('#r-geo-out');
    if (!navigator.geolocation) { out.textContent = 'Your browser cannot share location.'; return; }
    out.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(p => {
      lat = p.coords.latitude.toFixed(5); lng = p.coords.longitude.toFixed(5);
      out.textContent = `Got it: ${lat}, ${lng} (±${Math.round(p.coords.accuracy)} m)`;
    }, e => { out.textContent = e.code === 1 ? 'Location permission was declined. You can still send the report.' : 'Could not get your location.'; }, { enableHighAccuracy: true, timeout: 15000 });
  });
  $('#r-photo').addEventListener('change', async e => {
    const file = e.target.files[0]; photo = '';
    const prev = $('#r-prev');
    if (!file) { prev.hidden = true; return; }
    try {
      let r = await shrink(file, 1100, 'image/jpeg', .7);
      if (r.url.length > 440000) r = await shrink(file, 800, 'image/jpeg', .6);
      photo = r.url; $('img', prev).src = photo; $('span', prev).textContent = 'Photo ready';
      prev.hidden = false;
    } catch { $('span', prev).textContent = 'That file could not be read as a photo.'; prev.hidden = false; }
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#r-msg'); msg.className = 'msg';
    const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Sending…';
    const fd = Object.fromEntries(new FormData(f));
    try {
      const res = await rpc('pk_report_submit', { p: { ...fd, lat, lng, photo } });
      if (!res.ok) throw new Error(res.error);
      msg.className = 'msg ok'; msg.textContent = 'Thank you. Your report is in, and a moderator will check it before it appears on the map. If the turtle is alive, please make sure your MAO or DENR has also been called.';
      f.reset(); f.seen_on.value = today; photo = lat = lng = ''; $('#r-prev').hidden = true; $('#r-geo-out').textContent = '';
    } catch (err) { msg.className = 'msg bad'; msg.textContent = err.message || 'Could not send. Please try again.'; }
    btn.disabled = false; btn.textContent = 'Send report';
  });
}

/* ---------- org form ---------- */
function setupOrg() {
  const f = $('#org-form');
  let qr = null;
  $('#o-qr').addEventListener('change', async e => {
    const file = e.target.files[0]; qr = null;
    const read = $('#o-read'); read.style.display = 'block'; read.className = 'qrread'; read.textContent = 'Reading the QR…';
    if (!file) { read.style.display = 'none'; $('#o-prev').hidden = true; return; }
    try {
      qr = await readQR(file);
      $('img', $('#o-prev')).src = qr.image; $('#o-prev').hidden = false;
      if (qr.payee) read.innerHTML = `We read this QR. It pays to <b>${esc(qr.payee)}</b>. Check this is your organization's registered name.`;
      else if (qr.payload) read.textContent = 'We found a QR code, but it has no payee name in it. A moderator will check it by hand.';
      else { read.className = 'qrread bad'; read.textContent = 'We could not find a QR code in this picture. Try a sharper, uncropped screenshot.'; }
    } catch { read.className = 'qrread bad'; read.textContent = 'That file could not be read.'; }
  });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#o-msg'); msg.className = 'msg';
    if (!qr?.payload) { msg.className = 'msg bad'; msg.textContent = 'Please add a picture with a readable QR code.'; return; }
    const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Sending…';
    const fd = Object.fromEntries(new FormData(f));
    try {
      const res = await rpc('pk_org_submit', { p: { ...fd, qr_image: qr.image, qr_payload: qr.payload, payee_from_qr: qr.payee } });
      if (!res.ok) throw new Error(res.error);
      msg.className = 'msg ok'; msg.textContent = 'Received. A moderator will compare this QR with your official post, and may contact you before it goes live.';
      f.reset(); qr = null; $('#o-prev').hidden = true; $('#o-read').style.display = 'none';
    } catch (err) { msg.className = 'msg bad'; msg.textContent = err.message || 'Could not send. Please try again.'; }
    btn.disabled = false; btn.textContent = 'Send for verification';
  });
}

/* ---------- motion ---------- */
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = t => 1 - Math.pow(1 - t, 3);
function countTo(el, to, ms = 1400) {
  if (!el) return;
  if (REDUCED || !to) { el.textContent = to; return; }
  const t0 = performance.now();
  const step = now => { const p = Math.min(1, (now - t0) / ms); el.textContent = Math.round(ease(p) * to); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function renderBelt(towns) {
  const items = [...towns].filter(t => t.count > 0).sort((a, b) => b.count - a.count)
    .map(t => `<span class="${(t.province || 'Romblon') !== 'Romblon' ? 'out' : ''}">${esc(t.name)}${(t.province || 'Romblon') !== 'Romblon' ? ', ' + esc(t.province) : ''}<b>${t.count}</b></span>`).join('');
  $('#belt').innerHTML = items + `<span aria-hidden="true">Cause still unknown</span>` + items.replace(/<span/g, '<span aria-hidden="true"') + `<span aria-hidden="true">Cause still unknown</span>`;
}

const pinEl = $('#memorial'), stage = $('.stage', pinEl), tallyEl = $('#tally');
let shown = -1;
function pinTick() {
  if (REDUCED) { MARKS.forEach(m => m.classList.add('on')); tallyEl.textContent = TOTAL; return; }
  const r = pinEl.getBoundingClientRect();
  const run = pinEl.offsetHeight - innerHeight;
  const p = Math.min(1, Math.max(0, -r.top / run));
  const zoom = Math.min(1, p / .35);
  stage.style.setProperty('--z', (4 - 3 * ease(zoom)).toFixed(3));
  stage.style.setProperty('--w', (.35 + .3 * ease(zoom)).toFixed(3));
  stage.style.setProperty('--a1', Math.max(0, 1 - p / .18).toFixed(3));
  stage.style.setProperty('--a2', Math.min(1, Math.max(0, (p - .2) / .12)).toFixed(3));
  const n = Math.round(Math.min(1, Math.max(0, (p - .3) / .55)) * TOTAL);
  if (n !== shown) {
    MARKS.forEach((m, i) => m.classList.toggle('on', i < n));
    tallyEl.textContent = n; shown = n;
  }
}

let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => { ticking = false; $('#top-bar').classList.toggle('solid', scrollY > innerHeight * .6); pinTick(); });
}, { passive: true });
addEventListener('resize', pinTick);

const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  e.target.querySelectorAll('[data-count]').forEach(c => countTo(c, +c.dataset.count));
  io.unobserve(e.target);
}), { threshold: 0, rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));

$('#share-btn')?.addEventListener('click', async e => {
  const data = { title: 'Pawikan Tracker', text: 'What may be killing the pawikan around Romblon, and how to help. Every line links to its source.', url: location.origin + location.pathname };
  try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); e.target.textContent = 'Link copied'; } } catch (_) {}
});

setupReport();
setupOrg();
rpc('pk_public').then(render).catch(err => {
  document.body.classList.remove('loading');
  $('#asof').textContent = 'Could not load the latest figures. Please refresh. (' + err.message + ')';
});
