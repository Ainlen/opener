'use strict';
/* Food search: built-in staples plus the Open Food Facts database (openfoodfacts.org). */

const food = { q: '', results: null, loading: false, error: '', sel: null, token: 0 };
const OFF = 'https://world.openfoodfacts.org';
const OFF_FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity';
const canScan = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;

function cleanBrand(b) {
  const first = Array.isArray(b) ? b[0] : String(b || '').split(',')[0];
  return String(first || '').replace(/^[a-z]{2}:/, '').trim();
}
const r1 = n => Math.round(n * 10) / 10;

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

// Full nutrition for one product. Returns null when the barcode is unknown.
async function offProduct(code) {
  const d = await getJson(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`);
  if (d.status !== 1 || !d.product) return null;
  const p = d.product, n = p.nutriments || {};
  let kcal = n['energy-kcal_100g'];
  if (kcal == null && n.energy_100g != null) kcal = n.energy_100g / 4.184;
  const item = { name: p.product_name || 'Unnamed product', brand: cleanBrand(p.brands), code: p.code };
  if (kcal == null) return { ...item, missing: true };
  const serving = parseFloat(p.serving_quantity);
  return { ...item, kcal: r1(+kcal), p: r1(+n.proteins_100g || 0), c: r1(+n.carbohydrates_100g || 0), f: r1(+n.fat_100g || 0),
    serving: serving > 0 && serving < 2000 ? Math.round(serving) : 100, label: serving > 0 ? '1 serving' : '' };
}

async function offSearch(q) {
  const toItems = list => list.filter(h => h.product_name && h.code).map(h => ({ name: h.product_name, brand: cleanBrand(h.brands), code: h.code }));
  try {
    const d = await getJson(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=20&langs=en&fields=code,product_name,brands`);
    return toItems(d.hits || []);
  } catch {
    // The older search endpoint is slower and sometimes overloaded, so it is only the fallback.
    const d = await getJson(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands`);
    return toItems(d.products || []);
  }
}

async function foodSearch(q) {
  q = q.trim();
  const token = ++food.token;
  Object.assign(food, { q, sel: null, error: '', results: null, loading: false });
  if (q.length < 2) { render(); return; }
  if (/^\d{8,14}$/.test(q)) {
    food.loading = true; render();
    try {
      const item = await offProduct(q);
      if (token !== food.token) return;
      if (!item) food.error = 'No product found for that barcode.';
      else if (item.missing) food.error = `"${item.name}" has no nutrition data in the database. Enter the calories by hand below.`;
      else food.sel = item;
    } catch { if (token === food.token) food.error = 'Could not reach the food database. Check your connection and try again.'; }
    if (token === food.token) { food.loading = false; render(); }
    return;
  }
  const words = q.toLowerCase().split(/\s+/);
  food.results = FOODS.filter(f => words.every(w => f.name.toLowerCase().includes(w)));
  food.loading = true; render();
  try {
    const remote = await offSearch(q);
    if (token !== food.token) return;
    food.results = food.results.concat(remote);
  } catch { if (token === food.token) food.error = 'Could not reach the online food database, so only built-in foods are shown.'; }
  if (token === food.token) { food.loading = false; render(); }
}

function foodAmounts(sel, grams) {
  const k = (parseFloat(grams) || 0) / 100;
  return { kcal: Math.round(sel.kcal * k), p: Math.round(sel.p * k), c: Math.round(sel.c * k), f: Math.round(sel.f * k) };
}
const previewText = a => `<b>${a.kcal} kcal</b><span>P ${a.p} g · C ${a.c} g · F ${a.f} g</span>`;

function foodPanel() {
  if (food.sel) {
    const s = food.sel;
    return `<div class="foodsel"><h3>${esc(s.name)}</h3>
      <p class="muted small">${s.brand ? esc(s.brand) + ' · ' : ''}per 100 g: ${s.kcal} kcal · P ${s.p} · C ${s.c} · F ${s.f}</p>
      <form data-form="addFood"><div class="split">
        <label>Amount (g or ml)<input name="grams" type="number" inputmode="decimal" min="1" max="5000" step="any" required value="${s.serving}" data-input="foodGrams"></label>
        <div class="preview" id="foodPreview">${previewText(foodAmounts(s, s.serving))}</div></div>
        ${s.label ? `<p class="muted small">${esc(s.label)} ≈ ${s.serving} g</p>` : ''}
        <div class="row"><button type="button" class="btn" data-action="clearFood">Back</button><button class="btn primary grow">Add to log</button></div></form></div>`;
  }
  const list = food.results ? (food.results.length
    ? `<ul class="plain results">${food.results.map((r, i) => `<li><button class="result" data-action="pickFood" data-i="${i}"><span>${esc(r.name)}<small class="muted">${r.local ? `${r.kcal} kcal per 100 g` : esc(r.brand || 'Open Food Facts')}</small></span><span aria-hidden="true">+</span></button></li>`).join('')}</ul>`
    : (food.loading ? '' : '<p class="muted">No foods found. Try a different word, or enter the calories by hand.</p>')) : '';
  return `<form data-form="foodSearch" class="foodform"><label>Search foods or type a barcode
      <div class="row"><input name="q" type="search" enterkeyhint="search" placeholder="e.g. banana, greek yogurt" maxlength="80" value="${esc(food.q)}" required>
      <button class="btn primary">Search</button>${canScan() ? '<button type="button" class="btn" data-action="scanFood" aria-label="Scan a barcode">Scan</button>' : ''}</div></label></form>
    ${food.loading ? '<p class="muted" role="status">Searching…</p>' : ''}${food.error ? `<p class="error small">${esc(food.error)}</p>` : ''}${list}
    ${food.results?.some(r => !r.local) ? '<p class="muted small">Product data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (ODbL). Entries are crowd-sourced, so double-check anything that looks off.</p>' : ''}`;
}

Object.assign(actions, {
  clearFood: () => { food.sel = null; },
  pickFood: d => {
    const item = food.results[d.i];
    if (item.local) { food.sel = item; return; }
    const token = ++food.token;
    toast('Loading nutrition…');
    offProduct(item.code).then(full => {
      if (token !== food.token) return;
      if (!full || full.missing) return toast('That product has no nutrition data. Pick another or enter it by hand.');
      food.sel = full; render();
    }).catch(() => toast('Could not load that product. Try again.'));
    return false;
  },
  scanFood: () => { scanBarcode(); return false; },
});

view.addEventListener('submit', ev => {
  const form = ev.target;
  if (form.dataset.form === 'foodSearch') foodSearch(form.elements.q.value);
  else if (form.dataset.form === 'addFood' && food.sel) {
    const grams = parseFloat(form.elements.grams.value);
    if (!(grams > 0 && grams <= 5000)) return toast('Enter an amount in grams.');
    const s = food.sel;
    (S.foodLog[mealDate()] ||= []).push({ id: uid(), name: `${s.name}${s.brand ? ` (${s.brand})` : ''}, ${Math.round(grams)} g`.slice(0, 90), ...foodAmounts(s, grams) });
    Object.assign(food, { sel: null, results: null, q: '', error: '' });
    save(); render(); toast('Added to your log');
  }
});

view.addEventListener('input', ev => {
  if (ev.target.dataset.input === 'foodGrams' && food.sel) $('#foodPreview').innerHTML = previewText(foodAmounts(food.sel, ev.target.value));
});

// Camera barcode scanning, only offered in browsers with the BarcodeDetector API (e.g. Chrome on Android).
async function scanBarcode() {
  const box = $('#scanner');
  let stream, timer;
  const stop = () => { clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); box.hidden = true; box.innerHTML = ''; };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  } catch { return toast('Camera access was blocked. Type the barcode number instead.'); }
  box.innerHTML = '<video playsinline muted></video><p>Point the camera at a barcode</p><button class="btn">Cancel</button>';
  box.hidden = false;
  const video = $('video', box);
  video.srcObject = stream;
  $('button', box).onclick = stop;
  try {
    await video.play();
    const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    timer = setInterval(async () => {
      try {
        const codes = await detector.detect(video);
        if (codes.length) { stop(); foodSearch(codes[0].rawValue); }
      } catch { /* frame not ready yet */ }
    }, 300);
  } catch { stop(); toast('Barcode scanning is not available here. Type the number instead.'); }
}
