# Check log

Things to confirm with the IACP community. Fix them in `tools/iacp-meta.json` and rebuild.

| Card | Source | What to check |
|---|---|---|
| Guild Programming (Rebalanced), Imperial Retrofitting, The Child | S1-4 print folder, no season in the file name | Which season each belongs to. Listed as "S1-4 other". |
| All cards in the S5-6 folder except Biv Bohdrik and HK-47 | Approved S5-6 folder | Season 5 or 6. Listed as "S5-6". |
| Command cards with no faction icon in the restriction | Card art | Treated as Neutral, including "Guardian or Rebel Force User" restrictions. |
| The Child (companion) | S1-4 folder | No faction icon. Listed as Mercenary. |
| Dio (companion), BD-1 (companion) | S5-6, S8 | Listed as Imperial and Rebel by their owners. |
| Mara Jade | S5-6 | Neutral icon on the card. Confirm. |
| Shyla Varad | S1 | Grey (regular) frame while other unique figures are red. Confirm this is intended. |
| Older versions | Same name in a later season | Only the latest version is on the site; 27 earlier ones were removed (Dengar S5-6 and S10 for S11, Leia Organa S1 and S7 for S12, and so on). `tools/build-iacp.py` prints the full list. Tell me if any pair is actually two different cards. |
| Electrobatons, Electrohammer, Electrostaff | S7 loadouts | Each file holds both faces. Front is the top face. Check the cut lines on a test print. |

## Skirmish map puzzle guides

Redrawn from Trevor Payton's PDFs by reading each grid. Check a few against the printed skirmish map sheets.

| Map | What to check |
|---|---|
| All maps | Light blue spaces are shown as difficult terrain. Confirm that is what the guides mean. |
| Chopper Base Atollon | The blue outline around one space near tile 10B is not shown. What does it mark? |
| Temple Gardens | The guide has no tile numbers on the map, only the tile list. |
| Tyrants of Lothal (Lothal Wastes), Wave 11 packs | Not in the guides, so not on the site yet. |
| Tile list differs from the numbers on the map | 30th Floor Plaza (32B on map, not in list), Wasskah Hunting Ground (29B on map, 28B in list), Hangar Bay (29A on map only), Hoth Battlefield (03A in list only), Endor Defense Station (35A in list only), The Pit of Carkoon (17B in list only), Nal Hutta Borderlands (35B, 38B in list only), Tarkin Initiative Labs (37A, 38A, 39A x3 on map; 37B, 38B, 39B x3 in list). The site shows the guide's tile list. |

## Mission builder

| Area | What to check |
|---|---|
| Tile joins | A tile edge with a tab must meet a notch. All 190 official layouts pass this check. Report any real board set-up the builder marks red. |
| Map tokens | The blue deployment point, yellow Rebel token, green Imperial token and coloured neutral tokens are recoloured from other scans. Compare them with the cardboard. |
| Figure portraits | Crops were set by eye. Report any figure whose face is cut off or hard to recognise. |
| Deployment cards | Figure counts, costs and box names come from Imperial Assault Data. Spot check expansion groups against the cards. |
| Example campaign Static over Kessra | Not played yet. Round limits, coupling health in Signal Fire and Commander Vash's extra health are guesses. |

## Rules reference

Source tags are set by a script that compares wording, not by hand. Pasi reworded the rules to be gender neutral and merged in expansion rules, so some tags will be wrong.

| Area | What to check |
|---|---|
| Paragraphs tagged Expansions | Some are reworded RRG or FAQ text. Report any that should be RRG or FAQ. |
| RRG wording button | Shown on 123 entries where the RRG has an entry of the same name. Entries with a different name in the RRG have no button. |
| Images | Taken from Pasi's document. The RRG appendix diagrams may be sharper if anyone wants to swap them. |
