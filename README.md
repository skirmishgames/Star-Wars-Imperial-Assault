# Imperial Assault Toolkit

A free fan toolkit for Star Wars: Imperial Assault, live at https://swia.skirmishgames.app

- Print cards from the IA Continuity Project. Filter by faction, type and season, pick the cards and quantities you want, and make a print-ready PDF.
- Make your own deployment cards, skirmish upgrades, command cards and two-sided loadout cards with your own art and text.
- Print with no backs, with fold-over backs (the back sits above the front so you can fold and glue), or with backs on their own pages for double-sided printing.
- Cards print at Standard American (56 x 87 mm) and Mini American (41 x 63 mm) with shared cut lines.
- Rules reference: the complete rules from Pasi Ojala's Consolidated Rules, searchable, with each paragraph tagged by source (Rules Reference Guide, FAQ 4.0, expansions and rulings, Pasi's notes) and the original RRG wording on request.
- Skirmish tools: map puzzle guides for 47 skirmish maps with tile lists, filtered by box and player count, with search. Tips and tactics for list building and play, and rules reminders.
- Resources: links to other community projects, such as the Imperial Assault Skirmish Map Project and the Imperial Assault Data Vault.
- Campaign tools: mission maps for all 138 campaign missions with tile lists, filtered by box and mission type, with search. Tips and tactics for both sides, rules groups often get wrong, and optional house rules.
- Mission and campaign builder: lay out maps on the official tiles, set deployment, events and endings, chain missions into a campaign log, check the result for mistakes and print it in the style of a campaign guide.
- Fan library: read, print and copy fan-made missions and campaigns. To add yours, use the Submit page and email the file.

Custom cards, missions and campaigns save in your browser. Use the backup buttons on the Create tab to move them to another device.

More player aids and campaign tools are planned.

## Credits

- IACP card images by the [IA Continuity Project](https://ia-continuityproject.com/about-the-project/), hosted with their permission.
- Card frames and layout for the creator come from the [Imperial Card Creator Suite](https://boardgamegeek.com/thread/3435842/imperial-card-creator-suite-v213) by [ToTaCe](https://boardgamegeek.com/profile/ToTaCe), who credits IACP, Bolt_Lightening's Republic Assault and template images by Jonathan.
- The loadout card layout follows the loadout cards from the IA Continuity Project.
- Imperial Assault templates shared by TheCrazyEyes on Reddit were used as reference.
- Rules text from [The Consolidated Star Wars: Imperial Assault Rules](https://boardgamegeek.com/filepage/168240/the-consolidated-star-wars-imperial-assaulttm-rule) (v1.4) by Pasi 'a1bert' Ojala. Original wording from the Rules Reference Guide and FAQ 4.0, (c) Fantasy Flight Games.
- Map tile art, tile shapes and deployment card data for the builder from [Imperial Assault Data](https://github.com/lvisintini/imperial-assault-data) by Luis Visintini (MIT licence, see THIRD-PARTY.md). The art itself belongs to Fantasy Flight Games and Lucasfilm.
- Map tokens in `assets/markers/` are scanned from the Core Campaign Guide. Figure portraits in `assets/figures/` are cut from deployment card art. Both belong to Fantasy Flight Games and Lucasfilm.
- Campaign mission map data from [IA Map Builder](https://github.com/zackgomez/iamapbuilder) by Zack Gomez (MIT licence, see THIRD-PARTY.md).
- Skirmish map layouts from the Skirmish Map Puzzle Guides by Trevor Payton (thereisnotry on the FFG forums), redrawn for this site.
- Tips and tactics rewritten from community advice on BoardGameGeek, the FFG forums and r/ImperialAssaultTMG. Each guide lists its sources.
- Fonts: Saira Condensed and Crimson Pro (SIL Open Font License).

Star Wars: Imperial Assault is published by Fantasy Flight Games. Star Wars is owned by Lucasfilm. This site is not affiliated with or endorsed by either.

Made by [Ivan](https://boardgamegeek.com/profile/slyfoxbgg). Contact: skirmishgames.app@gmail.com

## Development

Static site, no build step. Serve it locally with `python3 -m http.server` (canvas features do not work from `file://`).

- `tools/build-iacp.py <IACP image folder>` rebuilds `assets/iacp/` and `js/data/iacp.js` from the printable MPC images and `tools/iacp-meta.json`.
- `tools/build-maps.py <iamapbuilder clone>` rebuilds `js/data/campaign-maps.js`.
- `tools/build-skirmish.py <Skirmish Maps Puzzle Guides folder>` rebuilds `js/data/skirmish-maps.js` from the guide PDFs.
- `tools/build-rules.py <folder with pasi.pdf, rrg.pdf, faq.pdf>` rebuilds `js/data/rules.js` and `assets/rules/`.
- `tools/build-editor-data.py <imperial-assault-data clone>` rebuilds `assets/tiles/`, `assets/figures/` and `js/data/editor.js`.
- `node tools/mission.js` checks and renders mission files, finds where a tile fits and adds submissions to `library/`.
- `node tools/stamp.js` versions the CSS and JS links after a change.
- `node test/smoke.js` runs the Playwright smoke test against a local server.
