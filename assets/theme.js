/* Goldn Sol Gallery: small, dependency-free behaviors. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;
  const say = (text) => { const live = $('#live'); if (live) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 60); } };

  /* Dialogs: [data-open="id"] opens, [data-close] or a click on the backdrop closes. */
  const open = (id) => { const d = document.getElementById(id); if (d && !d.open) d.showModal(); };
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener) { e.preventDefault(); open(opener.dataset.open); const field = $(`#${opener.dataset.open} [autofocus]`); if (field) field.focus(); return; }
    if (e.target.closest('[data-close]')) { e.target.closest('dialog').close(); return; }
    if (e.target.matches('dialog[open]')) e.target.close();
    $$('.menu-drop[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    $$('.menu-drop[open]').forEach((d) => { d.open = false; $('summary', d).focus(); });
  });

  /* Quantity steppers */
  document.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (!step) return;
    const input = $('input', step.parentElement);
    const next = Math.max(Number(input.min || 0), Number(input.value || 0) + Number(step.dataset.step));
    if (next === Number(input.value)) return;
    input.value = next;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* Card swatches */
  document.addEventListener('click', (e) => {
    const dot = e.target.closest('[data-swatch]');
    if (!dot) return;
    const card = dot.closest('[data-card]');
    $$('[data-swatch]', card).forEach((b) => b.setAttribute('aria-pressed', String(b === dot)));
    if (dot.dataset.url) $('[data-card-link]', card).href = dot.dataset.url;
    const image = $('.card__image', card);
    if (image && dot.dataset.image) { image.removeAttribute('srcset'); image.src = dot.dataset.image; card.classList.add('is-swatched'); }
    say(dot.getAttribute('aria-label'));
  });

  /* Bag */
  const bagRoot = () => $('[data-bag]');
  const refreshBag = (sections) => {
    const root = bagRoot();
    const html = root && sections && sections[root.dataset.sectionId];
    if (!html) return false;
    const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-bag]');
    const focusId = document.activeElement && document.activeElement.id;
    root.innerHTML = fresh.innerHTML;
    if (focusId && document.getElementById(focusId)) document.getElementById(focusId).focus();
    const count = fresh.dataset.count;
    $$('[data-bag-count]').forEach((n) => { n.textContent = count; });
    $$('[data-bag-label]').forEach((n) => n.setAttribute('aria-label', fresh.dataset.label));
    return true;
  };
  const post = (url, data) => fetch(`${url}.js`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) }).then(async (r) => { const json = await r.json(); if (!r.ok) throw new Error(json.description || json.message); return json; });
  const changeLine = (line, quantity) => {
    const root = bagRoot();
    root.classList.add('is-loading');
    return post(body.dataset.cartChange, { line, quantity, sections: [root.dataset.sectionId], sections_url: location.pathname })
      .then((cart) => { if (!refreshBag(cart.sections)) location.reload(); })
      .catch((err) => { const box = $('[data-cart-error]', root); if (box) { box.textContent = err.message; box.hidden = false; } })
      .finally(() => root.classList.remove('is-loading'));
  };
  document.addEventListener('change', (e) => {
    const line = e.target.closest('[data-bag] [data-line]');
    if (line && e.target.type === 'number') changeLine(Number(line.dataset.line), Number(e.target.value));
    if (e.target.matches('[data-note]')) post(body.dataset.cartUpdate, { note: e.target.value }).catch(() => {});
  });
  document.addEventListener('click', (e) => {
    const remove = e.target.closest('[data-bag] [data-remove]');
    if (!remove) return;
    e.preventDefault();
    changeLine(Number(remove.closest('[data-line]').dataset.line), 0);
  });

  /* Product page */
  class ProductForm extends HTMLElement {
    connectedCallback() {
      this.variants = JSON.parse($('[data-variants]', this).textContent);
      this.form = $('form[data-buy]', this);
      this.words = this.dataset;
      this.addEventListener('change', (e) => { if (e.target.matches('[data-option]')) this.update(); });
      this.form.addEventListener('submit', (e) => this.add(e));
      const bar = $('.sticky-buy', this);
      const button = $('[data-add]', this);
      if (bar && button && 'IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => bar.classList.toggle('is-visible', !entry.isIntersecting && entry.boundingClientRect.top < 0)).observe(button);
        $('button', bar).addEventListener('click', () => this.form.requestSubmit(button));
      }
      const track = $('.gallery', this);
      const count = $('[data-gallery-now]', this);
      if (track && count) track.addEventListener('scroll', () => { count.textContent = Math.round(track.scrollLeft / track.clientWidth) + 1; }, { passive: true });
      if ($('[data-required]', this) && $('[data-express]', this)) $('[data-express]', this).hidden = true;
      this.mark();
    }
    chosen() { return $$('[data-option]:checked', this).map((i) => i.value); }
    mark() {
      const now = this.chosen();
      $$('[data-option]', this).forEach((input) => {
        const at = Number(input.dataset.option);
        const ok = this.variants.some((v) => v.available && v.options[at] === input.value && v.options.every((o, i) => i === at || o === now[i]));
        input.classList.toggle('is-unavailable', !ok);
        $('[data-state]', input.nextElementSibling).textContent = ok ? '' : `, ${this.words.soldOut}`;
      });
      $$('[data-option-label]', this).forEach((n, i) => { n.textContent = now[i]; });
    }
    update() {
      const now = this.chosen();
      const variant = this.variants.find((v) => v.options.every((o, i) => o === now[i]));
      this.mark();
      const buttons = $$('[data-add], .sticky-buy button', this);
      buttons.forEach((b) => { b.disabled = !variant || !variant.available; $('[data-add-text]', b).textContent = !variant ? this.words.unavailable : variant.available ? this.words.add : this.words.soldOutTitle; });
      const express = $('[data-express]', this);
      // Express checkout may skip the extra choices, so pieces that need one go through the bag.
      if (express) express.hidden = !variant || !variant.available || !!$('[data-required]', this);
      if (!variant) return;
      $('[name=id]', this.form).value = variant.id;
      this.form.dispatchEvent(new Event('change', { bubbles: false }));
      $$('[data-price]', this).forEach((n) => { n.innerHTML = variant.price; });
      const url = new URL(location.href);
      url.searchParams.set('variant', variant.id);
      history.replaceState({}, '', url);
      if (variant.media) this.lead(variant.media);
    }
    lead(id) {
      const gallery = $('.gallery', this);
      const item = $(`[data-media="${id}"]`, gallery);
      if (!item) return;
      gallery.classList.add('has-lead');
      $$('.is-lead', gallery).forEach((n) => n.classList.remove('is-lead'));
      item.classList.add('is-lead');
      if (matchMedia('(max-width:759px)').matches) gallery.scrollTo({ left: item.offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    async add(e) {
      const missing = $$('[data-required]', this).find((g) => !$('input:checked', g) && !($('select', g) || {}).value);
      const error = $('[data-error]', this);
      error.hidden = true;
      if (missing) {
        e.preventDefault();
        error.textContent = missing.dataset.required;
        error.hidden = false;
        missing.scrollIntoView({ block: 'center' });
        $('input,select', missing).focus();
        return;
      }
      if (body.dataset.cartType !== 'drawer' || !bagRoot()) return;
      e.preventDefault();
      const button = $('[data-add]', this);
      const label = $('[data-add-text]', button);
      button.disabled = true;
      label.textContent = this.words.adding;
      const data = new FormData(this.form);
      data.append('sections', bagRoot().dataset.sectionId);
      data.append('sections_url', location.pathname);
      try {
        const response = await fetch(`${body.dataset.cartAdd}.js`, { method: 'POST', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: data });
        const json = await response.json();
        if (!response.ok) throw new Error(json.description || json.message);
        refreshBag(json.sections);
        open('bag');
        say(this.words.added);
      } catch (err) {
        error.textContent = err.message || this.words.error;
        error.hidden = false;
      } finally {
        button.disabled = false;
        label.textContent = this.words.add;
      }
    }
  }
  if (!customElements.get('product-form')) customElements.define('product-form', ProductForm);

  document.addEventListener('click', (e) => {
    const zoom = e.target.closest('[data-zoom]');
    if (!zoom) return;
    const box = $('#zoom');
    const image = $('img', box);
    image.src = zoom.dataset.zoom;
    image.alt = zoom.dataset.alt || '';
    box.showModal();
  });

  /* Collection filters and sorting, without a full page load */
  const swapResults = async (url) => {
    const root = $('[data-results]');
    if (!root) { location.href = url; return; }
    root.classList.add('is-loading');
    try {
      const target = new URL(url, location.href);
      const request = new URL(target);
      request.searchParams.set('section_id', root.dataset.sectionId);
      const html = await fetch(request).then((r) => { if (!r.ok) throw new Error(); return r.text(); });
      const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-results]');
      const wasOpen = $('#filters') && $('#filters').open;
      const focusId = document.activeElement && document.activeElement.id;
      const openGroups = $$('#filters details[open]').map((d) => d.id);
      root.innerHTML = fresh.innerHTML;
      history.replaceState({}, '', target);
      openGroups.forEach((id) => { const d = document.getElementById(id); if (d) d.open = true; });
      if (wasOpen) open('filters');
      if (focusId && document.getElementById(focusId)) document.getElementById(focusId).focus();
      say($('[data-count]', root).textContent.trim());
    } catch (err) { location.href = url; } finally { root.classList.remove('is-loading'); }
  };
  document.addEventListener('change', (e) => {
    const form = e.target.closest('form[data-facets]');
    if (!form) return;
    const params = new URLSearchParams();
    $$('form[data-facets]').forEach((f) => new FormData(f).forEach((value, key) => { if (value !== '' && !params.getAll(key).includes(value)) params.append(key, value); }));
    swapResults(`${location.pathname}?${params}`);
  });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-facet-link]');
    if (link) { e.preventDefault(); swapResults(link.href); }
  });

  /* Search suggestions */
  const field = $('[data-suggest]');
  if (field) {
    let timer;
    const box = $('#suggestions');
    field.addEventListener('input', () => {
      clearTimeout(timer);
      const q = field.value.trim();
      if (q.length < 2) { box.innerHTML = ''; return; }
      timer = setTimeout(async () => {
        const url = `${field.dataset.suggest}?q=${encodeURIComponent(q)}&resources[type]=product,page,article&resources[limit]=4&section_id=predictive-search`;
        const html = await fetch(url).then((r) => (r.ok ? r.text() : '')).catch(() => '');
        if (field.value.trim() !== q) return;
        const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('.search-suggest');
        box.innerHTML = fresh ? fresh.outerHTML : '';
      }, 220);
    });
  }

  /* Country and language pickers, copy and print */
  document.addEventListener('change', (e) => { if (e.target.matches('[data-submit]')) e.target.form.submit(); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-print]')) print(); });

  /* Parallax on the largest photos */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (['soft', 'medium'].includes(body.dataset.parallax) && 'IntersectionObserver' in window) {
    const near = new Set();
    let queued = false;
    const drift = () => {
      queued = false;
      near.forEach((frame) => {
        const photo = $('.media', frame);
        if (!photo) return;
        if (calm.matches) { photo.style.transform = ''; return; }
        const box = frame.getBoundingClientRect();
        const room = (photo.offsetHeight - box.height) / 2;
        const at = (box.top + box.height / 2 - innerHeight / 2) / ((innerHeight + box.height) / 2);
        photo.style.transform = `translate3d(0,${(-Math.max(-1, Math.min(1, at)) * room).toFixed(1)}px,0)`;
      });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(drift); } };
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => { near[isIntersecting ? 'add' : 'delete'](target); target.classList.toggle('is-drifting', isIntersecting); });
      queue();
    }, { rootMargin: '20% 0px' });
    const watch = (root) => $$('.hero__media,.feature__media,.article__media', root).forEach((n) => watcher.observe(n));
    watch(document);
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    calm.addEventListener('change', queue);
    document.addEventListener('shopify:section:load', (e) => watch(e.target));
  }

  /* Theme editor: open the bag when its section is selected */
  document.addEventListener('shopify:section:select', (e) => { if ($('#bag', e.target)) open('bag'); });
  document.addEventListener('shopify:section:deselect', (e) => { const bag = $('#bag', e.target); if (bag) bag.close(); });
})();
