# Exact Change

A vending machine on a jetty in Vardø, at 3 am in June, when the sun is still up. The brand is SMÅTT and it sells small moments.
Eleven products on the coils and one slot, Å, that has no price and no key.

Drag a coin to the slot, or tap it and it jumps there. If it is spat out, rub it on the scratched plate and try again. Type a letter and a number. Push the flap, open the
packet by hand, play what is inside. If it hangs on the coil, rock the machine in time with the swing, tap the glass, or buy the next one.
A temper trips the tilt switch, and the machine remembers. Money comes back from under the machine, the return cup, the PANT slot
(feed it wrappers, it restocks what you feed it) and a moth.

## The secret (spoilers)

The keypad has an A but no Å. The ring over the A in SMÅTT is a loose part. Be decent to the machine (finishing about three moments is enough) and it
will let you unscrew the ring: draw circles round it. Drop the ring on the A key. The key is now Å. Press it. No coins needed.
Tapping the glass in front of the slot gives hints. The ring can go back on the sign.

## Keyboard

Tab reaches every part. A B C 1 2 3 4 type on the keypad, left and right shove, Escape returns coins. With something in your hands: Space or arrows
open it, then arrows move your hand, Space presses and holds, Enter does the obvious thing, Escape puts it down.

## Files

- `js/money.js` `stock.js` `jam.js` `mood.js` `ring.js` `prices.js` pure rules, tested with `node --test test/*.test.mjs`
- `js/save.js` mends whatever localStorage gives back (tested)
- `js/products.js` packaging, wrappers and souvenirs. `js/openers.js` the ways of opening
- `js/moments/` what is inside, one function per product
- `js/scene.js` layout, quay and cabinet. `js/display.js` the dot matrix. `js/audio.js` all sound. `js/draw.js` helpers
- `js/main.js` hands, loop, keyboard layer, saving
- `dev/` scripts for `tools/shot.mjs`. Query flags: `?fresh`, `?dev`, `?jam`, `?love=5`, `?hold=B2`
