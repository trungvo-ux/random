# Bots: notes
- `node clutch/dev/bots/arena.mjs --matches 18 --jobs 3 [--diff hard] [--story 5 --jobs 1] [--dummy]`: stats, round stories, `--dummy` puts an average human aim model in player 0 with the fairness valves on.
- `node clutch/dev/bots/solve.mjs --write`: re-solves `throws` with the game's own grenade physics. Run again if boxes move. Purposes start with `exec:A|B`, `mid:atk`, `delay:A|B|mid`, `retake:A|B`; bots match on that prefix.
- Do not run `dev/level/throws.mjs` afterwards: it overwrites the solved list with rougher ones.
- Orders: `match.bots.command('follow'|'hold'|'goA'|'goB'|'backup'|'drop')`.
- Nav distance fields are built in slices (`nav.lazy`, `nav.tick()`); `nav.dist` guesses until one is ready.
