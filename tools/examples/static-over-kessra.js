#!/usr/bin/env node
// Builds the example campaign: node tools/examples/static-over-kessra.js <out.json>
const fs = require('fs');

const stamp = '2026-12-22T00:00:00.000Z';
const tiles = (list) => list.map(([t, s, x, y, r]) => ({ t, s, x, y, r }));
const mark = (k, x, y, more = {}) => ({ k, x, y, ...more });
const figs = (g, spots) => spots.map(([x, y]) => mark('figure', x, y, { g }));

const mission = (m) => ({
  format: 'swia-toolkit', version: 1, kind: 'mission', author: 'Imperial Assault Toolkit', period: '', notes: '',
  playtested: false, events: [], created: stamp, updated: stamp, ...m,
});

const deadAir = mission({
  id: 'm-kessra-1', title: 'Dead Air', type: 'introduction',
  summary: 'Pull three relay codes out of an Imperial signal station before the lockdown.',
  map: {
    tiles: tiles([
      ['core-22', 'b', 0, 0, 0], ['core-29', 'b', -4, 1, 0], ['core-25', 'b', -8, 0, 0], ['core-27', 'a', -14, 0, 0],
      ['core-21', 'a', -19, -1, 180], ['core-32', 'b', -7, -2, 180], ['core-28', 'a', -22, 0, 0], ['core-23', 'a', -13, -4, 180],
    ]),
    marks: [
      mark('entrance', 3, 1),
      mark('door', -4, 1, { dir: 'v' }), mark('door', -14, 0, { dir: 'v' }),
      mark('terminal', -22, 1, { c: 'blue' }), mark('terminal', -11, -4, { c: 'green' }), mark('terminal', -6, -2, { c: 'yellow' }),
      mark('crate', -20, 2), mark('crate', 3, 3),
      mark('deploy', -18, -1, { c: 'red' }), mark('deploy', -13, -4, { c: 'yellow' }),
      mark('label', -21, 0, { text: 'Archive' }), mark('label', -17, 0, { text: 'Briefing room' }), mark('label', -12, -2, { text: 'Antenna room' }),
      ...figs('stormtrooper', [[-7, 1], [-6, 2], [-10, 1]]),
      ...figs('imperialofficer', [[-16, 1]]),
      ...figs('probedroid', [[-12, -1]]),
    ],
  },
  setup: {
    initial: [{ g: 'stormtrooper', n: 1 }, { g: 'imperialofficer', n: 1 }, { g: 'probedroid', n: 1 }],
    reserved: [{ g: 'stormtrooper', n: 1 }], open: 2, special: '',
  },
  briefing: {
    story: 'The Kessra station has been silent to Rebel listeners for nine days. Command thinks the Empire changed its codes, and that three terminals inside still hold the new ones.\n\nYour slicer gets you through the loading bay. After that you are on your own, and the night watch is already awake.',
    rules: '- A hero can interact with a terminal to copy its code. Each terminal can be copied once. Turn it around to show it is done.\n- Doors are closed to Rebel figures until a hero interacts with them. Imperial figures pass through freely.\n- The mission ends when all three codes are copied, at the end of Round 6, or when all heroes are wounded.',
  },
  events: [
    { name: 'Intruder alert', when: 'The first time a code is copied', story: '"Unauthorised access in sector two. All guards to stations."', rules: '> Deploy the reserved Stormtrooper group to the yellow point.\n> Increase <threat> by the threat level.' },
  ],
  endings: [
    { id: 'e-k1-win', result: 'rebel', when: 'When all three codes are copied', story: 'The last code lands on your datapad with a chime. You are through the loading bay before the sirens finish their first cycle.', rules: '> Heroes receive 50 credits per hero.', next: 'm-kessra-2' },
    { id: 'e-k1-loss', result: 'imperial', when: 'At the end of Round 6 or when all heroes are wounded', story: 'Blast doors drop one after another. You get out through a maintenance vent with two codes short and the whole station looking for you.', rules: '> The Imperial player receives 2 influence.', next: 'm-kessra-2' },
  ],
  rewards: '- Each player receives 1 XP. Heroes receive 100 credits per hero. The Imperial player receives 1 influence.',
});

const signalFire = mission({
  id: 'm-kessra-2', title: 'Signal Fire', type: 'story',
  summary: 'Bring down the jungle relay mast before its guards can call for help.',
  map: {
    tiles: tiles([
      ['core-01', 'a', 0, 0, 0], ['core-11', 'a', -4, 2, 0], ['core-07', 'a', -5, -2, 270],
      ['core-09', 'a', 6, 2, 180], ['core-13', 'a', -6, 2, 0], ['core-12', 'a', 2, 6, 90],
    ]),
    marks: [
      mark('entrance', -6, 2),
      mark('token', -3, -1, { f: 'neutral', c: 'blue' }), mark('token', 9, 2, { f: 'neutral', c: 'blue' }), mark('token', 2, 9, { f: 'neutral', c: 'blue' }),
      mark('crate', 5, 0), mark('crate', -5, -2),
      mark('deploy', 6, 5, { c: 'red' }), mark('deploy', 3, 8, { c: 'yellow' }),
      mark('label', -4, -2, { text: 'Spring' }), mark('label', 7, 4, { text: 'Ford' }),
      ...figs('stormtrooper', [[3, 4], [4, 4], [4, 5]]),
      ...figs('imperialofficer', [[2, 7]]),
      ...figs('probedroid', [[7, 3]]),
    ],
  },
  setup: {
    initial: [{ g: 'stormtrooper', n: 1 }, { g: 'imperialofficer', n: 1 }, { g: 'probedroid', n: 1 }],
    reserved: [{ g: 'ewebengineer', n: 1 }], open: 2, special: '',
  },
  briefing: {
    story: 'The codes point to a relay mast in the jungle east of the station. While it stands, every patrol on Kessra can talk to the fleet.\n\nThree power couplings feed it. Cut all of them.',
    rules: '- Blue neutral mission tokens are power couplings. A Rebel figure can attack a coupling (Health: 6, Defense: 1 <black>). Discard it when it is destroyed.\n- A hero next to a coupling can spend 2 actions to make it suffer 4 <damage> instead of attacking.\n- The mission ends when all couplings are destroyed, at the end of Round 6, or when all heroes are wounded.',
  },
  events: [
    { name: 'Gun emplacement', when: 'At the end of Round 3', story: 'Something heavy clanks into place across the clearing.', rules: '> Deploy the reserved E-Web Engineer to the red point. It becomes Focused.' },
  ],
  endings: [
    { id: 'e-k2-win', result: 'rebel', when: 'When all couplings are destroyed', story: 'The mast groans, leans, and takes half the canopy down with it. Your comlink fills with friendly voices.', rules: '> Heroes receive 100 credits per hero.', next: 'm-kessra-3' },
    { id: 'e-k2-loss', result: 'imperial', when: 'At the end of Round 6 or when all heroes are wounded', story: 'The mast is still humming as you fall back into the trees. Whatever it was sending has been sent.', rules: '> The Imperial player receives 2 influence.\n> In the next mission, the threat level is 1 higher.', next: 'm-kessra-3' },
  ],
  rewards: '- Each player receives 1 XP. Heroes receive 100 credits per hero. The Imperial player receives 1 influence.',
});

const lastWord = mission({
  id: 'm-kessra-3', title: 'The Last Word', type: 'finale',
  summary: 'Storm the command level and stop the officer before she signals the fleet.',
  map: {
    tiles: tiles([
      ['core-19', 'a', 0, 0, 0], ['core-29', 'a', -4, 2, 0], ['core-23', 'a', -8, 1, 90], ['core-30', 'a', 2, 6, 270],
      ['core-24', 'a', -9, -3, 270], ['core-31', 'a', -11, -3, 180],
    ]),
    marks: [
      mark('entrance', 2, 9),
      mark('door', -7, 1, { dir: 'h' }), mark('door', -4, 2, { dir: 'v' }),
      mark('terminal', -7, 4, { c: 'red' }),
      mark('crate', 5, 0), mark('crate', -11, -2),
      mark('deploy', 0, 0, { c: 'red' }), mark('deploy', -11, -3, { c: 'green' }),
      mark('label', 1, 1, { text: 'Hangar' }), mark('label', -7, 3, { text: 'Control' }), mark('label', -7, -2, { text: 'Command' }),
      ...figs('eliteimperialofficer', [[-7, -1]]),
      ...figs('elitestormtrooper', [[-6, 2], [-6, 3], [-5, 4]]),
      ...figs('stormtrooper', [[1, 3], [2, 2], [1, 4]]),
    ],
  },
  setup: {
    initial: [{ g: 'eliteimperialofficer', n: 1 }, { g: 'elitestormtrooper', n: 1 }, { g: 'stormtrooper', n: 1 }],
    reserved: [{ g: 'royalguard', n: 1 }], open: 2,
    special: 'The **elite Imperial Officer** is Commander Vash. She has extra Health equal to twice the number of heroes.',
  },
  briefing: {
    story: 'Commander Vash has sealed herself on the command level. She needs time to raise the fleet on a backup channel, and her guards mean to buy it for her.\n\nYou take the hangar stairs two at a time.',
    rules: '- The doors are locked. A hero can interact with the red terminal to unlock the door to Command. The door to Control opens when a hero interacts with it.\n- Commander Vash cannot leave Command.\n- The mission ends when Commander Vash is defeated, at the end of Round 7, or when all heroes are wounded.\n- The pit in the Hangar is impassable.',
  },
  events: [
    { name: 'Honour guard', when: 'When the door to Command opens', story: '"You are too late," Vash says without looking up. Two red-robed figures step out of the shadows beside her.', rules: '> Deploy the reserved Royal Guard group to the green point.\n> Increase <threat> by twice the threat level and resolve an optional deployment.' },
  ],
  endings: [
    { id: 'e-k3-win', result: 'rebel', when: 'When Commander Vash is defeated', story: 'The backup channel hisses, unanswered. By the time anyone in the fleet wonders about Kessra, the Alliance will be long gone, and so will you.', rules: '> The Rebel players win the campaign.', next: '' },
    { id: 'e-k3-loss', result: 'imperial', when: 'At the end of Round 7 or when all heroes are wounded', story: '"Kessra station to fleet. We have guests." Above the clouds, something very large begins to turn.', rules: '> The Imperial player wins the campaign.', next: '' },
  ],
  rewards: '',
});

const slot = (id, type, label, threat, more = {}) => ({ id, type, label, threat, rebel: 'Tier 1 items, spend XP', imperial: 'Agenda, spend XP', mission: '', note: '', ...more });
const campaign = {
  format: 'swia-toolkit', version: 1, kind: 'campaign', id: 'c-kessra', title: 'Static over Kessra', author: 'Imperial Assault Toolkit',
  summary: 'A short campaign for the Core Set: three new missions with official side missions between them.',
  period: '', playtested: false,
  intro: 'Kessra is a small green moon with one thing worth taking: an Imperial signal station that hears every ship on this side of the sector.\n\nThe Alliance fleet passes this way in a week. It must not be heard.',
  rules: '- Play with the Core Set rules for campaigns. Side missions are drawn from the official side mission deck.\n- This campaign has three new missions and two side missions, so Imperial and Rebel upgrades come quickly.',
  log: [
    slot('s1', 'introduction', 'Introduction', 2, { mission: 'm-kessra-1' }),
    slot('s2', 'side', 'Side mission', 2, { note: 'Draw any official side mission' }),
    slot('s3', 'story', 'Story mission 1', 3, { mission: 'm-kessra-2' }),
    slot('s4', 'side', 'Side mission', 3, { note: 'Draw any official side mission', rebel: 'Tier 1 and 2 items, spend XP' }),
    slot('s5', 'finale', 'Finale', 4, { mission: 'm-kessra-3', rebel: '', imperial: '' }),
  ],
  missions: [deadAir, signalFire, lastWord],
  created: stamp, updated: stamp,
};

fs.writeFileSync(process.argv[2] || 'static-over-kessra.iacampaign.json', JSON.stringify(campaign, null, 1) + '\n');
