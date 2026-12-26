# Explosion case studies

Each effect was compared with photos and published measurements, then rebuilt. The first strip is the finished effect in the test range. The second is the version from before. The strips read left to right, and their scenes and times differ. The verdicts are visual judgements.

To try them yourself, open the test range described in the [main guide](../../README.md#try-the-test-range).

## Why effects looked flat in a project, and what changed

- **Smoke with its own light.** Smoke looked pasted on because it had a fixed colour. It now takes its light from the sun, the sky, the ground and the fire inside it, or from an environment map if the scene has no lights.
- **Shadows on the scene.** Smoke now takes light away from the ground, walls and props behind it. Buildings can also put the smoke in shade.
- **Air between you and it.** Distant smoke fades into the scene fog like everything else.
- **Wind from one direction.** Wind belongs to the world, so turning an effect no longer turns its wind.
- **Walls and roofs.** Smoke flows around the boxes you give the stage, and spreads out under a roof.
- **Fire that lights the scene.** Firelight is amber and reaches nearby surfaces, so night scenes hold together.
- **Smoke that ages.** Young smoke is knotted. Small swirls merge into larger ones as it rises, then clear air tears it apart.
- **Limits.** Smoke sees at most six nearby solids, each treated as a box. Shadows need CinderStage and lights or an environment map in the scene.

## High explosive

![High explosive now, five moments](HighExplosive.jpg)
*Now: 0.03, 0.12, 0.5, 1.5 and 3.5 seconds*

![High explosive before, five moments](HighExplosive-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds after the blast*

**In real life**

- The flash is over almost at once. Most of what you see is smoke and soil.
- The cloud becomes round and brown, coloured by the ground it dug up.

**What was wrong**

- The best smoke in the library at 0.3 seconds.
- The fingers are too even, like crystals. Real ones vary a lot in length and thickness.
- At the end the cloud looks like dry grass instead of drifting dust.

**What changed**

- The flash is gone in a tenth of a second.
- Fingers differ in length and thickness, wander, then fold into round billows.
- A low surge of dust runs along the ground. Its colour and amount follow the surface.

**In a scene:** Grey smoke at noon, warm at sunset. Dust drifts downwind and throws a real shadow.

Sources: [Photos of controlled detonations](https://commons.wikimedia.org/w/index.php?search=controlled+detonation+explosive+ordnance+disposal&title=Special:MediaSearch&type=image)

## Fuel tanker

![Fuel tanker now, five moments](FuelTanker.jpg)
*Now: 0.1, 0.6, 1.5, 3 and 5 seconds*

![Fuel tanker before, five moments](FuelTanker-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds after the tank bursts*

**In real life**

- By the standard safety formula, 2 tonnes of burning fuel makes a ball about 73 m wide that lasts about 6 seconds. 20 tonnes gives about 157 m and 12 seconds.
- It spreads on the ground first, then lifts off and rolls into a cap.

**What was wrong**

- The climb and the black cap at the end are strong.
- At 1 second the ball is one flat yellow. The dark folds that give it depth are missing.
- The torn plates are nearly all the same size and shape.

**What changed**

- The fireball starts wide and low, climbs, rolls into a cap and leaves a trunk of black smoke.
- Soot forms in patches while the folds still burn, so the ball has depth.
- The tank tears along uneven seams into curled plates of many sizes.

**In a scene:** The cloud leans with the wind. Rain weakens the fuel fire left on the ground.

Sources: [TekRisk, fireball size and duration formulas](https://tekrisk.com/en/docs/risk-models/fire-ball), [Photos of training fireballs](https://commons.wikimedia.org/w/index.php?search=explosion+fireball+training&title=Special:MediaSearch&type=image)

## Car explosion

![Car explosion now, five moments](VehicleExplosion.jpg)
*Now: 0.05, 0.4, 1, 2.2 and 4 seconds*

![Car explosion before, five moments](VehicleExplosion-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds after the first blast*

**In real life**

- The body shell stays in one piece and keeps burning. Glass, hood, doors and trim are what fly.
- The smoke is black, thick and starts right at the flames.

**What was wrong**

- The two blasts and the sparks are exciting.
- The whole car breaks into beams, so nothing is left that looks like a car.
- The fires afterwards look like separate campfires with a purple edge at the bottom.
- It is the slowest effect: 19.9 ms a frame at 1080p on this PC. 60 fps needs 16.7.

**What changed**

- A burnt shell stays behind and keeps burning. The roof domes, then the panels sag.
- One connected fire runs the length of the body and turns straight into thick smoke.
- Hood, glass, doors and trim fly off and stay on the ground.

**In a scene:** The wreck lights the ground around it, and its smoke shades the concrete.

Sources: [Photos of burning cars](https://commons.wikimedia.org/w/index.php?search=car+on+fire+burning+vehicle&title=Special:MediaSearch&type=image)

## Fuel explosion

![Fuel explosion now, five moments](Explosion.jpg)
*Now: 0.05, 0.35, 1, 2.2 and 4 seconds*

![Fuel explosion before, five moments](Explosion-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds*

**In real life**

- Fire and black smoke exist side by side. Bright pockets sit right next to soot from the first moment.
- The smoke keeps growing, drifts with the wind and thins out from its edges.

**What was wrong**

- The opening is good: strong shape, good heat.
- It goes from all fire to all smoke, with almost no stage in between.
- Late smoke shrinks and turns see-through. The stem becomes a smooth pipe.
- A thick pale dust ring appears on wet concrete, where there is no dust.

**What changed**

- Fire and soot share the cloud from the first moment.
- Old smoke keeps its size and tears into banks instead of shrinking away.
- The stem pinches, bulges and breaks up instead of standing like a pipe.

**In a scene:** Concrete gives little dust, soil gives a lot, and wet ground gives almost none.

Sources: [Photos of training fireballs](https://commons.wikimedia.org/w/index.php?search=explosion+fireball+training&title=Special:MediaSearch&type=image)

## Meteor impact

![Meteor impact now, five moments](MeteorImpact.jpg)
*Now: 0.25 before impact, then 0.05, 0.6, 1.6 and 3.5 seconds*

![Meteor impact before, five moments](MeteorImpact-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds after impact*

**In real life**

- A plume of hot vapour comes first. Then a cone-shaped curtain of debris spreads up and out.
- The curtain is one thin, continuous sheet that widens and then falls.

**What was wrong**

- The entry, the trail and the flash are good.
- The curtain is broken into a few separate slabs that look like planks.
- The dust is gone by 4.4 seconds, and the crater looks like a pile of gravel.

**What changed**

- The stone flies straight and leaves a trail that stays in the air.
- The debris is one thin cone that tears into threads only at its top edge.
- The crater is a bowl with a raised rim, and the dust lingers.

**In a scene:** The trail and dust take the colour of the sky. The crater stays lit by the scene.

Sources: [NASA Deep Impact mission, cratering](https://deepimpact.astro.umd.edu/science/cratering.html)

## Nuclear cloud

![Nuclear cloud now, five moments](Nuclear.jpg)
*Now: 0.3, 1.5, 3, 5 and 7 seconds, sped up*

![Nuclear cloud before, five moments](Nuclear-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds, sped up*

**In real life**

- The ball rolls into a ring as it rises, and air is pulled up through the middle.
- The stem is mostly dirt sucked up from the ground. It is thinner than the cap.
- The cloud starts reddish brown, then turns white as water condenses.
- In humid air a white dome can form, turn into a ring and vanish within a second or so.

**What was wrong**

- The first second is excellent.
- The stem is too short, too wide and looks like it is on fire.
- It ends dark grey, when the real cloud turns pale.
- The white ring is a flat disc that hangs around too long.

**What changed**

- A rolling ring with a hot underside.
- A slender stem of ground dust that reaches the cloud late.
- Reddish brown at first, then white from the top down. A white dome snaps in, becomes a ring and vanishes.

**In a scene:** The cap is lit by the real sun direction and fades into the haze with distance.

Sources: [Glasstone & Dolan, The Effects of Nuclear Weapons, chapter 2](https://atomicarchive.com/resources/documents/effects/glasstone-dolan/chapter2.html), [Photos of the Upshot-Knothole tests](https://commons.wikimedia.org/w/index.php?search=nuclear+test+mushroom+cloud+Upshot-Knothole&title=Special:MediaSearch&type=image)

## Lightning

![Lightning now, five moments](Lightning.jpg)
*Now: 0, 0.04, 0.09, 0.2 and 0.5 seconds*

![Lightning before, five moments](Lightning-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 3.3 seconds after the strike*

**In real life**

- A flash is usually three to five strokes, about 40 to 50 thousandths of a second apart. That is the flicker you see.
- A faint branching path comes down first. The bright stroke then runs through it.

**What was wrong**

- The shape of the bolt and its branches is very good.
- The main stroke fades slowly over about a second, and its one repeat comes more than a second later, so there is no real flicker.
- The sparks at the ground look like a firework.

**What changed**

- A leader steps down first, then several sharp strokes follow, tens of milliseconds apart.
- Branches light only on the first stroke.
- Smaller, thinner sparks at the ground.

**In a scene:** Every stroke lights the ground and objects around it.

Sources: [The physics of lightning](https://sciencedirect.com/science/article/abs/pii/S037015731300375X)

## Fire tornado

![Fire tornado now, five moments](FireTornado.jpg)
*Now: 0.5, 1.5, 2.5, 3.8 and 5.5 seconds*

![Fire tornado before, five moments](FireTornado-before.jpg)
*Before: 0.06, 0.3, 1, 2.4 and 4.4 seconds after it forms*

**In real life**

- A thin, wavy rope of fire, many times taller than it is wide.
- It grows out of a burning area, with flames leaning in towards it.

**What was wrong**

- The twist and movement are believable.
- The bottom is a wide skirt, and only two ribbons are visible.
- The smoke looks like a glass tube around the fire.
- It stands on bare ground with nothing feeding it.

**What changed**

- A slender rope that bends, breaks and joins again.
- Fire on the ground feeds it, drawn inward in curved arms.
- Smoke peels off in torn sheets and becomes an ordinary column higher up.

**In a scene:** The top bends with the wind. The rope leaves a scorched patch.

Sources: [Photos of fire whirls](https://commons.wikimedia.org/w/index.php?search=fire+whirl&title=Special:MediaSearch&type=image)

## Wildfire

![Wildfire now, five moments](Wildfire.jpg)
*Now: 1, 2.5, 4, 6 and 8 seconds*

![Wildfire before, five moments](Wildfire-before.jpg)
*Before: 0.6, 1.4, 2.2, 3 and 3.8 seconds*

**In real life**

- Fires pulse. A fire 4 m wide pulses about 0.75 times a second.
- The front moves and leaves black, smoking ground behind it.

**What was wrong**

- The colour and the wind lean are good.
- All the flames have the same height and angle, like brushed hair.
- The front does not move, and the grass under it does not burn.

**What changed**

- Tall tongues stand where fuel is deep, with low gaps between them.
- A broken front with burnt ground behind it.
- A thick smoke column, lit from below, that softens as it rises.

**In a scene:** It lights the grass at night. The smoke shades the field and turns gold at sunset.

Sources: [Flame pulsing and fire width](https://sciencedirect.com/science/article/pii/S0082078496803754)

## Campfire

![Campfire now, five moments](Campfire.jpg)
*Now: 1 to 5 seconds*

![Campfire before, five moments](Campfire-before.jpg)
*Before: 0.6, 1.4, 2.2, 3 and 3.8 seconds*

**In real life**

- A fire half a metre wide pulses about twice a second.

**What was wrong**

- Already one of the most real ones.
- The flames wobble but do not pulse.
- The upper flames turn pink, and the logs do not glow enough.

**What changed**

- Flames neck and bulge as rings of air roll up around them.
- Tips cool to deep orange and never turn pink.
- Glowing coals and a thin column of pale wood smoke.

**In a scene:** The smoke follows the wind and spreads under a roof. Rain knocks the flames down.

Sources: [Flame pulsing and fire width](https://sciencedirect.com/science/article/pii/S0082078496803754)

## Candle

![Candle now, five moments](Candle.jpg)
*Now: 1 to 5 seconds*

![Candle before, five moments](Candle-before.jpg)
*Before: 0.6, 1.4, 2.2, 3 and 3.8 seconds*

**In real life**

- A blue foot, a dark area by the wick and a smooth bright top.

**What was wrong**

- The shape is right.
- The bright part is one flat white-yellow, so the dark zone by the wick is lost.

**What changed**

- A softer brightness curve brings back the dark zone by the wick.
- A blue foot and a wax body that glows near the flame.

**In a scene:** The flame leans with the wind and lights only what is close.

## Rocket engine

![Rocket engine now, five moments](Afterburner.jpg)
*Now: 0.3, 1, 2, 3 and 4 seconds*

![Rocket engine before, five moments](Afterburner-before.jpg)
*Before: 0.6, 1.4, 2.2, 3 and 3.8 seconds*

**In real life**

- The exhaust holds a pattern of evenly spaced bright spots, brightest where the gas is squeezed.

**What was wrong**

- The engine model and first diamond are strong.
- Only two or three bright spots, and the rest turns into pink brushed streaks.

**What changed**

- Even bright diamonds that weaken and blur with distance.
- A clear blue core with torn, turbulent edges.

**In a scene:** The exhaust lights the ground below. Heat bends the picture behind it.

Sources: [Shock diamonds and Mach disks](https://aerospaceweb.org/question/propulsion/q0224.shtml)

## Spectral fire

![Spectral fire now, five moments](Spectral.jpg)
*Now: 1 to 5 seconds*

![Spectral fire before, five moments](Spectral-before.jpg)
*Before: 0.6, 1.4, 2.2, 3 and 3.8 seconds*

**In real life**

- This one is fantasy. The nearest real thing is a flame coloured by metal salts.

**What was wrong**

- Nice movement and glow.
- It is one flat teal, so it looks like coloured smoke.

**What changed**

- A blue base, a green body and pale edges.
- Thinner sheets of flame that fold and part.

**In a scene:** It throws its own colour on the ground and nearby objects.
