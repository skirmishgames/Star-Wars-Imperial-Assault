import { h, toast, stepper, FACTIONS } from './ui.js?v=a5c4e425af';
import { cards, newId, queue, exportBackup, importBackup } from './store.js?v=a5c4e425af';
import { renderTrimmed, loadoutArt, TEMPLATES } from './render.js?v=a5c4e425af';
import { SYMBOL_BUTTONS, SYMBOLS } from './markup.js?v=a5c4e425af';

const KINDS = {
  deployment: 'Deployment card',
  upgrade: 'Skirmish upgrade',
  command: 'Command card',
  loadout: 'Loadout card',
};

// A loadout card has a different weapon on each side, so its name is made from both.
const loadoutName = (c) => c.sides.map((s) => s.name).filter(Boolean).join(' / ');

function defaults(kind) {
  if (kind === 'loadout') {
    return { kind, name: 'Vibroblade / Shock Lance', faction: 'imperial', colour: '#3f3a5c', subtitle: 'Trooper - Loadout',
      sides: [
        { name: 'Vibroblade', boxes: ['<surge>: +1<damage>', '<surge>: Pierce 2'], keyword: '', fontSize: 28,
          text: '<b>Press the Attack:</b> After you resolve an attack, you may move 1 space.\n<surge> <b>Sunder:</b> Apply -1<block> to the defense results.' },
        { name: 'Shock Lance', boxes: ['<surge>: +1<damage>', '<surge>: Stun'], keyword: 'Reach', fontSize: 28,
          text: '<b>Brace:</b> While defending, if you have not moved during this round, apply +1<block> to the defense results.' },
      ] };
  }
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
      h('p', { class: 'muted' }, 'Make deployment cards, skirmish upgrades, command cards and two-sided loadout cards with your own art and text. Cards save in this browser as you type.'),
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
    const holder = h('div', { style: `aspect-ratio:${c.kind === 'loadout' ? '63/41' : '56/87'};background:#111` });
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

function editView(app, card, side = 0) {
  const t = TEMPLATES[card.kind];
  const two = card.kind === 'loadout';
  const face = two ? card.sides[side] : card; // where the picture and per-side text live
  const preview = h('canvas', { class: card.kind === 'command' ? 'mini' : '', width: t.trim.w, height: t.trim.h, 'aria-label': 'Card preview' });
  let lastTagField = null;
  let saveTimer = null;
  let rendering = false;
  let again = false;

  async function redraw() {
    if (rendering) { again = true; return; }
    rendering = true;
    try {
      const cv = await renderTrimmed(card, 1, side);
      preview.width = cv.width;
      preview.height = cv.height;
      preview.getContext('2d').drawImage(cv, 0, 0);
    } catch (e) { console.error(e); }
    rendering = false;
    if (again) { again = false; redraw(); }
  }
  function changed() {
    if (two) card.name = loadoutName(card);
    redraw();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => cards.put(card), 500);
  }

  const bind = (key, type = 'text', obj = card) => (e) => {
    const el = e.target;
    obj[key] = type === 'number' ? (el.value === '' ? '' : Number(el.value)) : type === 'check' ? el.checked : el.value;
    changed();
  };
  const field = (label, key, opts = {}) => {
    const type = opts.type || 'text';
    const obj = opts.obj || card;
    let input;
    if (type === 'textarea') {
      input = h('textarea', { rows: opts.rows || 6, oninput: bind(key, 'text', obj), onfocus: (e) => { lastTagField = e.target; } });
      input.value = obj[key] ?? '';
    } else if (type === 'select') {
      input = h('select', { onchange: bind(key, 'text', obj) }, opts.options.map(([v, l]) => h('option', { value: v, selected: String(obj[key]) === String(v) }, l)));
    } else if (type === 'check') {
      return h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: !!card[key], onchange: bind(key, 'check') }), label);
    } else {
      input = h('input', { type, value: obj[key] ?? '', min: opts.min, max: opts.max, step: opts.step, inputmode: type === 'number' ? 'numeric' : null,
        oninput: bind(key, type, obj), onfocus: opts.tags ? (e) => { lastTagField = e.target; } : null });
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
  const art = () => face.art || (face.art = { data: null, x: 0, y: 0, scale: 1 });
  // Side 2 of a loadout shows side 1's picture until it has its own.
  const shown = () => (two ? loadoutArt(card, side) : card.art);
  const artFile = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = await readImage(f);
      face.art = { data, x: 0, y: 0, scale: 1 };
      scale.value = 1;
      changed();
    } catch { toast('That picture could not be opened'); }
  } });
  const scale = h('input', { type: 'range', min: 0.3, max: 4, step: 0.01, value: shown()?.scale || 1, 'aria-label': 'Picture size',
    oninput: (e) => { (shown() || art()).scale = Number(e.target.value); changed(); } });

  // Drag the picture on the preview.
  let drag = null;
  preview.style.touchAction = 'none';
  preview.addEventListener('pointerdown', (e) => {
    const a = shown();
    if (!a?.data) return;
    drag = { x: e.clientX, y: e.clientY, a, ax: a.x || 0, ay: a.y || 0 };
    preview.setPointerCapture(e.pointerId);
  });
  preview.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = t.trim.w / preview.getBoundingClientRect().width;
    drag.a.x = Math.round(drag.ax + (e.clientX - drag.x) * k);
    drag.a.y = Math.round(drag.ay + (e.clientY - drag.y) * k);
    redraw();
  });
  const endDrag = () => { if (drag) { drag = null; changed(); } };
  preview.addEventListener('pointerup', endDrag);
  preview.addEventListener('pointercancel', endDrag);

  const factionOpts = [...FACTIONS.map(([v, l]) => [v, l]), ['republic', 'Republic'], ['separatist', 'Separatist']];
  const numbers = (pairs) => h('div', { class: 'cols' }, pairs.map(([l, k, min, max]) => field(l, k, { type: 'number', min, max })));

  const flip = async (to) => {
    clearTimeout(saveTimer);
    await cards.put(card);
    editView(app, card, to);
  };

  let form;
  if (two) {
    const boxInputs = [0, 1].map((i) => h('input', { type: 'text', value: face.boxes[i] || '', 'aria-label': `Surge box ${i + 1}`,
      onfocus: (e) => { lastTagField = e.target; }, oninput: (e) => { face.boxes[i] = e.target.value; changed(); } }));
    form = [
      field('Card type line', 'subtitle'),
      h('div', { class: 'cols' }, field('Faction symbol', 'faction', { type: 'select', options: factionOpts }), field('Frame colour', 'colour', { type: 'color' })),
      h('div', { class: 'row', role: 'group', 'aria-label': 'Card side' }, [0, 1].map((i) =>
        h('button', { type: 'button', class: 'btn small' + (i === side ? ' primary' : ''), 'aria-pressed': i === side ? 'true' : 'false', onclick: () => flip(i) }, `Side ${i + 1}`))),
      field('Name', 'name', { obj: face }),
      h('div', { class: 'field' }, h('span', {}, 'Surge boxes'), h('div', { class: 'cols' }, boxInputs)),
      field('Keyword line (for example Reach)', 'keyword', { obj: face, tags: true }),
      symBar, field('Card text', 'text', { type: 'textarea', rows: 7, obj: face }),
      field('Text size (shrinks to fit)', 'fontSize', { type: 'number', min: 14, max: 40, obj: face }), help,
      h('p', { class: 'muted small' }, 'To print both sides, choose fold-over or separate backs on the Print tab.'),
    ];
  } else if (card.kind === 'command') {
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
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn small', onclick: () => artFile.click() }, face.art?.data ? 'Change picture' : 'Add picture'),
            h('button', { type: 'button', class: 'btn small', onclick: () => { face.art = null; changed(); } }, 'Remove picture'), artFile),
          h('label', { class: 'field' }, h('span', {}, two ? 'Portrait size (drag the preview to move it)' : 'Picture size (drag the preview to move it)'), scale)),
        qtyBox,
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn primary', onclick: async () => { await cards.put(card); queue.add('custom', card.id); toast('Added to the print queue'); drawQty(); } }, '+ Print queue'),
          h('button', { type: 'button', class: 'btn', onclick: async () => {
            const cv = await renderTrimmed(card, 1, side);
            cv.toBlob((b) => download(b, `${(face.name || 'card').replace(/[^\w -]+/g, '').trim() || 'card'}.png`), 'image/png');
          } }, two ? `Save side ${side + 1} as PNG` : 'Save PNG')),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn small', onclick: async () => {
            const copy = JSON.parse(JSON.stringify(card));
            copy.id = newId();
            if (two) { copy.sides[0].name = (copy.sides[0].name || 'Card') + ' copy'; copy.name = loadoutName(copy); }
            else copy.name = (copy.name || 'Card') + ' copy';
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
