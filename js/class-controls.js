'use strict';
// Dieselbe Bedienung für die Hauptkarte und die Einzelansicht im Register.
Atlas.classControls = function (host, change) {
  const api = Atlas.stats;
  const select = host.querySelector('select');
  const q = (s) => host.querySelector(s);
  const tools = document.createElement('div');
  tools.className = 'scale-tools';
  tools.innerHTML = `
 <div class="scale-actions">
 <label class="quantity">Klassen <select aria-label="Anzahl der Klassen"></select></label>
 <label class="keep"><input type="checkbox"> Grenzen fixieren</label>
 <button type="button" class="explain" aria-expanded="false" aria-label="Klassifizierung erklären" title="Klassifizierung erklären">i</button>
 </div>
 <div class="class-info" hidden></div>
 <div class="edit-cuts" hidden><div class="cut-title"></div><div class="thresholds"></div><div class="invalid" role="status"></div></div>
 <button type="button" class="reset-cuts">Zurücksetzen</button>`;
  host.append(tools);
  const count = q('.quantity select'),
    lock = q('.keep input'),
    help = q('.explain'),
    info = q('.class-info'),
    fields = q('.thresholds'),
    error = q('.invalid');
  let mode,
    state,
    previous,
    displayed = '';
  function reset() {
    Object.assign(state, api.defaults(mode));
    displayed = '';
    change();
  }
  q('.reset-cuts').onclick = reset;
  help.onclick = () => {
    info.hidden = !info.hidden;
    help.setAttribute('aria-expanded', String(!info.hidden));
  };
  function manualDefaults() {
    if (api.signedMode(mode)) return [0.5, 1, 2, 5].slice(0, (state.n - 1) / 2);
    return (mode === 'lead' ? api.leads : api.fixed)[state.n].slice();
  }
  select.addEventListener('change', () => {
    state.method = select.value;
    state.locked = null;
    if (api.presets[state.method]) state.n = 9;
    state.manual = null;
    if (state.method === 'custom') {
      const c = previous?.cuts || [],
        initial = manualDefaults();
      const suggested = c.map((v) => Number(v.toFixed(3)));
      state.manual =
        c.length === initial.length &&
        suggested.every((x, i) => (i ? x > suggested[i - 1] : previous.signed || x > 0))
          ? suggested
          : initial;
    }
    displayed = '';
    change();
  });
  count.onchange = () => {
    if (!state) return;
    state.n = Number(count.value);
    state.locked = null;
    if (state.method === 'custom') state.manual = manualDefaults();
    displayed = '';
    change();
  };
  lock.onchange = () => {
    if (!previous) return;
    if (lock.checked && error.textContent) {
      lock.checked = false;
      fields.querySelector('[aria-invalid=true]')?.focus();
      return;
    }
    state.locked = lock.checked ? previous.cuts.slice() : null;
    if (lock.checked) state.title = previous.title;
    change();
  };
  function edit() {
    const inputs = Array.from(fields.children);
    const nums = inputs.map((i) =>
      /^\d+(?:[.,]\d+)?$/.test(i.value.trim()) ? Number(i.value.trim().replace(',', '.')) : NaN,
    );
    const bad = nums.map(
      (x, i) =>
        !Number.isFinite(x) ||
        x > 100 ||
        x < 0 ||
        (!previous.signed && x === 0) ||
        (i && x <= nums[i - 1]),
    );
    inputs.forEach((v, i) => v.setAttribute('aria-invalid', String(!!bad[i])));
    error.textContent = bad.some(Boolean)
      ? 'Grenzen bis 100 aufsteigend eingeben. Die letzte gültige Einteilung bleibt aktiv.'
      : '';
    if (!bad.some(Boolean)) {
      state.manual = nums;
      change();
    }
  }
  function update(key, scale) {
    mode = key;
    state = api.config(mode);
    previous = scale;
    const signed = scale.signed,
      list = signed ? api.signedMethods : api.methods;
    const id = [key, state.n, state.method].join('/');
    if (displayed !== id) {
      displayed = id;
      select.replaceChildren(...Object.entries(list).map(([v, [text]]) => new Option(text, v)));
      select.value = state.method;
      count.replaceChildren(
        ...(signed ? [3, 5, 7, 9] : [3, 4, 5, 6, 7, 8, 9]).map((n) => new Option(n, n)),
      );
      count.value = String(state.n);
      q('.edit-cuts').hidden = !state.manual;
      fields.replaceChildren();
      error.textContent = '';
      if (state.manual) {
        q('.cut-title').textContent = signed
          ? 'Schwellen ± in Prozentpunkten'
          : key === 'lead'
            ? 'Grenzen in Prozentpunkten'
            : 'Grenzen in Prozent';
        state.manual.forEach((x, i) => {
          const input = document.createElement('input');
          input.type = 'text';
          input.inputMode = 'decimal';
          input.setAttribute('aria-label', 'Grenze ' + (i + 1));
          input.value = api.format(x, 10);
          input.oninput = edit;
          fields.append(input);
        });
      }
    }
    info.textContent =
      list[state.method][1] +
      (signed && api.presets[state.method]
        ? ' Werte innerhalb der kleinsten Schwelle erscheinen neutral.'
        : '') +
      (signed ? '' : ' Nullwerte und fehlende Angaben werden separat gezählt.') +
      ' „Grenzen fixieren“ erhält die aktuelle Skala beim Wechsel von Jahr, Partei oder Ebene.';
    lock.checked = scale.locked;
    select.disabled = scale.locked;
    count.disabled = scale.locked || !!api.presets[state.method];
    for (const field of fields.children) field.disabled = scale.locked;
    q('.reset-cuts').hidden =
      state.method === api.defaults(mode).method && state.n === api.defaults(mode).n && !scale.locked;
  }
  return update;
};
// Horizontale Balken zeigen absolute Gebietszahlen. Beide Jahre verwenden dasselbe Maximum.
Atlas.histogram = function (root, scale, series, unit) {
  const create = (tag, css, text) => {
    const el = document.createElement(tag);
    el.className = css;
    if (text != null) el.textContent = text;
    return el;
  };
  const panel = create('div', 'distribution');
  const paired = series.length === 2;
  const counts = series.map(({ values }) => {
    const a = Array(scale.colors.length + 2).fill(0);
    for (const v of values) a[scale.classify(v) + 2]++;
    return a;
  });
  const max = Math.max(1, ...counts.flat());
  const head = create('div', 'hist-header');
  const title = scale.locked ? 'Fixiert · ' + Atlas.stats.config(scale.mode).title : scale.title;
  head.append(create('span', '', title + ' · ' + unit));
  head.append(create('span', '', paired ? series.map((s) => s.name).join(' → ') : 'Gebiete'));
  panel.append(head);
  function row(i, label, color) {
    const el = create('div', 'hist-row');
    const chip = create('i', 'hist-chip');
    chip.style.backgroundColor = color;
    const bars = create('div', 'hist-bars'),
      numbers = create('div', 'hist-values');
    el.append(chip, create('span', 'hist-text', label), bars, numbers);
    const spoken = [];
    series.forEach(({ name }, j) => {
      const n = counts[j][i + 2];
      const track = create('div', 'hist-track'),
        bar = create('div', 'hist-bar');
      bar.style.width = (100 * n) / max + '%';
      track.append(bar);
      bars.append(track);
      const cell = create('span', 'hist-n', String(n));
      cell.setAttribute('aria-label', (name ? name + ' · ' : '') + n + ' Gebiete');
      numbers.append(cell);
      spoken.push((name ? name + ' · ' : '') + n + ' Gebiete');
    });
    el.title = label + ' · ' + spoken.join(' / ');
    el.dataset.bin = i;
    panel.append(el);
  }
  if (counts.some((a) => a[1])) row(-1, scale.mode === 'lead' ? 'Gleichstand' : '0', zero);
  scale.text.forEach((label, i) => row(i, label, scale.colors[i]));
  if (counts.some((a) => a[0])) row(-2, 'Keine Angabe', missing);
  root.append(panel);
  if (!scale.locked && scale.colors.length < Atlas.stats.config(scale.mode).n)
    root.append(
      create('p', 'few-classes', 'Bei dieser Verteilung sind weniger Klassen unterscheidbar.'),
    );
};
