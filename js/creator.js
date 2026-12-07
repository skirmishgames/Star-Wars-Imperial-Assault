import { h, toast, stepper, FACTIONS } from './ui.js?v=8dc7fd63f5';
import { cards, newId, queue, exportBackup, importBackup } from './store.js?v=8dc7fd63f5';
import { renderTrimmed, TEMPLATES } from './render.js?v=8dc7fd63f5';
import { SYMBOL_BUTTONS, SYMBOLS } from './markup.js?v=8dc7fd63f5';

const KINDS = {
  deployment: 'Deployment card',
  upgrade: 'Skirmish upgrade',
  command: 'Command card',
};

function defaults(kind) {
  if (kind === 'command') {
    return { kind, name: 'Hold the Line', restriction: 'Trooper', cost: 1, limit: 2, fontSize: 30,
      text: 'Use while defending.\nApply +1<block> to the defense results. If you are adjacent to another friendly <trait>Trooper</trait>, apply +1<evade> instead.' };
  }
  if (kind === 'upgrade') {
    return { kind, name: 'Field Rations', faction: 'neutral', elite: false, cost: 1, traits: 'Skirmish Upgrade', attachment: false, fontSize: 32,
      text: '<b>Supply Drop:</b> At the start of each round, choose 1 friendly figure. That figure recovers 1<damage>.' };
  }
  return { kind: 'deployment', name: 'Sentinel Trooper', unique: false, subtitle: '', traits: 'Trooper - Guardian', faction: 'imperial',
    elite: true, groupSize: 3, cost: 8, reinforce: 3, health: 5, speed: 4, defBlack: 1, defWhite: 0, attackType: 'ranged',
    atk_blue: 1, atk_green: 1, atk_red: 0, atk_yellow: 0, attachment: false, fontSize: 32,
    boxes: ['<surge>: +1<damage>', '<surge>: Pierce 1', '+1 Accuracy', ''],
    text: '<b>Hold Position:</b> While defending, if you have not moved during this round, apply +1<block> to the defense results.\n<b>Close Ranks:</b> While attacking, if you are adjacent to another friendly <trait>Trooper</trait>, you may reroll 1 attack die.' };
}

export async function creatorView(app, id) {
  if (id) {
    const card = await cards.get(id);
    if (card) return editView(app, card);
    location.hash = '#create';
    return;
  }
  listView(app);
}

async function newCard(kind) {
  const c = { id: newId(), ...defaults(kind) };
  await cards.put(c);
  location.hash = '#create/' + c.id;
}

async function listView(app) {
  const grid = h('div', { class: 'my-cards' });
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { const n = await importBackup(await f.text()); toast(`Imported ${n} card${n === 1 ? '' : 's'}`); listView(app); }
    catch (err) { toast('That file could not be read: ' + err.message); }
  } });

  app.replaceChildren(
    h('section', { class: 'panel' },
      h('div', { class: 'eyebrow' }, 'Card creator'),
      h('h1', {}, 'Create your own cards'),
      h('p', { class: 'muted' }, 'Make deployment cards, skirmish upgrades and command cards with your own art and text. Cards save in this browser as you type.'),
      h('div', { class: 'row' },
        Object.entries(KINDS).map(([k, l]) => h('button', { type: 'button', class: 'btn primary', onclick: () => newCard(k) }, '+ ' + l)))),
    h('section', { class: 'panel' },
      h('div', { class: 'panel-head' }, h('h2', {}, 'My cards'),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn small', onclick: async () => {
            const blob = new Blob([await exportBackup()], { type: 'application/json' });
            download(blob, `imperial-assault-custom-cards-${new Date().toISOString().slice(0, 10)}.json`);
          } }, 'Export backup'),
          h('button', { type: 'button', class: 'btn small', onclick: () => fileIn.click() }, 'Import backup'), fileIn)),
      grid));

  const list = await cards.all();
  if (!list.length) {
    grid.replaceChildren(h('p', { class: 'empty', style: 'grid-column:1/-1' }, 'No custom cards yet.'));
    return;
  }
  grid.replaceChildren(...list.map((c) => {
    const holder = h('div', { style: 'aspect-ratio:56/87;background:#111' });
    renderTrimmed(c, 0.3).then((cv) => holder.replaceWith(cv)).catch(() => {});
    return h('button', { type: 'button', class: 'my-card', onclick: () => { location.hash = '#create/' + c.id; } },
      holder, h('b', {}, c.name || 'Untitled'), h('span', { class: 'muted small' }, KINDS[c.kind]));
  }));
}

function download(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function readImage(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        // Keep stored art to a sensible size.
        const max = 1600;
        const s = Math.min(1, max / Math.max(im.width, im.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * s);
        cv.height = Math.round(im.height * s);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        res(cv.toDataURL('image/jpeg', 0.9));
      };
      im.onerror = () => rej(new Error('Not an image'));
      im.src = r.result;
    };
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}

function editView(app, card) {
  const t = TEMPLATES[card.kind];
  const preview = h('canvas', { class: card.kind === 'command' ? 'mini' : '', width: t.trim.w, height: t.trim.h, 'aria-label': 'Card preview' });
  let lastTagField = null;
  let saveTimer = null;
  let rendering = false;
  let again = false;

  async function redraw() {
    if (rendering) { again = true; return; }
    rendering = true;
    try {
      const cv = await renderTrimmed(card, 1);
      preview.width = cv.width;
      preview.height = cv.height;
      preview.getContext('2d').drawImage(cv, 0, 0);
    } catch (e) { console.error(e); }
    rendering = false;
    if (again) { again = false; redraw(); }
  }
  function changed() {
    redraw();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => cards.put(card), 500);
  }

  const bind = (key, type = 'text') => (e) => {
    const el = e.target;
    card[key] = type === 'number' ? (el.value === '' ? '' : Number(el.value)) : type === 'check' ? el.checked : el.value;
    changed();
  };
  const field = (label, key, opts = {}) => {
    const type = opts.type || 'text';
    let input;
    if (type === 'textarea') {
      input = h('textarea', { rows: opts.rows || 6, oninput: bind(key), onfocus: (e) => { lastTagField = e.target; } });
      input.value = card[key] ?? '';
    } else if (type === 'select') {
      input = h('select', { onchange: bind(key) }, opts.options.map(([v, l]) => h('option', { value: v, selected: String(card[key]) === String(v) }, l)));
    } else if (type === 'check') {
      return h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: !!card[key], onchange: bind(key, 'check') }), label);
    } else {
      input = h('input', { type, value: card[key] ?? '', min: opts.min, max: opts.max, step: opts.step, inputmode: type === 'number' ? 'numeric' : null,
        oninput: bind(key, type), onfocus: opts.tags ? (e) => { lastTagField = e.target; } : null });
    }
    return h('label', { class: 'field' }, h('span', {}, label), input);
  };

  const insertTag = (tag) => {
    const el = lastTagField;
    if (!el) { toast('Tap into a text box first'); return; }
    const s = el.selectionStart ?? el.value.length;
    const e2 = el.selectionEnd ?? s;
    el.value = el.value.slice(0, s) + tag + el.value.slice(e2);
    el.focus();
    el.selectionStart = el.selectionEnd = s + tag.length;
    el.dispatchEvent(new Event('input'));
  };
  const symBar = h('div', { class: 'sym-bar' },
    SYMBOL_BUTTONS.map(([k, l]) => h('button', { type: 'button', title: l, 'aria-label': l, onmousedown: (e) => e.preventDefault(), onclick: () => insertTag(`<${k}>`) }, SYMBOLS[k])),
    [['<b></b>', 'Bold'], ['<i></i>', 'Italic'], ['<trait></trait>', 'Trait'], ['<bar>', 'Line']].map(([tag, l]) =>
      h('button', { type: 'button', class: 'txt', onmousedown: (e) => e.preventDefault(), onclick: () => {
        const el = lastTagField;
        if (el && tag.includes('></') && el.selectionStart !== el.selectionEnd) {
          const [open, close] = tag.split('><').map((x, i) => (i ? '<' + x : x + '>'));
          const s = el.selectionStart, e2 = el.selectionEnd;
          el.value = el.value.slice(0, s) + open + el.value.slice(s, e2) + close + el.value.slice(e2);
          el.dispatchEvent(new Event('input'));
        } else insertTag(tag);
      } }, l)));

  const help = h('details', { class: 'help small' }, h('summary', {}, 'Text codes'),
    h('p', {}, 'Use the buttons, or type codes in angle brackets: ', h('code', {}, '<surge>'), ' ', h('code', {}, '<damage>'), ' ', h('code', {}, '<block>'), ' ', h('code', {}, '<evade>'), ' ', h('code', {}, '<action>'), '. Bold with ', h('code', {}, '<b>Name:</b>'), ', traits with ', h('code', {}, '<trait>Trooper</trait>'), '. Dice: ', h('code', {}, '<dice-red>'), ', ', h('code', {}, '<dice-blue>'), ' and so on. Start a new paragraph with a new line.'),
    h('p', {}, 'The codes match the Imperial Card Creator Suite, so text copies between the two.'));

  // Art controls
  const art = () => card.art || (card.art = { data: null, x: 0, y: 0, scale: 1 });
  const artFile = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = await readImage(f);
      card.art = { data, x: 0, y: 0, scale: 1 };
      scale.value = 1;
      changed();
    } catch { toast('That picture could not be opened'); }
  } });
  const scale = h('input', { type: 'range', min: 0.3, max: 4, step: 0.01, value: card.art?.scale || 1, 'aria-label': 'Picture size',
    oninput: (e) => { art().scale = Number(e.target.value); changed(); } });

  // Drag the picture on the preview.
  let drag = null;
  preview.style.touchAction = 'none';
  preview.addEventListener('pointerdown', (e) => {
    if (!card.art?.data) return;
    drag = { x: e.clientX, y: e.clientY, ax: card.art.x || 0, ay: card.art.y || 0 };
    preview.setPointerCapture(e.pointerId);
  });
  preview.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = t.trim.w / preview.getBoundingClientRect().width;
    card.art.x = Math.round(drag.ax + (e.clientX - drag.x) * k);
    card.art.y = Math.round(drag.ay + (e.clientY - drag.y) * k);
    redraw();
  });
  const endDrag = () => { if (drag) { drag = null; changed(); } };
  preview.addEventListener('pointerup', endDrag);
  preview.addEventListener('pointercancel', endDrag);

  const factionOpts = [...FACTIONS.map(([v, l]) => [v, l]), ['republic', 'Republic'], ['separatist', 'Separatist']];
  const numbers = (pairs) => h('div', { class: 'cols' }, pairs.map(([l, k, min, max]) => field(l, k, { type: 'number', min, max })));

  let form;
  if (card.kind === 'command') {
    form = [
      field('Name', 'name'),
      field('Restriction', 'restriction', { tags: true }),
      numbers([['Cost', 'cost', 0, 15], ['Limit', 'limit', 1, 3], ['Text size', 'fontSize', 16, 44]]),
      symBar, field('Card text', 'text', { type: 'textarea', rows: 7 }), help,
    ];
  } else if (card.kind === 'upgrade') {
    form = [
      field('Name', 'name'),
      h('div', { class: 'cols' }, field('Faction', 'faction', { type: 'select', options: factionOpts }), field('Cost', 'cost', { type: 'number', min: -40, max: 40 })),
      field('Card type line', 'traits'),
      h('div', { class: 'row' }, field('Red (elite) frame', 'elite', { type: 'check' }), field('Attachment banner', 'attachment', { type: 'check' })),
      symBar, field('Card text', 'text', { type: 'textarea', rows: 7 }), field('Text size', 'fontSize', { type: 'number', min: 16, max: 44 }), help,
    ];
  } else {
    const boxes = card.boxes || (card.boxes = []);
    while (boxes.length < 8) boxes.push('');
    const boxInputs = boxes.map((b, i) => {
      const inp = h('input', { type: 'text', value: b, 'aria-label': `Ability box ${i + 1}`, onfocus: (e) => { lastTagField = e.target; },
        oninput: (e) => { boxes[i] = e.target.value; changed(); } });
      return inp;
    });
    form = [
      h('div', { class: 'cols' }, field('Name', 'name'), field('Subtitle', 'subtitle')),
      h('div', { class: 'row' }, field('Unique', 'unique', { type: 'check' }), field('Elite (red)', 'elite', { type: 'check' }), field('Attachment banner', 'attachment', { type: 'check' })),
      h('div', { class: 'cols' }, field('Faction', 'faction', { type: 'select', options: factionOpts }), field('Traits', 'traits')),
      numbers([['Deploy cost', 'cost', -40, 40], ['Group size', 'groupSize', 0, 5], ['Reinforce', 'reinforce', 0, 40], ['Health', 'health', 0, 40], ['Speed', 'speed', 0, 20]]),
      h('div', { class: 'cols' },
        field('Attack', 'attackType', { type: 'select', options: [['ranged', 'Ranged'], ['melee', 'Melee'], ['none', 'None']] }),
        field('Blue', 'atk_blue', { type: 'number', min: 0, max: 4 }), field('Green', 'atk_green', { type: 'number', min: 0, max: 4 }),
        field('Red', 'atk_red', { type: 'number', min: 0, max: 4 }), field('Yellow', 'atk_yellow', { type: 'number', min: 0, max: 4 })),
      numbers([['Black defence', 'defBlack', 0, 3], ['White defence', 'defWhite', 0, 3]]),
      h('div', { class: 'field' }, h('span', {}, 'Ability boxes (up to 8, filled from the bottom)'), h('div', { class: 'cols' }, boxInputs)),
      symBar, field('Abilities', 'text', { type: 'textarea', rows: 7 }), field('Text size', 'fontSize', { type: 'number', min: 16, max: 44 }), help,
    ];
  }

  const qtyBox = h('div', { class: 'row' });
  const drawQty = () => qtyBox.replaceChildren(h('span', { class: 'small muted' }, 'In print queue'),
    stepper(() => queue.qty('custom', card.id), (v) => { cards.put(card); queue.set('custom', card.id, v); }));
  drawQty();

  app.replaceChildren(
    h('div', { class: 'row', style: 'margin-bottom:10px' }, h('a', { class: 'btn small', href: '#create' }, '← My cards'),
      h('span', { class: 'muted small' }, KINDS[card.kind])),
    h('div', { class: 'creator' },
      h('section', { class: 'panel form' }, h('h1', {}, card.name || 'Untitled'), ...form),
      h('section', { class: 'panel preview-wrap' },
        preview,
        h('div', { class: 'art-tools' },
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: () => artFile.click() }, card.art?.data ? 'Change picture' : 'Add picture'),
            h('button', { type: 'button', class: 'btn small', onclick: () => { card.art = null; changed(); } }, 'Remove picture'), artFile),
          h('label', { class: 'field' }, h('span', {}, 'Picture size (drag the preview to move it)'), scale)),
        qtyBox,
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn primary', onclick: async () => { await cards.put(card); queue.add('custom', card.id); toast('Added to the print queue'); drawQty(); } }, '+ Print queue'),
          h('button', { type: 'button', class: 'btn', onclick: async () => {
            const cv = await renderTrimmed(card, 1);
            cv.toBlob((b) => download(b, `${(card.name || 'card').replace(/[^\w -]+/g, '').trim() || 'card'}.png`), 'image/png');
          } }, 'Save PNG')),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn small', onclick: async () => {
            const copy = JSON.parse(JSON.stringify(card));
            copy.id = newId();
            copy.name = (copy.name || 'Card') + ' copy';
            await cards.put(copy);
            location.hash = '#create/' + copy.id;
          } }, 'Duplicate'),
          h('button', { type: 'button', class: 'btn small', onclick: async () => {
            if (!confirm(`Delete "${card.name || 'this card'}"? This cannot be undone.`)) return;
            clearTimeout(saveTimer);
            await cards.remove(card.id);
            queue.set('custom', card.id, 0);
            location.hash = '#create';
          } }, 'Delete')))));

  const title = app.querySelector('h1');
  app.querySelector('.form').addEventListener('input', () => { title.textContent = card.name || 'Untitled'; });
  redraw();
}
