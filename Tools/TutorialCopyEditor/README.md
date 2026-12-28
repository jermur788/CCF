# Scenario 1 tutorial copy

From the repository root, open the editor with one command.

```sh
xdg-open Tools/TutorialCopyEditor/index.html
```

Choose a card on the left. **Main copy** opens a list of other versions and messages. **If needed** marks steps you may skip. Select a field to preview a related message on its own. Numbered parts of a single instruction join together in the game. A blank line starts a new map paragraph. Walk instructions must fit 1–120 characters without control characters or line breaks. Keep their spaces and the values in braces. Shared wording changes all the cards listed beside it.

Drafts stay in this browser at this file location when local storage is available. If a warning appears, export before closing. When another tab saves, this tab pauses saving. Export any edits you want to keep here before reloading the saved draft. **Changed** shows affected cards. **Copy summary** gives the before and after. **Export Updated Copy** downloads one JSON file for review. The page never writes to the game.

## For the applying agent

Use Node 26 and a Git repository containing both commits in `source.mjs`. Run from the repository root.

```sh
node Tools/TutorialCopyEditor/generate.mjs
node Tools/TutorialCopyEditor/tests/coverage.mjs
node Tools/TutorialCopyEditor/tests/roundtrip.mjs
node Tools/TutorialCopyEditor/apply.mjs ~/Downloads/scenario-1-copy.json ~/map-checkout ~/walk-checkout --dry-run
```

After review and authorization, use the same command with `--write`. Supply checkout roots in map, walk order. All affected files must exactly match their source snapshot. The script checks the entire bundle before writing, rejects links and never runs downloaded code. Review the diff and run game checks afterwards.

The generator reads the two pinned Git snapshots. When moving a pin, review changed sources and update the coordinate mappings in `map.mjs`, `walk.mjs`, `source.mjs` and `catalog.mjs` plus exclusions in `tests/coverage.mjs` and `tests/map-exclusions.json`. Refresh the reviewed hashes with `fingerprints(gitSources())` only after that review. The walk preview uses WalkOverlays.uss and the map uses multi.css. Font substitution, diagrams and controls make the size estimate approximate.
