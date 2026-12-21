# Cinder scenery and texture credits

The built-in OpenAI ImageGen tool produced these source assets. WebP compression keeps the offline build small. The seven scene previews in thumbs are frame captures from Three.js. The fire, dust, hot air, smoke, sparks and interactive lighting are rendered by the shaders. The atmospheric backgrounds wrap around the camera as a pair of still panoramas per location. They have no translational parallax.

## Front panorama prompts

Each prompt joins this shared prefix with the location paragraph. The dimensions in the prompt express the requested aspect ratio. The packaged panoramas are 2172 × 724.

Use case: photorealistic-natural. A single ultra wide 3:1 landscape cylindrical panoramic environment map for a 3D video game, 3072x1024. One seamless level horizon, horizontal center line at exactly 50% image height, camera level pointing straight ahead, not down or up. Broad filmic panorama. World class cinematic photography, authentic natural materials, finely detailed in the distance, moody deep luminous atmospheric perspective. It is an empty location plate; the main subject will be added in 3D later. No close up foreground subjects, no people, vehicles, fire, flame, sparks, text, markings, logos, borders or letterboxing.

### Campfire.webp

Blue hour, moonlit alpine lake in the wild, snow dusted jagged mountain peaks in far distance in the central third, silver mist clinging to the surface of the lake, small bright moon to the right of the mountain group, sweeping pale cloud strands and a night sky with subtle stars. Near-black tall pine trees framing the left and right sides, foot of the trees disappearing in blue fog. View from a gravel shoreline of the lake. Lower half still dark water reflecting the mist and mountains, dark stony shore at very bottom. Cool navy midnight blues and graphite, shadows nearly black, soft glancing light catching the fine edges of the trees. Beautiful wild tranquility.

### Explosion.webp

A deserted industrial proving ground on the docks, expansive flat open empty airport tarmac of rain-soaked concrete in foreground taking lower half, strong blue-grey overcast storm light, a distant low line of fuel silos and industrial buildings, three cranes, steel catwalks and some small amber and white practical lamps at the horizon reflecting in the wet ground. Open space in center, silhouettes more prominent near the edges. Cinematic thriller at blue hour, ominous billowing clouds, some lighter cool sky at horizon for separation. Ground dark wet and reflective and empty all the way to horizon.

### Candle.webp

Deeply out-of-focus interior of a richly ornamented gothic cathedral nave in the dark blue evening. Incredibly shallow depth of field with authentic large round cinematic bokeh orbs, glowing colored shafts of stained glass windows high above in distant background, muted sapphire, garnet, and antique golden light. Large dark stone columns, dramatic deep shadows, warm groupings of golden AMBER luminous bokeh balls along lower third and edges like distant soft round Christmas lights. Mostly dark near center behind future subject. No sharp subject, all surfaces dreamy and out of focus, lens set to macro f/1.2.

### Afterburner.webp

Inside a cavernous high tech industrial jet engine test hangar with a deep cool blue palette, dark midnight navy ceiling. Soft cinematic slightly defocused background, steel girders and rows of cobalt work lights in a dim haze, a few tiny amber status lights. Far wall ribs, orange yellow metal gantry walkways along the far wall. Dark empty expansive polished concrete floor in lower half reflecting overhead cool white fluorescent strip lights. Large empty dark central space for future subject. No engines or machinery in foreground.

### Spectral.webp

An ancient ruined abbey lost in a verdant rainforest by a lake, moss and ferns growing over broken ornamental gothic columns, archways obscured by clinging teal fog. Twilight silvery pale turquoise moonlight filtering through the leaves, volumetric rays, blue hour mist between layers of ruin, depth of field. Dark, mysterious, richly textured cinematic fantasy realism like an archaeological site, restrained desaturated palette. Frame with dark vines and columns on either side, soft shafts of light through trees at center, lower half ground covered in ruined paving and plants.

### Wildfire.webp

A remote open empty rolling countryside at late sunset in northern California. Dry hills covered by short amber grass, solitary gnarled old oak trees in silhouette far away on the ridgeline, distant smoky layer of hills. Low sun near left third casting glancing light over the grass. A dramatic amber and coral horizon, deep blue graphite sky with rich, high towering clouds catching red afterglow, wind and weather, strong cinematic contrast. Lower half dry ochre prairie, no objects. Absolutely no signs of a fire in this view.

## Reverse panorama prompts

Each request used the front panorama of its own scene as an image reference and this shared prefix.

Use case: photorealistic-natural. Make a new photograph of the OTHER SIDE of the same environment shown in the reference, as though you have turned around 180 degrees. Extremely wide 3:1 landscape panorama, 3072 x 1024 pixels, straight level horizon, same scale, exact same color palette and lighting, same horizon height as reference. One continuous photorealistic cinematic environment map for a 3D program. New view, same time and setting. Empty location, no vehicles, no people, no animals, no central hero object, no flames, text or logos.

### CampfireBack.webp

Looking away from the moon and deeper into a misty forest of tall black pines and wet boulders on the dark gravel shore. The edges on both extremes of the view must have dense black pine trees like those at the edges of the reference. Blue silver mist and shafts of light between dark textured pine trunks, fading into depth, a patch of the mountain peaks glimpsed through thinned trees. No visible moon or reflection of it.

### WildfireBack.webp

Turned AWAY FROM the sunset, looking east. Vast empty dry golden rolling grassland, scattered distant oak trees, receding hazy hills at exactly half image height, a dramatic cloud sky lit from behind the camera with an amber-pink evening glow, rich dark blue and coral tones. No visible sun, moon or bright point of light, NO sunset disc. Stronger amber light near right edge matching the left edge of reference.

### SpectralBack.webp

Look through towering, elegant moss-covered open gothic arches toward misty dense rainforest. A darkened overgrown cloister of broken stone carved columns with vines on the side facing away from the moon. Dense tropical vegetation at edges. Eerie quiet, cold blue teal. No moon or light source visible.

### CandleBack.webp

At the other end of the interior of this candlelit cathedral, a blurry stone arch soaring into the deep shadow high above the entrance, flanked by diffused golden lights, a hint of intricate architecture, gentle circles of soft golden bokeh, blue shadow. Exactly the same amount of defocus as the reference, nothing is in focus, f/1.2 macro lens. No people and no individual candle flames.

### AfterburnerBack.webp

The other end of the cavernous jet-engine hangar, a massive closed dark steel roller door occupies almost the whole wall flanked by steel cross braces and overhead blue-white lights on each side. Reflections on the empty concrete floor, gantry and small lamps at edges. No aircraft, people, or lettering.

### ExplosionBack.webp

Standing on the wet tarmac facing another section of the industrial harbor. A long, low, blue metal steel warehouse at center, very far in the distance, far beyond the massive empty reflective tarmac. Subtle small yellow industrial lamps at the base of the warehouse and lit against the steel catwalks on the left, some pipe racks, steel gantries and fuel tanks on the right. Dramatic dark clouds. Buildings low at horizon at exactly 60 percent down the image, same flat empty reflective wet concrete underfoot taking 40 percent of the image.

## Atlas.webp

Use case: photorealistic-natural. A square 2048 by 2048 texture atlas with exactly four distinct square textures in a perfect 2 by 2 grid. No divider, gaps, borders, labels or text. EXACT perpendicular orthographic view, each quadrant fully filled edge to edge with a different single flat repeating material, flat diffuse light, uniform sharp focus, high frequency true photographic detail like a photogrammetry scan used for PBR games. TOP LEFT: pure surface of charred log bark like shou sugi ban, vertical wood grain, deep natural irregular cracks between burnt charcoal blocks, dusty gray carbon scales and flaky char, matte dark umber streaks of raw wood. A grid of about 11 by 6 larger blocks of heavily fractured wood. No glowing embers. TOP RIGHT: Alpine forest soil, dark gray brown silt mixed with small gray granite pebbles, dry scattered pine needles, broken twigs and tiny leaf fragments. BOTTOM LEFT: Coarse pitted weathered gray granite rock, black streaks and tiny quartz specks, natural fractures and worn patches. Flat surface of a single boulder. BOTTOM RIGHT: exquisite ancient symmetrical Celtic bas relief of elaborate interwoven vines, knots and leaves embossed on aged dark bronze with golden edges and teal verdigris tarnish. Gently chipped, intricate, richly detailed.

## Nuclear

These are the full prompts for the desert location and the separate concept frame. The studio uses the two empty desert plates. Its explosion is rendered in WebGL.

### Nuclear.webp

Use case: photorealistic-natural. Generate a single 3:1 very wide panoramic plate of a completely empty desert landscape, 3072x1024. Cinematic photoreal background texture for a Three.js environment, a majestic REMOTE DRY SALT FLAT found in the southwest American high desert at blue hour. The camera stands on a gently elevated patch of dark sandstone with an immense panoramic, far-reaching view of an empty level plain below. Long low mesas and overlapping thin serrated mountain ridges in distant atmospheric blue haze on the horizon at exactly 63 percent of image height, middle third of the panorama especially open, distinctive butte shapes toward left and right outer thirds. Bottom 37 percent dead flat ashen brown dry lake bed, cooler grey patches, an eroded snaking dry channel in the plain, scarce muted sage at bottom corners and low rubble, no large near objects. Top 63 percent deep moody slate blue and cyan dusk sky with thin broken layers of altostratus, wispy atmosphere glowing in a lemon-peach band just above the horizon, open sky in center, a few bolder deep graphite clouds near the top, detailed and very natural. Sun is below frame. Sweeping horizontal epic beauty. Real photography on a large film camera, natural detail and depth, fine texture. This is a pristine empty landscape plate for adding animated elements later. Absolutely no explosions or fire, no smoke plumes, no bright sun or moon, people, text, lights, buildings, vehicles, or roads, no letterboxing, no borders.

### NuclearBack.webp

Use case: photorealistic-natural. A single 3:1 wide horizontal panoramic environment texture for a realistic game. Cinematic large format landscape photo of the opposite end of a vast dry salt flat, seen from one side of the basin, facing rugged low sandstone cliffs and distant indigo blue mountains at the horizon. A group of isolated dramatic dark sandstone buttes well to the left of center, falling away to continuous gentle hills to the right. Absolutely enormous wide open plain. Horizon at exactly 63 percent down. Top 63 percent is a moody deep slate teal and midnight blue sky at the blue hour, beautiful thin bands of wispy grey high clouds and a slightly luminous pale dusty apricot layer of haze silhouetting the distant ridges, no visible direct light source. Lower 37 percent ashen brown dry lake bed with pale patches, sand, flecks of dry grass and scattered sage, a few rocks only at the very bottom. Camera elevated slightly above plain, lens level. Natural earth colors with muted shadows, natural atmospheric depth, epic spaciousness, detailed film photography, cinematic wide aspect ratio. Clean empty landscape plate for animation. No explosion, fire, dust cloud, smoke plumes, lightning, stars, sun, moon, structures, roads, people or vehicles. No text, logos, borders, or letterboxing.
