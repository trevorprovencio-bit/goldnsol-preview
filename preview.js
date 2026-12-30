/* Stands in for Shopify's server so the design can be clicked through. Nothing here sends data anywhere. */
(() => {
  const D = window.PREVIEW, KEY = 'gs-preview-bag', money = (c) => '$' + (c / 100).toFixed(2), short = (c) => money(c).replace('.00', '');
  let memory = [];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return memory; } };
  const write = (b) => { memory = b; try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} };
  const find = (id) => { for (const p of D.cat) for (const v of p.v) if (String(v[0]) === String(id)) return { p, v }; };
  const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
  const el = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  const count = () => read().reduce((n, l) => n + l.q, 0);
  const label = () => `Bag, ${count()} ${count() === 1 ? 'item' : 'items'}`;
  const inner = (place) => {
    const bag = read().map((l) => ({ ...l, ...find(l.id) })).filter((l) => l.p);
    if (!bag.length) return D.shell[place + 'empty'];
    const doc = parse(D.shell[place + 'full']), model = doc.querySelector('[data-line]'), home = model.parentNode, end = model.nextSibling;
    model.remove();
    let total = 0;
    bag.forEach((l, i) => {
      const n = model.cloneNode(true), price = l.v[2] * l.q; total += price;
      n.dataset.line = i + 1;
      n.querySelectorAll('a[href^="product-"]').forEach((a) => { a.href = `product-${l.p.h}.html`; });
      n.querySelector('.line__title').textContent = l.p.t;
      n.querySelector('.price').textContent = money(price);
      const im = n.querySelector('img'); if (im) im.src = l.v[4] || l.p.i;
      const meta = n.querySelector('.line__meta'); meta.textContent = '';
      if (!l.p.d) l.p.o.forEach((o, k) => meta.append(el('p', `${o.trim()}: ${l.v[1][k]}`)));
      Object.entries(l.props || {}).forEach(([k, v]) => meta.append(el('p', `${k}: ${v}`)));
      const input = n.querySelector('input'); input.setAttribute('value', l.q);
      n.querySelector('[data-remove]').setAttribute('aria-label', `Remove ${l.p.t}`);
      home.insertBefore(n, end);
    });
    doc.querySelector('.bag-total .price').textContent = money(total) + ' USD';
    const meter = doc.querySelector('.ship-meter'), fill = doc.querySelector('.ship-meter__fill');
    if (meter) { fill.style.width = Math.min(100, total * 100 / D.threshold) + '%'; meter.firstChild.textContent = total >= D.threshold ? 'Your order gets free U.S. shipping.' : `You’re ${short(D.threshold - total)} away from free U.S. shipping.`; }
    return doc.body.innerHTML;
  };
  const form = () => document.querySelector('[data-bag]');
  const place = (f) => (f.closest('dialog') ? 'drawer' : 'page');
  const section = (id) => { const f = [...document.querySelectorAll('[data-bag]')].find((x) => x.dataset.sectionId === id) || form(); const n = f.cloneNode(false); n.dataset.count = count(); n.dataset.label = label(); n.innerHTML = inner(place(f)); if (place(f) === 'page') n.className = count() ? 'cart-page' : ''; return n.outerHTML; };
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  const page = (h) => new Response(h, { headers: { 'Content-Type': 'text/html' } });
  const words = (p) => `${p.t} ${p.y} ${[].concat(p.g).join(' ')} ${p.v.map((v) => v[1].join(' ')).join(' ')}`.toLowerCase();
  const match = (q) => { const t = q.toLowerCase().split(/\s+/).filter(Boolean); return D.cat.filter((p) => t.every((w) => words(p).includes(w))); };
  const bySlug = (card) => { const a = card.querySelector('a[href*="product-"]'); return a && D.cat.find((p) => a.getAttribute('href').endsWith(`product-${p.h}.html`)); };
  const low = (p) => { const a = p.v.filter((v) => v[3]); return Math.min(...(a.length ? a : p.v).map((v) => v[2])); };
  const like = (a, b) => { const c = (s) => s.toLowerCase().replace(/gold fill(ed)?$|^gold$/, 'gold filled').trim(); return c(a) === c(b); };
  const filterPage = (doc, params) => {
    const grid = doc.querySelector('[data-results] .grid'); if (!grid) return;
    let cards = [...grid.children].map((c) => ({ c, p: bySlug(c) })).filter((x) => x.p);
    const q = params.get('q'); if (q !== null) { const hit = match(q); cards = cards.filter((x) => hit.includes(x.p)); }
    const min = params.get('filter.v.price.gte'), max = params.get('filter.v.price.lte'), stock = params.get('filter.v.availability');
    const stones = params.getAll('filter.v.option.gemstone'), metals = params.getAll('filter.v.option.material');
    cards = cards.filter(({ p }) => p.v.some((v) => (!stock || v[3]) && (!min || v[2] >= min * 100) && (!max || v[2] <= max * 100) && (!stones.length || v[1].some((o) => stones.some((s) => like(o, s)))) && (!metals.length || v[1].some((o) => metals.some((s) => like(o, s))))));
    const sort = params.get('sort_by');
    if (/^price/.test(sort || '')) cards.sort((a, b) => (low(a.p) - low(b.p)) * (sort === 'price-descending' ? -1 : 1));
    if (sort === 'created-descending') cards.reverse();
    grid.replaceChildren(...cards.map((x) => x.c));
    if (!cards.length) { const n = el('p', q ? `No pieces found for “${q}”. Try a stone, a color or a type of jewelry.` : 'Nothing matches those filters.'); n.className = 'lede'; n.style.gridColumn = '1/-1'; grid.append(n); }
    doc.querySelectorAll('.pagination').forEach((n) => n.remove());
    const c = doc.querySelector('[data-count]'); if (c) c.textContent = `${cards.length} ${cards.length === 1 ? 'piece' : 'pieces'}`;
    doc.querySelectorAll('form[data-facets] input').forEach((i) => { if (i.type === 'checkbox') i.toggleAttribute('checked', params.getAll(i.name).includes(i.value)); else if (params.has(i.name)) i.setAttribute('value', params.get(i.name)); });
    doc.querySelectorAll('select[name=sort_by] option').forEach((o) => o.toggleAttribute('selected', o.value === sort));
  };
  const real = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(input.url || input, location.href), path = url.pathname;
    if (path.endsWith('/cart/add.js')) {
      const f = init.body, props = {}; f.forEach((v, k) => { const m = /^properties\[(.+)\]$/.exec(k); if (m && v) props[m[1]] = v; });
      const bag = read(), id = f.get('id'), same = bag.find((l) => String(l.id) === id && JSON.stringify(l.props) === JSON.stringify(props)), q = Number(f.get('quantity')) || 1;
      if (same) same.q += q; else bag.unshift({ id, q, props });
      write(bag); return json({ sections: { [f.get('sections')]: section(f.get('sections')) } });
    }
    if (path.endsWith('/cart/change.js')) { const b = JSON.parse(init.body), bag = read(); if (b.quantity > 0) bag[b.line - 1].q = b.quantity; else bag.splice(b.line - 1, 1); write(bag); return json({ sections: { [b.sections[0]]: section(b.sections[0]) } }); }
    if (path.endsWith('/cart/update.js')) return json({});
    if (path.endsWith('/preview-suggest')) {
      const q = url.searchParams.get('q'), hits = match(q).slice(0, 4), box = document.createElement('div'); box.className = 'search-suggest';
      if (!hits.length) box.append(el('p', `No pieces found for “${q}”.`));
      else { const g = document.createElement('div'); g.className = 'grid'; hits.forEach((p) => { const a = document.createElement('a'); a.href = `product-${p.h}.html`; a.style.textDecoration = 'none'; const fr = document.createElement('span'); fr.className = 'frame card__frame'; const im = new Image(); im.src = p.i; im.alt = ''; im.className = 'media'; im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover'; fr.append(im); const t = el('span', p.t); t.className = 'card__title'; t.style.cssText = 'display:block;padding-top:12px'; a.append(fr, t, el('span', 'From ' + short(low(p)))); g.append(a); }); box.append(g); }
      return page(box.outerHTML);
    }
    if (url.searchParams.has('section_id')) { const doc = parse(await (await real(path)).text()); filterPage(doc, url.searchParams); return page('<!doctype html>' + doc.documentElement.outerHTML); }
    return real(input, init);
  };
  const note = (text) => { let n = document.getElementById('preview-note'); if (!n) { n = el('div', ''); n.id = 'preview-note'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:999;max-width:min(92vw,460px);padding:14px 20px;background:#f3eee4;color:#1c1a17;border:1px solid #1c1a17;font:16px/1.4 "Hanken Grotesk",sans-serif'; } (document.querySelector('dialog[open]') || document.body).append(n); n.textContent = text; n.hidden = false; clearTimeout(note.t); note.t = setTimeout(() => { n.hidden = true; }, 4000); };
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('.search-form') || f.matches('[data-buy]')) return;
    e.preventDefault();
    if (!f.matches('[data-facets]')) note(f.matches('[data-bag]') ? 'This is a design preview, so checkout is turned off.' : 'This is a design preview, so nothing was sent.');
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#"], .shopify-payment-button button'); if (!a || a.matches('[data-remove],[data-facet-link]')) return;
    e.preventDefault(); note('This part isn’t connected in the design preview.');
  });
  document.querySelectorAll('[data-bag]').forEach((f) => { f.innerHTML = inner(place(f)); f.dataset.count = count(); f.dataset.label = label(); if (place(f) === 'page') f.className = count() ? 'cart-page' : ''; });
  document.querySelectorAll('[data-bag-count]').forEach((n) => { n.textContent = count(); });
  document.querySelectorAll('[data-bag-label]').forEach((n) => n.setAttribute('aria-label', label()));
  const here = new URLSearchParams(location.search);
  if (/search(\.html)?$/.test(location.pathname)) { filterPage(document, here); if (here.get('q')) document.querySelectorAll('#q,.page-head input[name=q]').forEach((i) => { i.value = here.get('q'); }); }
  else if ([...here.keys()].some((k) => /^filter|sort_by/.test(k))) filterPage(document, here);
})();
