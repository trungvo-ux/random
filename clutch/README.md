# Clutch

First-person, round-based bomb defusal: you and four bots against five, in Saltgate, an old walled salt-trading town. Quick, exact movement and learnable recoil in the spirit of the turn-of-the-century classics, drawn with the photoreal renderer from `../jungle`. All names, maps, characters and weapons are original.

- **Run it:** serve the repository and open `clutch/`. No build step. `?tier=low|high` forces the graphics, `?phone=1` the phone sizes.
- **Rules:** Jackals plant, Wardens defuse. First to six, sides swap after five rounds. Dead? Take over a living bot.
- **Test:** `node --test "clutch/test/*.test.mjs"` (movement, guns, rounds, map, bots, interface logic).
- **How it fits together:** `ARCHITECTURE.md`. The numbers behind the feel: `RESEARCH.md`. Where assets came from: `assets/CREDITS.md`.
- `dev/` holds the asset builders and test benches; it is not published.
