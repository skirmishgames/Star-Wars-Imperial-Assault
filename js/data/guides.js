// Tips and tactics for the Campaign and Skirmish sections.
// Written for this site from community advice (sources listed per guide); rules points checked against the rules reference.
// Links to #rules/<id> open the matching rules entry.

const r = (id, text) => `<a href="#rules/${id}">${text}</a>`;

export const GUIDES = [
  // ---------------------------------------------------------------- Campaign
  {
    id: 'rebel-tactics',
    section: 'campaign',
    side: 'rebel',
    title: 'Rebel tactics',
    intro: 'The Imperial player has more figures and knows the mission. The Rebels win by playing the objective and denying the Empire its bonuses.',
    groups: [
      {
        heading: 'Play the mission',
        tips: [
          'The objective comes first. Fights you do not need cost rounds, and most missions are on a clock.',
          `Use ${r('strain', 'strain')} for extra movement. A hero can suffer 1 strain for 1 movement point, up to the Endurance limit, so 2 strain buys 2 extra spaces before an attack.`,
          'Spend a surge to recover 1 strain when you have nothing better to spend it on. If you have no strain, you recover 1 damage instead.',
          'Expect something nasty behind every door. Avoid opening doors or advancing the mission with your last action of the round, when you cannot react to what appears.',
          'Getting wounded is not the end. Some heroes are fine wounded, and a wounded hero who still reaches the objective is worth more than a healthy one who hid.',
        ],
      },
      {
        heading: 'Take away the Empire’s bonuses',
        tips: [
          'Many Imperial abilities need a condition to work. Shut the condition off rather than fighting the ability.',
          'Shock Troopers (a bonus surge against targets within 2 spaces): stay out of that range, or stun or defeat the troopers before they activate.',
          `Squad Training (a reroll when next to another trooper): punish clumped figures with ${r('blast', 'Blast')}, ${r('cleave', 'Cleave')} and similar abilities.`,
          'Attachments such as Combat Veterans or Savage Weaponry sit on one group at a time. Defeat that group first, ideally before it activates.',
          'Royal Guards and other melee figures: stun them, then step away so they cannot reach you.',
          'Finish off a whole Imperial group when you can. While any figure of a group is left, the Empire can reinforce it cheaply.',
          'Every Imperial ability has an answer, just as every Rebel one does. Look for it before you look for more damage.',
        ],
      },
      {
        heading: 'Spend XP and credits against the Imperial class',
        tips: [
          'Against Military Might: buy health, block and armour (Wookiee Loyalty, Combat Coat, Rebel Elite).',
          'Against Subversive Tactics: buy strain recovery (Get Cocky, Adrenaline Rush), weapons that recover strain (T-21, Sporting Blaster) and abilities that do not cost strain (Unstoppable).',
          'Against stun and bleed: buy extra evades (Roll with It, Take Cover) and condition removal (Wookiee Fortitude, Shake it Off).',
          'Talk as a team. Remind each other of abilities, and plan who moves first so one hero\u2019s boost lands on the hero who needs it.',
        ],
      },
      {
        heading: 'Common Rebel pitfalls',
        tips: [
          'Bogging down in fights on timed missions instead of moving to the objective.',
          'The opposite: never fighting, so the Imperial player stacks up activations and overwhelms the heroes.',
          'Ignoring line of sight. Rebels need to break line of sight as much as the Empire does, so Imperial figures have to spend actions moving.',
          'Leaving a hero where a Nexu can Pounce onto the last healthy hero.',
          'Conditions hit heroes harder than Imperial figures. Plan for stun and bleed before they land.',
        ],
      },
    ],
    sources: [
      ['"I don’t care what they say, Rebels can’t win this game" (BoardGameGeek)', 'https://boardgamegeek.com/thread/1578826/i-dont-care-what-they-say-rebels-cant-win-game/page/5'],
    ],
  },
  {
    id: 'imperial-tactics',
    section: 'campaign',
    side: 'imperial',
    title: 'Imperial tactics',
    intro: 'Time and information are on the Empire’s side. You know the mission; the Rebels only know the briefing.',
    groups: [
      {
        heading: 'Win on time',
        tips: [
          'Most missions end when every hero is wounded or the clock runs out. Spread damage to wound heroes rather than piling it on the one already close to wounded.',
          'Do not chase damage if you can deny the objective instead. Break off to retake or deactivate claimed objects.',
          'If the heroes turtle, hit and run. If they rush the objective, block lanes and hold chokepoints.',
          'Most Imperial figures can move, attack, then keep moving. Pop out, shoot, and retreat so the heroes waste actions chasing.',
          'A hero who rests or recovers is not attacking. That trade usually favours you.',
          'Use what only you know. Plan rounds ahead around the mission’s triggers, and when a mission gives you a choice, pick what hurts the Rebels’ current plan most.',
        ],
      },
      {
        heading: 'Build your open groups',
        tips: [
          'Pick open groups at different costs so you have an answer at every stage of the mission.',
          'Split your forces into two jobs: cheap stallers that slow the heroes down, and hard hitters.',
          'Stormtroopers are cheap, hit hard with planning, and make tempting targets that pull heroes off the objective.',
          'An elite Nexu draws attention because of its speed and damage. Rebels often overcommit to kill it.',
          'E-Webs with an elite Imperial Officer hold an area well.',
          'With a strong starting force and threat to spare, save up for Royal Guards. If you are falling behind early, Probe Droids are a cheap use of threat.',
          'Probe Droids with Technological Superiority are healers for every droid on the map, not just one. Without it, use them as snipers.',
          'When one of two figures in a group dies, pull the other back so you can reinforce cheaply.',
        ],
      },
      {
        heading: 'Rules that favour you',
        tips: [
          `${r('elite-figure', 'Elite figures')} automatically get 1 success on ${r('attribute-tests', 'attribute tests')}; regular figures automatically fail.`,
          `The attacker and the target never block ${r('line-of-sight', 'line of sight')}, but every other figure does. Screen a valuable figure behind cheaper ones.`,
          'Use your agenda cards. Hoarding them for the finale often costs more missions than it wins.',
        ],
      },
    ],
    sources: [
      ['Imperial Assault campaign discussions on BoardGameGeek and the FFG forums', 'https://boardgamegeek.com/boardgame/164153/star-wars-imperial-assault/forums/0'],
    ],
  },
  {
    id: 'campaign-rules-mistakes',
    section: 'campaign',
    side: 'rules',
    title: 'Rules people often get wrong',
    intro: 'Points that groups commonly misplay in a campaign. Each one links to the full rule.',
    groups: [
      {
        heading: 'Attacks and conditions',
        tips: [
          `A dodge makes the attack ${r('miss', 'miss')}, but you can still spend surges on abilities such as recovering strain.`,
          `${r('conditions', 'Conditions')}, ${r('focused', 'Focus')}, ${r('blast', 'Blast')} and ${r('cleave', 'Cleave')} from an attack only apply if the target suffers at least 1 damage.`,
          `${r('reach', 'Reach')} attacks still need line of sight.`,
          `Ranged attacks around a corner need more Accuracy than it looks. See ${r('counting-spaces', 'Counting Spaces')}.`,
          `A figure with ${r('mobile', 'Mobile')} standing in blocking terrain can still be targeted, and adjacent figures can attack it.`,
          `${r('focused', 'Focused')} applies to the next attack or attribute test. You cannot save it.`,
          `Spending a surge to recover strain is limited to once per attack. If the hero has no strain, it ${r('surges', 'recovers 1 damage')} instead.`,
        ],
      },
      {
        heading: 'Movement and actions',
        tips: [
          `A figure must ${r('ending-movement', 'end its movement')} before taking an action, so you cannot attack or interact while sharing a space.`,
          `Only hostile figures cost an extra movement point to ${r('movement', 'move through')}. Friendly figures cost nothing extra.`,
          `${r('large-figures', 'Large figures')} cannot move diagonally.`,
          `Pounce is a placement. The 3 spaces are counted with ${r('counting-spaces', 'Counting Spaces')}, so diagonals are fine.`,
          `To ${r('escaping', 'escape')}, spend 1 movement point on or next to the exit. You do not need to end your movement first.`,
          `${r('stunned', 'Stunned')} heroes can still interact and rest.`,
          `Hero cards ${r('ready', 'ready')} at the start of that hero’s activation, not in the Status Phase.`,
        ],
      },
      {
        heading: 'Strain, wounds and tokens',
        tips: [
          `Heroes cannot suffer damage in place of ${r('strain', 'strain')} to pay for abilities. Other figures can.`,
          'Allies do suffer damage when an effect would give them strain.',
          `A hero who becomes ${r('wounded', 'wounded')} drops any tokens they carry (${r('retrieving-tokens', 'Retrieving Tokens')}).`,
          `If an ${r('attribute-tests', 'attribute test')} fails, the successes rolled stay as strain tokens next to the object and count towards the next try.`,
        ],
      },
      {
        heading: 'Cards, items and credits',
        tips: [
          `A hero brings at most 1 armour, 2 weapons and 3 equipment to a mission (${r('item-cards', 'Item Cards')}). The bars on a weapon show how many modifications it can hold.`,
          `${r('exhaust', 'Exhausted')} cards turn sideways and ready again on that hero’s next activation. ${r('deplete', 'Depleted')} cards turn face down and come back next mission. Discarded cards are gone.`,
          'An ability with the action arrow is a special action and can be used once per activation. An ability that only costs strain has no such limit.',
          `Each ${r('crate-tokens', 'crate')} is a one-time Supply card draw, and heroes also get 50 credits per crate at the end of the mission.`,
          'In a two-hero campaign, each hero gets the full XP, not each player.',
        ],
      },
      {
        heading: 'Imperial side',
        tips: [
          `Only green ${r('deployment-points', 'deployment points')} are active at the start. A mission rule that deploys a figure to another point does not make that point active.`,
          `When attacking or counting spaces to a ${r('doors', 'door')}, the door counts as occupying each empty space it touches.`,
          'Card-specific abilities have their own costs. Combat Medic, for example, costs threat to use. Read the card.',
        ],
      },
    ],
    sources: [
      ['Item cards and ability cards (FFG forum archive)', 'https://ffg-forum-archive.entropicdreams.com/topic/177196-item-cards-and-ability-cards'],
      ['FAQ 4.0 and the Rules Reference Guide, through the rules reference on this site', '#rules'],
    ],
  },
  {
    id: 'campaign-house-rules',
    section: 'campaign',
    side: 'house',
    title: 'House rules and balance fixes',
    intro: 'Optional changes players use to keep a campaign close. None of these are official. Agree on them before the campaign starts.',
    groups: [
      {
        heading: 'Stop the snowball',
        tips: [
          'The side that lost the last story mission gets full rewards for the next mission even if they lose it too. The other side gets normal rewards. This keeps the XP gap to about 1 in either direction and puts the pressure on whoever won last.',
        ],
      },
      {
        heading: 'Empire',
        tips: [
          `Limit agenda cards to 4 between the Imperial hand and play area, not counting side missions. This pushes the Imperial player to play them instead of saving them for the finale. (${r('agenda-cards', 'Jabba’s Realm, Heart of the Empire and Tyrants of Lothal')} already use this limit.)`,
        ],
      },
      {
        heading: 'Rebels and allies',
        tips: [
          'Cut Rebel ally deployment costs by a third, rounded up. Imperial forces grow over a campaign; allies do not.',
          'Allow allies and villains without finishing their side missions. Finishing the mission lowers the cost instead.',
          'In a mini campaign, let Diala buy her lightsaber for 3 XP, the way Davith can.',
          'In the Rebel Upgrade Stage, draw half of each item deck (rounded down) instead of a fixed number. Adjust for abilities like Smuggler’s Luck.',
          'A hero who becomes wounded also clears their strain.',
          'Let the Rebels remove shop items they never want to see again.',
        ],
      },
      {
        heading: 'Side missions',
        tips: [
          'Deal two side missions and pick one; discard the other.',
          'Or shuffle the unpicked mission back into the deck. The Empire still gets the reward from an unpicked agenda mission.',
          'Let heroes choose their own hero (red) side mission whenever a side mission is due, so nobody misses their reward card.',
        ],
      },
    ],
    sources: [
      ['House rules thread (FFG forum archive)', 'https://ffg-forum-archive.entropicdreams.com/topic/224585-house-rules'],
      ['Preventing a snowball campaign (r/ImperialAssaultTMG)', 'https://www.reddit.com/r/ImperialAssaultTMG/comments/4wxrjw/preventing_a_snowball_campaign/'],
    ],
  },

  // ---------------------------------------------------------------- Skirmish
  {
    id: 'skirmish-tactics',
    section: 'skirmish',
    side: 'tactics',
    title: 'Skirmish tactics',
    intro: 'General advice for competitive skirmish. Lists and maps change with each IACP season, so check the current rotation before you build.',
    groups: [
      {
        heading: 'Know the maps and missions',
        tips: [
          'Map awareness is what separates good players from great ones. Study every map in the current rotation and both missions on each.',
          'Count spaces from each deployment zone to the objectives and terminals. Work out what movement boosts your list needs to reach them in round one.',
          'Decide in advance which deployment zone suits your list if you get the choice.',
          'Find the chokepoints and the best spots to block lines of fire, so you can use them or avoid them.',
          'The <a href="#skirmish/maps">map puzzle guides</a> on this site show every map tile by tile.',
        ],
      },
      {
        heading: 'Build your list',
        tips: [
          'Aim for at least six activations, and do not drop below five. With fewer, use the pass rule, especially in round one, to see what your opponent does first.',
          'Games between good players often end in about three rounds. Every figure needs to do something useful from round one; slow hitters that need two rounds to arrive are a risk unless you can speed them up.',
          'Movement tricks (officers, movement command cards) often matter more than raw speed for scoring mission points.',
          'Try to bring both Stun and Blast. If you can only have one, take Stun.',
          'Include at least one Leader so Leader command cards are live.',
          'Shape your command deck around the list: troopers make Grenadier strong, for example.',
        ],
      },
      {
        heading: 'In the game',
        tips: [
          'Move, attack, then move again. A speed 4 figure can move 2, attack, and move 2 more.',
          'Defeat figures that have not activated yet before ones that already have.',
          'Against troopers that can reinforce, wipe a whole group in one round if you can.',
          'Do not clump against Blast.',
          `Figures block ${r('line-of-sight', 'line of sight')}. Hide a key or damaged figure behind your own figures to make it harder to target.`,
          'Take out the figure that gives a big hitter extra attacks before the big hitter itself.',
          'If your last figure in a group is about to die, consider running it away so your opponent has to chase it for the points.',
          'Know how much Accuracy your dice can roll. Blue and green dice supply most of it and red adds none, so pick your long shots with the dice in mind.',
          'Know your opponent’s tricks, such as Parting Blow against brawlers or R2-D2 controlling terminals from range.',
          'Stun shuts down melee figures such as Wookiee Warriors.',
          'Do not forget triggered abilities (Vengeance, Last Stand, Relentless and similar). Note them on a sticky note if you have to.',
        ],
      },
    ],
    sources: [
      ['Tips and tricks for skirmish 2.0 (FFG forum archive)', 'https://ffg-forum-archive.entropicdreams.com/topic/201330-tips-and-tricks-for-skirmish-20'],
      ['r/ImperialAssaultTMG', 'https://www.reddit.com/r/ImperialAssaultTMG/'],
    ],
  },
  {
    id: 'skirmish-rules-reminders',
    section: 'skirmish',
    side: 'rules',
    title: 'Skirmish rules reminders',
    intro: 'Rules that catch out new skirmish players. Each one links to the full rule.',
    groups: [
      {
        heading: 'Attacks and actions',
        tips: [
          `A figure with a Deployment card can only attack once per activation, and that includes special actions that contain an attack (${r('actions', 'Actions')}). A Nexu cannot attack and then Pounce to attack again.`,
          `Each special action can be used once per activation (${r('actions', 'Actions')}).`,
          `You cannot attack your own figures, but your own abilities such as ${r('blast', 'Blast')} can still damage them.`,
          `${r('large-figures', 'Large figures')} cannot move diagonally.`,
        ],
      },
      {
        heading: 'Strain and command cards',
        tips: [
          `In a skirmish, ${r('strain', 'strain')} becomes damage. You can prevent each point by discarding the top card of your command deck.`,
          'To the Limit can only follow a special action, and the extra action must be taken straight away. The figure becomes Stunned right after it.',
        ],
      },
    ],
    sources: [
      ['FAQ 4.0 and the Rules Reference Guide, through the rules reference on this site', '#rules'],
      ['Tips and tricks for skirmish 2.0 (FFG forum archive)', 'https://ffg-forum-archive.entropicdreams.com/topic/201330-tips-and-tricks-for-skirmish-20'],
    ],
  },
];
