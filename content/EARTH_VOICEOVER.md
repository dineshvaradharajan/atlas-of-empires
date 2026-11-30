# The Earth's side of the timeline: voice-over script

A narration for the home page's timeline from the Earth's formation (4,567 million years ago) to the join with World history
at 10,000 BCE, cue by cue, for recording or speech synthesis. Written 29 November 2026 against commit `83a50ae`
(`public/one/one.js`, `public/data/earth-history.json`). Every fact is taken from the atlas's own Earth data; the record
it comes from is named under each cue, so a change to the data can be carried into the script.

There are two versions:

- **Part 1, the narration on the page (81 lines, about 12 minutes of speech).** It covers the whole timeline: every period
  band, all 18 turning points, and the highlights of the six Earth stories (the Cambrian explosion, life moving onto land, the
  Great Dying, the dinosaurs, the age of mammals, and human evolution). It is recorded and plays with the play button, which
  slows each stretch of the timeline just enough for its lines.
- **Part 2, the narrated tour (about 19 minutes, not recorded).** Longer passages at fewer points, told the way a
  documentary narrator would tell them. Kept as a source of fuller wording; nothing plays it.

Both are written to be heard, not read: whole sentences, joined by "and", "then" and "but", with rounded numbers ("about 539
million years ago", not "538.8"), and no line that stops dead.

## How the timeline plays (what the cue times are based on)

- The Earth's side is one strip, `X(ma)` from 0 (4,567 million years ago) to 1 (the join, 10,000 BCE, which the code puts at
  12,026 years ago). The strip is not linear in time: it follows the Earth history page's scale (`STOPS` in `one.js`), so a
  billion years of the Precambrian get about as much room as 25 million years of the Cenozoic.
- **Play** (`#play`, or `#pPlay` on a phone) moves the time by `dt / 80` of the strip per second (`frame()` in `one.js`).
  The whole Earth's side therefore takes **80 seconds**, whatever the screen. A cue's time into playback is `80 × X(ma)`.
- At the end of the strip the page calls `enterHistory(-10000)`: the globe opens out into the flat map in 1.2 seconds, and play
  goes on through World history at `dt / 70`, 70 seconds from 10,000 BCE to 2026. Its first band, "Before the first states"
  (10,000 to 3400 BCE), lasts about 9.8 seconds, so the last line can run a few seconds past the join.
- Pressing play on World history's present day sends the reader back to 4,567 million years ago first (`setPlaying`). To start a
  recording at the very beginning, open `/#earth/4567` and press play.
- What the reader sees as the time passes: the period's name, rank and tagline on the card; a **turning point** box whenever the
  time is within 0.006 of the strip from one of the 18 diamonds (`MILES`), which during play is about one second each; and a
  note on how far to trust the map: an artist's impression before 540 million years ago, a rough map back to 300 million, a
  PALEOMAP reconstruction (Scotese and Wright 2018) after that.

How long each part of the strip lasts during play:

| Part of the strip | Bands (colour) | Seconds into play | Lasts |
|---|---|---|---|
| Hadean eon | `#AE027E` | 0.0 to 2.8 | 2.8 s |
| Archean eon | `#F0047F` | 2.8 to 6.9 | 4.1 s |
| Proterozoic eon: Paleoproterozoic, Mesoproterozoic, Tonian, Cryogenian, Ediacaran | `#F74370`, `#FDB462`, `#FEBF4E`, `#FECC5C`, `#FED96A` | 6.9 to 17.1 | 10.2 s |
| Paleozoic era: Cambrian to Permian | `#7FA056`, `#009270`, `#B3E1B6`, `#CB8C37`, `#67A599`, `#F04028` | 17.1 to 38.2 | 21.1 s |
| Mesozoic era: Triassic, Jurassic, Cretaceous | `#812B92`, `#34B2C9`, `#7FC64E` | 38.2 to 58.5 | 20.3 s |
| Paleogene: Paleocene, Eocene, Oligocene | `#FDA75F`, `#FDB46C`, `#FEC07A` | 58.5 to 68.2 | 9.7 s |
| Neogene: Miocene, Pliocene | `#FFFF00`, `#FFFF99` | 68.2 to 75.5 | 7.3 s |
| Pleistocene, to the join | `#FFEFAF` | 75.5 to 80.0 | 4.5 s |

The Holocene band (`#FEEBD2`) has no width on this side: it starts 11,700 years ago, after the join. The Earth's side ends in the
Pleistocene, in the last cold snap of the ice age (the Younger Dryas, 12,900 to 11,700 years ago).

Spoken lengths below assume an unhurried narrator: **150 words a minute** (2.5 words a second), with numbers counted as they are
said ("4.54 billion" is four words), plus a short breath at each comma, colon or semicolon (0.2 s) and a longer one at each full
stop or question mark inside a passage (0.4 s).

## Part 1: the narration on the page

81 lines, from the Earth's formation to the join at 10,000 BCE, recorded and played with the play button. Every period band
on the timeline has at least one line, every turning point (diamond) has its own, and the six Earth stories each give several:
the Cambrian explosion (Mistaken Point, Dickinsonia, the first shells, the first burrows, eyes and trilobites, Haikouichthys, the
Burgess Shale), life moving onto land (the first spores, Cooksonia and millipedes, the first forests, Tiktaalik, seeds, flight,
shelled eggs, the coal forests' collapse), the Great Dying (the Karoo, the Siberian eruptions, Meishan, Lystrosaurus, reptiles in
the sea, the Carnian rains), the dinosaurs (Ischigualasto, feathered dinosaurs, the Morrison giants, Archaeopteryx, the
titanosaurs, Hell Creek, the asteroid, the birds that survived), the age of mammals (Morganucodon, the rebound, the hothouse
horses and primates, the whales, the grazers and Ashfall, the two continents swapping animals, the mammoth steppe, the vanished
giants) and human evolution (Toumaï, Laetoli, the first tools, Homo, Homo erectus leaving Africa, the Neanderthal line, our
species, Sahul, the last Neanderthals, the Americas).

"Starts" is the time into a play-through from 4.57 billion years ago with the voice on: the timeline is slowed wherever a stretch
needs more time for its lines (`narrPlan` in `one.js`), so a full play-through takes about 13 minutes (781 seconds) instead of
80 seconds, with 11.9 minutes of speech. "Length" is the recording's own length. Each line's facts come from
`public/data/earth-history.json`: the period's card (`units`), the turning point's record (`events`, `origins`) or the story
chapter of the same age (`stories`).

| # | Starts | Age | Lands on | Line | Length |
|---|---|---|---|---|---|
| 1 | 0:00 | 4.57 bn | Hadean · start | "This is the story of our planet, from the moment it formed to the end of the last ice age: four and a half billion years. So, let's begin." | 8.7 s |
| 2 | 0:09 | 4.57 bn | Hadean · 'Earth forms' | "The Sun is young, and around it swirls a disc of gas and dust. Out of that disc, the Earth grows." | 6.7 s |
| 3 | 0:17 | 4.51 bn | Hadean · the Moon | "Early on, something the size of Mars probably slams into the young Earth, and the debris gathers into the Moon. Back then, a day may have lasted only five hours." | 10.6 s |
| 4 | 0:28 | 4.4 bn | Hadean · oldest crystal | "At first the surface is molten rock. But it cools, and a crystal from Western Australia, 4.4 billion years old, hints at a solid crust, and probably water." | 10.9 s |
| 5 | 0:40 | 4.2 bn | Hadean · life? | "Life may already be starting, though no fossils survive from this time." | 4.8 s |
| 6 | 0:46 | 4.03 bn | Archean | "Four billion years ago the Archean begins: a world almost all ocean, under a dimmer Sun, with almost no oxygen in the air." | 8.7 s |
| 7 | 0:55 | 3.48 bn | 'Oldest fossils' | "In Western Australia, mounds built by mats of microbes 3.48 billion years ago are the oldest fossils most scientists accept." | 9.0 s |
| 8 | 1:05 | 2.9 bn | Archean · first ice age | "Somewhere in these seas, cyanobacteria begin to make oxygen from sunlight and water." | 5.7 s |
| 9 | 1:11 | 2.5 bn | Proterozoic · 'Oxygen rises' | "Two and a half billion years ago the Proterozoic begins, and oxygen builds up in the air for the first time. To many microbes it's a poison; others learn to breathe it." | 11.1 s |
| 10 | 1:23 | 2.43 bn | Paleoproterozoic · ice | "Around the same time the planet freezes, with ice reaching close to the equator." | 5.0 s |
| 11 | 1:29 | 2.02 bn | Paleoproterozoic · impacts | "Two giant asteroids strike, at Vredefort in South Africa and at Sudbury in Canada, leaving some of the oldest and largest scars on Earth." | 9.2 s |
| 12 | 1:39 | 1.8 bn | Paleoproterozoic · Columbia | "Small continents collide and merge into a supercontinent called Columbia." | 4.6 s |
| 13 | 1:45 | 1.65 bn | 'Complex cells' | "And by 1.65 billion years ago, fossils from China show a new kind of cell, one with a nucleus: the kind every animal, plant and fungus is built from." | 11.1 s |
| 14 | 1:57 | 1.6 bn | Mesoproterozoic | "Then comes a long calm that geologists call the Boring Billion, with days only about nineteen hours long." | 7.0 s |
| 15 | 2:04 | 1.1 bn | Mesoproterozoic · Rodinia | "Columbia breaks up, and its pieces gather again as Rodinia. And a red seaweed in Arctic Canada becomes the first living thing known to reproduce by sex." | 10.5 s |
| 16 | 2:16 | 1 bn | Tonian | "In the Tonian, Rodinia sits across the equator, until it begins to tear apart." | 5.2 s |
| 17 | 2:22 | 717 M | Cryogenian · 'Snowball Earth' | "Then comes the deep freeze, the coldest the Earth has ever been. Twice, ice spreads from the poles until glaciers reach the sea at the equator." | 9.3 s |
| 18 | 2:32 | 660 M | Cryogenian · thaw | "Each freeze ends when volcanoes have pumped out enough carbon dioxide, and then the ice melts fast." | 6.3 s |
| 19 | 2:39 | 635 M | Ediacaran | "After the thaw, the seas gain oxygen, and life begins to grow larger." | 4.7 s |
| 20 | 2:44 | 570 M | Ediacaran · Mistaken Point | "On a deep, dark sea floor in what's now Newfoundland stand feathery fronds, among the oldest large living things known." | 7.9 s |
| 21 | 2:53 | 558 M | Ediacaran · Dickinsonia | "In shallow seas, flat ribbed Dickinsonia feed on mats of microbes: the oldest animals proved by chemistry." | 7.6 s |
| 22 | 3:02 | 550 M | Ediacaran · first shells | "Then come the first hard shells, some with holes drilled through them. Armour and attack have begun their long race." | 7.1 s |
| 23 | 3:09 | 538.8 M | Cambrian · 'Cambrian explosion' | "About 539 million years ago, animals start burrowing into the sea floor, and the Cambrian begins. In about 20 million years, most of the main groups of animals alive today appear. From here on, the globe shows the real continents, reconstructed." | 16.9 s |
| 24 | 3:27 | 521 M | Cambrian · eyes | "Trilobites appear, with compound eyes. Eyes change everything: hunters can spot prey from afar, and prey need shells, spines and places to hide." | 11.1 s |
| 25 | 3:39 | 518 M | Cambrian · Chengjiang | "In China lives Haikouichthys, with a head, gills and a stiff rod down its back: the body plan of every animal with a backbone, including us." | 10.4 s |
| 26 | 3:50 | 508 M | Cambrian · Burgess Shale | "And in the Canadian Rockies, the Burgess Shale keeps some of the strangest animals ever found, like Opabinia, with five eyes and a long trunk ending in a claw." | 10.0 s |
| 27 | 4:01 | 486.9 M | Ordovician | "In the Ordovician, life in the sea multiplies several times over, and the seas stand about 200 metres higher than today." | 7.6 s |
| 28 | 4:09 | 470 M | 'Plants reach land' | "And about 470 million years ago, tiny spores show that plants have reached the land, which until now has been bare rock, sand and mud." | 10.0 s |
| 29 | 4:20 | 445 M | 'Extinction' (Ordovician) | "Then ice spreads over Gondwana at the South Pole, and about 85 percent of the species in the sea die out: the first of the five great mass extinctions." | 10.6 s |
| 30 | 4:32 | 443.1 M | Silurian | "In the Silurian the ice melts, the seas flood back and coral reefs spread. Fish with jaws appear." | 6.8 s |
| 31 | 4:39 | 430 M | Silurian · Cooksonia | "On land stands Cooksonia, a few centimetres tall, with a strand in its stem to carry water. Millipedes follow the plants ashore." | 9.0 s |
| 32 | 4:49 | 419.6 M | Devonian | "The Devonian is the age of fishes: armoured placoderms, early sharks, and fish with fleshy, lobed fins." | 7.1 s |
| 33 | 4:57 | 390 M | Devonian · first forests | "About 390 million years ago the first forests rise, and as they spread, carbon dioxide in the air falls steeply." | 8.4 s |
| 34 | 5:06 | 375 M | 'Four-legged animals' | "In streams in what's now Arctic Canada lives Tiktaalik, a fish with a neck, and wrist bones inside its fins: the body of a four-legged animal taking shape inside a fish." | 10.9 s |
| 35 | 5:18 | 372 M | 'Extinction' (Devonian) | "Then, twice, the seas run short of oxygen, and the great reefs die. But the four-legged animals come through, and plants evolve seeds, which free them from damp ground." | 11.1 s |
| 36 | 5:30 | 358.9 M | Carboniferous | "In the Carboniferous, vast swamp forests of giant clubmosses and tree ferns lay down the peat that becomes much of the world's coal." | 8.4 s |
| 37 | 5:39 | 335 M | Carboniferous · Pangaea | "From about 335 million years ago the continents come together into one supercontinent, Pangaea, and ice sheets grow over the south." | 9.8 s |
| 38 | 5:50 | 325 M | Carboniferous · flight | "Insects become the first animals to fly, and some grow huge: griffinflies with wings about 70 centimetres across." | 8.2 s |
| 39 | 5:59 | 315 M | Carboniferous · shelled eggs | "Animals evolve eggs with a shell, so their young can grow far from water. Reptiles and mammals descend from these egg-layers." | 8.2 s |
| 40 | 6:08 | 305 M | Carboniferous · forests break up | "Then the tropics dry out, and the great rainforests break up into patches." | 5.0 s |
| 41 | 6:14 | 298.9 M | Permian | "By the Permian, almost all the land is joined in Pangaea. The relatives of mammals rule, from the sail-backed Dimetrodon, which isn't a dinosaur, to the more mammal-like therapsids." | 11.8 s |
| 42 | 6:26 | 262 M | Permian · Karoo | "In the south, tusked plant-eaters are hunted by sabre-toothed gorgonopsians up to three and a half metres long." | 7.0 s |
| 43 | 6:34 | 252.2 M | Permian · Siberian Traps | "Then, in Siberia, lava pours out over millions of square kilometres, and buried coal and limestone, baked by magma, release enormous amounts of carbon dioxide." | 11.1 s |
| 44 | 6:46 | 251.9 M | 'The Great Dying' | "This is the Great Dying, the worst extinction in the history of life. In about 60,000 years, roughly four in five species in the sea are gone, and seven in ten species of land animals with backbones." | 13.4 s |
| 45 | 7:00 | 251.9 M | Triassic | "The Triassic opens on an emptied world. One survivor, the tusked Lystrosaurus, spreads so far that its bones turn up even in Antarctica." | 9.7 s |
| 46 | 7:10 | 248.4 M | Triassic · ichthyosaurs | "Reptiles take to the emptied seas, and on land the ruling reptiles split: one line leads to crocodiles, the other to dinosaurs and birds." | 9.1 s |
| 47 | 7:20 | 233 M | Triassic · the rains | "About 234 million years ago, huge eruptions bring a million years or more of rain, and when it's over, the dinosaurs are spreading." | 8.8 s |
| 48 | 7:30 | 231 M | 'First dinosaurs' | "In Argentina's Valley of the Moon we meet some of the first dinosaurs: Herrerasaurus, a hunter, and little Eoraptor, about ten kilograms." | 9.4 s |
| 49 | 7:40 | 205 M | 'First mammals' | "Mammals appear too, shrew-sized animals like Morganucodon. For 140 million years they'll stay small, and mostly come out at night." | 9.6 s |
| 50 | 7:51 | 201.4 M | Jurassic · 'Extinction' (Triassic) | "About 201 million years ago, as Pangaea starts to tear apart, eruptions set off another mass extinction, and in the Jurassic, dinosaurs take over the land." | 10.6 s |
| 51 | 8:02 | 160 M | Jurassic · feathers | "In China, small dinosaurs with feathered arms, legs and feet show that feathered, bird-like dinosaurs lived before the first birds." | 8.0 s |
| 52 | 8:11 | 152 M | Jurassic · giants | "The dinosaurs become giants: long-necked sauropods like Diplodocus, about 26 metres long, hunted by Allosaurus." | 7.9 s |
| 53 | 8:20 | 150 M | Jurassic · Archaeopteryx | "And in Bavarian lagoons lives Archaeopteryx, with feathered wings, but also teeth, clawed fingers and a long bony tail: halfway between a dinosaur and a bird." | 11.3 s |
| 54 | 8:32 | 143.1 M | Cretaceous | "In the Cretaceous the continents drift towards their places today, and the South Atlantic opens." | 6.5 s |
| 55 | 8:39 | 130 M | 'First flowers' | "About 130 million years ago the first flowers bloom. By the end of the period they dominate most landscapes, alongside the first known bees and butterflies." | 11.3 s |
| 56 | 8:51 | 101.6 M | Cretaceous · titanosaurs | "In Patagonia live the titanosaurs, the largest land animals known, some around 30 metres long and fifty tonnes or more." | 8.1 s |
| 57 | 9:00 | 94 M | Cretaceous · hothouse | "It's one of the hottest times in 500 million years, and the seas cover a third of today's land." | 6.4 s |
| 58 | 9:07 | 67 M | Cretaceous · Hell Creek | "In the last days of the dinosaurs, Tyrannosaurus rex, twelve metres long, hunts Triceratops and duck-billed dinosaurs among the palm trees." | 9.2 s |
| 59 | 9:17 | 66 M | 'Asteroid ends the dinosaurs' | "Then, 66 million years ago, an asteroid ten kilometres wide slams into the sea off Mexico. Darkness and cold follow, and about three quarters of all species die, including every dinosaur except the birds." | 14.8 s |
| 60 | 9:33 | 65.6 M | Paleocene | "Every bird alive today descends from those survivors. And the mammals, most no bigger than a cat, spread into an empty world." | 8.9 s |
| 61 | 9:42 | 56 M | Eocene | "56 million years ago, a burst of carbon warms the world by five to eight degrees, and the first modern primates and the earliest horses appear." | 9.4 s |
| 62 | 9:53 | 50 M | Eocene · India hits Asia | "India crashes into Asia, and the Himalayas begin to rise." | 4.6 s |
| 63 | 9:58 | 45 M | Eocene · whales | "Whales evolve from land mammals, from four-legged Pakicetus to Basilosaurus, eighteen metres long, with only tiny hind legs left." | 9.7 s |
| 64 | 10:09 | 33.9 M | Oligocene | "About 34 million years ago an ice sheet spreads across Antarctica, and the seas fall by around 55 metres. The world cools, and grasses spread where forests stood." | 12.2 s |
| 65 | 10:22 | 23 M | Miocene | "In the Miocene, apes appear and spread across Africa, Europe and Asia, and horses evolve teeth to grind tough grass." | 8.7 s |
| 66 | 10:31 | 12 M | Miocene · Ashfall | "Twelve million years ago, ash from a huge eruption buries more than a hundred rhinos at a waterhole in Nebraska." | 7.1 s |
| 67 | 10:39 | 7 M | Miocene · the human line | "And in Africa, around seven million years ago, our own story begins. A skull from Chad called Toumaï may come from one of the first apes to walk upright." | 10.3 s |
| 68 | 10:50 | 5.96 M | Miocene · Mediterranean | "The Mediterranean is cut off from the ocean, and much of it dries out, until the Atlantic bursts back in." | 6.8 s |
| 69 | 10:58 | 3.66 M | Pliocene · Laetoli | "At Laetoli in Tanzania, 3.66 million years ago, upright walkers leave footprints in volcanic ash, probably Lucy's kind." | 9.9 s |
| 70 | 11:08 | 3.3 M | Pliocene · first tools | "The oldest stone tools we know of, from Kenya, are 3.3 million years old, older than our own genus." | 7.3 s |
| 71 | 11:16 | 2.8 M | 'First humans' | "About 2.8 million years ago comes the first of our genus, Homo. At about the same time North and South America join at Panama, and their animals swap continents." | 11.4 s |
| 72 | 11:29 | 2.58 M | Pleistocene | "Now the ice ages begin, the cold coming and going again and again." | 5.2 s |
| 73 | 11:35 | 2.04 M | Pleistocene · Homo erectus | "Homo erectus appears, built for walking long distances, and by 1.8 million years ago humans have walked out of Africa." | 8.1 s |
| 74 | 11:44 | 430,000 yr | Pleistocene · Neanderthal line | "In Spain, bones 430,000 years old already have the faces of the Neanderthal line." | 6.5 s |
| 75 | 11:51 | 320,000 yr | 'Our species' | "About 315,000 years ago, in Morocco, lived the oldest known members of our own species. And we're not alone: Neanderthals, Denisovans and others share the world." | 11.8 s |
| 76 | 12:03 | 65,000 yr | Pleistocene · Sahul | "Our species spreads out of Africa, reaches Australia perhaps 65,000 years ago, perhaps 50,000, and mixes with the Neanderthals. Most people today carry a little of their DNA." | 13.3 s |
| 77 | 12:18 | 40,000 yr | Pleistocene · last Neanderthals | "By about 40,000 years ago, the Neanderthals are gone." | 4.0 s |
| 78 | 12:22 | 36,000 yr | Pleistocene · mammoth steppe | "Across the north stretches the mammoth steppe, a cold grassland from Spain to Canada, home to woolly mammoths, woolly rhinos and cave lions." | 9.7 s |
| 79 | 12:33 | 26,500 yr | Pleistocene · the coldest point | "At the coldest point of the last ice age, ice covers about a quarter of all land, and the sea falls more than 120 metres." | 8.4 s |
| 80 | 12:42 | 13,000 yr | Pleistocene · into the Americas | "People probably cross a land bridge from Siberia into the Americas. Then the ice begins to melt, and most of the ice-age giants disappear." | 9.3 s |
| 81 | 12:52 | 12,500 yr | the join, 10,000 BCE | "By ten thousand BCE, ours is the only kind of human left on Earth. The globe opens out, and World history begins." | 8.0 s |

## Part 2: the narrated tour

The timeline eases down into each cue's point, waits while the passage is spoken, and gathers speed again as the passage ends, so
neither the picture nor the voice stops dead. Each passage is written to hand on to the next ("And then…", "But…", "Meanwhile…").
"Into play" is where the point sits during ordinary playback; "tour clock" is where the passage starts if the timeline waits for
every passage before it, plus half a second's breath after each. The tour runs about 19 minutes (1137 seconds: 80 of playback and 1057 of holds).

<!-- cues: ma=… gives the point on the strip; the helper fills the timings -->

### E00 · before play · 4,567 Ma · the still globe <!-- ma=4567 hold=pre -->
*Spoken ≈ 26 s, before play is pressed*

> Imagine the whole history of the Earth laid out on a single line. Each coloured band is one of the ages that geologists have
> named, and each little diamond marks a turning point for life. We'll start at the very beginning, and follow the line all the
> way to ten thousand BCE, where World history picks up the story.

From: the timeline itself (`buildTimeline`, `MILES`).

### E01 · 4,567 Ma · Hadean eon begins <!-- ma=4567 -->
*Into play 0.0 s · tour clock 0:26 · spoken ≈ 27 s · band `#AE027E`*

> Our story begins about four and a half billion years ago, in a disc of gas and dust circling the young Sun. The first solid
> grains formed there 4,567 million years ago, and out of that disc, over some tens of millions of years, the Earth grew to almost
> its full size. Geologists call this first eon the Hadean.

From: `units.hadean.changes` (4567, 4540); `events.earth-forms`.

### E02 · 4,540 Ma · turning point "Earth forms" <!-- ma=4540 -->
*Into play 0.1 s · tour clock 0:54 · spoken ≈ 29 s*

> How do we know how old it is? Mostly from meteorites. In 1956 Clair Patterson dated them using uranium and lead, and the figure
> still used today is 4.54 billion years. Early on, something the size of Mars probably slammed into the young Earth, and the
> debris came together to form the Moon. Back then, a day may have lasted only five hours.

From: `events.earth-forms`; `units.hadean` (world, climate; change 4510).

### E03 · 4,404 Ma · the oldest mineral grain <!-- ma=4404 -->
*Into play 0.9 s · tour clock 1:24 · spoken ≈ 30 s*

> For a while, the surface was an ocean of molten rock. But slowly it cooled, a crust hardened, and water began to gather. Almost
> nothing survives from this time except a few tiny crystals. The oldest, a zircon from the Jack Hills of Western Australia, is
> 4,404 million years old, and its chemistry hints that there was already a solid crust, and probably liquid water.

From: `units.hadean` (world; change 4404).

### E04 · 4,031 Ma · Archean eon begins <!-- ma=4031 -->
*Into play 2.8 s · tour clock 1:57 · spoken ≈ 33 s · band `#F0047F`*

> The oldest rock that still survives, the Acasta Gneiss in northern Canada, is about four billion years old, and it marks the
> start of the Archean. Picture a world that's almost all ocean, scattered with volcanic islands and a few small patches of
> continent. The Sun was a fifth to a quarter dimmer than it is today, but carbon dioxide and methane kept the seas from freezing.
> And there was almost no oxygen in the air.

From: `units.hadean.changes` (4031); `units.archean` (world, climate).

### E05 · 3,480 Ma · turning point "Oldest fossils" <!-- ma=3480 -->
*Into play 4.3 s · tour clock 2:32 · spoken ≈ 32 s · pin: North Pole Dome, Pilbara*

> In this world, life gets going. In the Pilbara of Western Australia there are layered mounds of rock called stromatolites, built
> by mats of microbes 3.48 billion years ago, and most researchers accept them as the oldest fossils on Earth. There are older
> claims, from Greenland and Canada, but those are still argued over. And for the rest of the Archean, life stays tiny: single
> cells, and nothing more.

From: `events.pilbara-stromatolites`; `units.archean` (life).

### E06 · 2,500 Ma · Proterozoic eon, Paleoproterozoic era <!-- ma=2500 -->
*Into play 6.9 s · tour clock 3:07 · spoken ≈ 15 s · band `#F74370`*

> Two and a half billion years ago, the Proterozoic begins. Small continents drift together and collide, and by about 1.8 billion
> years ago they've built a supercontinent, which geologists call Columbia, or Nuna.

From: `units.paleoproterozoic` (world; change 1800).

### E07 · 2,400 Ma · turning point "Oxygen rises" <!-- ma=2400 -->
*Into play 7.2 s · tour clock 3:23 · spoken ≈ 32 s*

> Around 2.4 billion years ago, something new happens: oxygen starts to build up in the air and in the shallow seas. It's called
> the Great Oxidation Event. It came in fits and starts, and it was made by cyanobacteria, using sunlight and water. For many
> microbes oxygen was a poison, but others learned to breathe it. And at about the same time, ice spread all the way to the
> tropics.

From: `events.great-oxidation-event`; `units.paleoproterozoic` (climate; change 2426).

### E08 · 1,650 Ma · turning point "Complex cells" <!-- ma=1650 -->
*Into play 9.4 s · tour clock 3:57 · spoken ≈ 27 s · no pin (the place cannot be mapped this far back)*

> By about 1.65 billion years ago, fossils from North China show a new kind of cell, one with a nucleus. It's the kind of cell
> that every animal, plant and fungus is built from. The fossils themselves are tiny cases, most of them less than a tenth of a
> millimetre across, and nobody can say exactly what made them.

From: `events.first-eukaryotes`.

### E09 · 1,600 Ma · Mesoproterozoic era <!-- ma=1600 -->
*Into play 9.6 s · tour clock 4:24 · spoken ≈ 33 s · band `#FDB462`*

> Then the Earth settles into what's sometimes called the Boring Billion: a long, calm stretch with no known ice ages and very
> little oxygen. Columbia breaks apart, and its pieces slowly gather again into a new supercontinent, Rodinia. Near the end, about
> a billion years ago, a red seaweed called Bangiomorpha takes two big steps at once. Its body is made of many cells, and it's the
> first living thing we know of that reproduced by sex.

From: `units.mesoproterozoic` (world, life, climate; change 1047).

### E10 · 1,000 Ma · Tonian period <!-- ma=1000 -->
*Into play 11.4 s · tour clock 5:00 · spoken ≈ 22 s · band `#FEBF4E`*

> In the Tonian, Rodinia sits across the equator, surrounded by a single world ocean called Mirovia, and seaweeds and other cells
> with a nucleus slowly diversify. Then, late in the period, the supercontinent begins to stretch and tear apart. In fact, the
> name Tonian comes from the Greek word for stretch.

From: `units.tonian` (world, life).

### E11 · 717 Ma · turning point "Snowball Earth" (the Cryogenian begins at 720) <!-- ma=717 -->
*Into play 14.9 s · tour clock 5:26 · spoken ≈ 38 s · band `#FECC5C` · pin: Sturt Gorge, Adelaide*

> And then comes the deep freeze, the coldest time the Earth has ever known. Twice, ice spreads out from the poles until glaciers
> reach the sea even in the tropics. The first freeze, the Sturtian, lasts about 57 million years; the second, the Marinoan, is
> shorter. Did the whole ocean freeze over, or was there a strip of open water near the equator? Scientists still argue. Either
> way, each freeze ended once volcanoes had pumped out enough carbon dioxide, and then the ice melted fast.

From: `events.sturtian-glaciation`; `units.cryogenian` (world, climate).

### E12 · 635 Ma · Ediacaran period <!-- ma=635 -->
*Into play 15.9 s · tour clock 6:06 · spoken ≈ 30 s · band `#FED96A`*

> Once the ice has gone, the seas gain more oxygen. And from about 575 million years ago we find the first large living things:
> soft fronds, discs and quilted mats, some up to a metre long, with names like Charnia and Dickinsonia. Traces of fat preserved
> in Dickinsonia show that it was an animal. Meanwhile, the southern continents are welding together into one great landmass,
> Gondwana.

From: `units.ediacaran` (world, life; change 635).

### E13 · 538.8 Ma · Cambrian period, turning point "Cambrian explosion" <!-- ma=538.8 -->
*Into play 17.1 s · tour clock 6:37 · spoken ≈ 37 s · band `#7FA056` · pin: Fortune Head, Newfoundland*

> About 539 million years ago, at Fortune Head in Newfoundland, branching burrows appear in the mud, and they mark the start of
> the Cambrian, and of the eon of visible life. Over the next 13 to 25 million years, most of the major groups of animals alive
> today show up: trilobites, molluscs, worms, and the first fish-like animals with backbones. Shells, eyes and hunting become
> common. And from here on, the continents on the globe are a reconstruction, not an artist's guess.

From: `events.cambrian-explosion`; `units.cambrian` (life; changes 538.8, 518); the trust note in `renderCard` (`MAPPED` = 540).

### E14 · 486.85 Ma · Ordovician period; turning point "Plants reach land" at 470 <!-- ma=486.85 -->
*Into play 20.9 s · tour clock 7:19 · spoken ≈ 26 s · band `#009270`*

> In the Ordovician, life in the sea multiplies several times over. There are corals and sea lilies, nautiloids, and armoured fish
> without jaws, and the seas stand around 200 metres higher than today. And about 470 million years ago, tiny spores found in
> Argentina tell us that small, moss-like plants have made it onto the land.

From: `units.ordovician` (life, climate; change 470); `origins.land-plants`.

### E15 · 445 Ma · turning point "Extinction" (Late Ordovician) <!-- ma=445 -->
*Into play 24.0 s · tour clock 7:48 · spoken ≈ 23 s*

> But the period ends badly. An ice sheet spreads across Gondwana at the South Pole, over what is now the Sahara. In two pulses,
> first as the ice grows and then as it melts, about 85 percent of the species in the sea die out. It's the first of the five
> great mass extinctions.

From: `events.late-ordovician-extinction`; `units.ordovician.changes` (445, 444).

### E16 · 443.1 Ma · Silurian period <!-- ma=443.1 -->
*Into play 24.1 s · tour clock 8:12 · spoken ≈ 27 s · band `#B3E1B6`*

> In the Silurian, the seas flood back and coral reefs spread, and fish with jaws appear. On land, the first plants with stems
> that carry water, like Cooksonia, stand just a few centimetres tall, and millipede-like animals live among them. By about 419
> million years ago we find charcoal, which means there's now enough oxygen, and enough plants, for fire.

From: `units.silurian` (life; changes 443, 420).

### E17 · 419.62 Ma · Devonian period <!-- ma=419.62 -->
*Into play 25.8 s · tour clock 8:42 · spoken ≈ 19 s · band `#CB8C37`*

> The Devonian is often called the age of fishes: armoured fish called placoderms, early sharks, and fish with fleshy, lobed fins.
> On land, plants that were once ankle-high grow into the first forests, about 385 million years ago, and they evolve seeds.

From: `units.devonian` (life; change 385).

### E18 · 375 Ma · turning points "Four-legged animals" and, at 372, "Extinction" <!-- ma=375 -->
*Into play 29.1 s · tour clock 9:05 · spoken ≈ 29 s*

> About 375 million years ago lived Tiktaalik, a fish from Arctic Canada with a neck and wrist-like fins, halfway between a fish
> and a four-legged animal. Fish like it gave rise to the amphibians, and in time to the reptiles, birds and mammals. But the
> Devonian ends with two crises, 13 million years apart, that destroy the great reefs and wipe out the armoured fish.

From: `origins.tetrapods`; `units.devonian.changes` (375); `events.late-devonian-extinction`.

### E19 · 358.86 Ma · Carboniferous period <!-- ma=358.86 -->
*Into play 30.3 s · tour clock 9:35 · spoken ≈ 38 s · band `#67A599`*

> Next comes the Carboniferous, the age of the great coal swamps, when vast tropical forests lay down the peat that later becomes
> much of the world's coal. Oxygen reaches 25 to 30 percent of the air, and some creatures grow huge: a dragonfly relative with
> wings nearly 70 centimetres across, and a millipede about two and a half metres long. The first animals that can lay their eggs
> on dry land appear. And from about 335 million years ago, the continents come together into one supercontinent: Pangaea.

From: `units.carboniferous` (world, life, climate; change 335).

### E20 · 298.9 Ma · Permian period <!-- ma=298.9 -->
*Into play 34.7 s · tour clock 10:18 · spoken ≈ 33 s · band `#F04028`*

> By the Permian, almost all the land is joined in Pangaea, stretching from pole to pole, and its heart grows dry. The rulers of
> the land are the relatives of mammals: first the sail-backed Dimetrodon, which, despite its looks, is not a dinosaur, and later
> the more mammal-like therapsids. The map gets firmer here, too. Before about 300 million years ago, reconstructions can disagree
> by hundreds of kilometres, sometimes more than a thousand.

From: `units.permian` (world, life, climate; change 294); the trust note in `renderCard`.

### E21 · 251.94 Ma · turning point "The Great Dying" <!-- ma=251.94 -->
*Into play 38.2 s · tour clock 10:55 · spoken ≈ 37 s · pin: Meishan, China*

> And then comes the worst disaster in the history of life. In Siberia, volcanoes flood millions of square kilometres with lava,
> and the world heats up by around ten degrees. In the sea, within about 60,000 years, roughly four out of five species die; on
> land, seven in ten species of animals with backbones. Exactly what did the killing is still debated: heat, a lack of oxygen in
> the sea, acid oceans, damage to the ozone layer. We call it the Great Dying.

From: `events.end-permian-extinction`; `units.permian` (world, climate).

### E22 · 251.902 Ma · Triassic period; turning point "First dinosaurs" at 231 <!-- ma=251.902 -->
*Into play 38.2 s · tour clock 11:33 · spoken ≈ 36 s · band `#812B92` · pin at 231: Ischigualasto, Argentina*

> The age of reptiles opens on an emptied world. Survivors such as the plant-eater Lystrosaurus spread right across Pangaea, but
> recovery is slow: not a single coal seam is known from the earliest Triassic, a sign of how badly the plants were hit. Then, by
> about 231 million years ago, at Ischigualasto in Argentina, we meet some of the first dinosaurs, Eoraptor and Herrerasaurus.
> They're still a minor part of life there; most of the bones belong to other animals.

From: `units.triassic` (life; changes 251.9, 231); `events.ischigualasto`.

### E23 · 205 Ma · turning point "First mammals" <!-- ma=205 -->
*Into play 43.3 s · tour clock 12:14 · spoken ≈ 19 s · pin: Glamorgan, Wales*

> Around the same time, the first mammals appear. The one usually called the first is Morganucodon, from Wales, about 205 million
> years old. And for the next 140 million years, mammals stay small, and mostly come out at night.

From: `origins.mammals` (text, evidence note).

### E24 · 201.4 Ma · Jurassic period; turning point "Extinction" (end-Triassic) <!-- ma=201.4 -->
*Into play 43.7 s · tour clock 12:34 · spoken ≈ 32 s · band `#34B2C9`*

> About 201 million years ago, eruptions around what will become the Atlantic set off another mass extinction. Most of the big
> reptiles other than dinosaurs disappear, and in the Jurassic, the dinosaurs take over. Long-necked sauropods become the largest
> animals ever to walk on land, hunted by predators like Allosaurus. Pangaea splits in two, and the central Atlantic begins to
> open. And from small meat-eating dinosaurs come the first birds, like Archaeopteryx.

From: `events.end-triassic-extinction`; `units.jurassic` (world, life).

### E25 · 143.1 Ma · Cretaceous period; turning point "First flowers" at 130 <!-- ma=143.1 -->
*Into play 50.1 s · tour clock 13:14 · spoken ≈ 32 s · band `#7FC64E`*

> In the Cretaceous, the continents drift towards where they are today, and the South Atlantic opens. About 130 million years ago
> the first flowers appear, and by the end of the period flowering plants dominate most landscapes, alongside the first known
> ants, bees and butterflies. It's one of the warmest times of the last 500 million years, and at their peak the seas cover about
> a third of the land we know today.

From: `units.cretaceous` (world, life, climate); `events.first-flowering-plants`.

### E26 · 66 Ma · turning point "Asteroid ends the dinosaurs"; Paleocene epoch <!-- ma=66 -->
*Into play 58.5 s · tour clock 13:55 · spoken ≈ 31 s · band `#FDA75F` · pin: Chicxulub, Mexico*

> And then, 66 million years ago, an asteroid about ten kilometres wide slams into Chicxulub, in what is now Mexico, while huge
> volcanic eruptions are already under way in India. About three quarters of all plant and animal species die out, including every
> dinosaur except the birds. But mammals, birds, crocodiles and turtles make it through, and in western North America, mammal
> communities are recovering within about 20,000 years.

From: `events.end-cretaceous-extinction`; `units.cretaceous.changes` (66); `units.paleocene.changes` (66).

### E27 · 56 Ma · Eocene epoch <!-- ma=56 -->
*Into play 60.7 s · tour clock 14:28 · spoken ≈ 35 s · band `#FDB46C`*

> So begins the age of mammals, in a warm world, with palm trees and crocodiles living inside the Arctic Circle. 56 million years
> ago, a sudden release of carbon drives temperatures up by five to eight degrees, in less than 10,000 years. In the Eocene the
> oldest known horses, bats and primates appear, all of them small, and whales evolve from animals that once walked on land.
> Meanwhile, India crashes into Asia, and the Himalayas begin to rise.

From: `units.paleocene` (climate); `units.eocene` (world, life; change 56).

### E28 · 33.9 Ma · Oligocene epoch <!-- ma=33.9 -->
*Into play 65.8 s · tour clock 15:09 · spoken ≈ 17 s · band `#FEC07A`*

> Then the world begins to cool. About 34 million years ago an ice sheet spreads across Antarctica, and the sea drops by around 55
> metres. Tropical forests shrink back towards the equator, and open woodland and grasses take their place.

From: `units.eocene.changes` (34.0); `units.oligocene` (life, climate).

### E29 · 23.04 Ma · Miocene epoch <!-- ma=23.04 -->
*Into play 68.2 s · tour clock 15:29 · spoken ≈ 26 s · band `#FFFF00`*

> By the Miocene, the map looks almost like today's. Grasslands keep spreading, and grazing animals multiply. Apes appear, and
> spread across Africa, Europe and Asia, while the Himalayas, the Alps and the Andes climb higher. And near the end, about six
> million years ago, the Mediterranean is cut off from the Atlantic, and much of it dries out.

From: `units.miocene` (world, life; changes 23, 5.96).

### E30 · 7 Ma · the human line (no diamond) <!-- ma=7 -->
*Into play 74.0 s · tour clock 16:01 · spoken ≈ 22 s*

> Somewhere in Africa, our own story is starting. In Chad, between seven and six million years ago, lived Sahelanthropus, which
> may be the oldest known member of the human line. DNA suggests that our ancestors and those of the chimpanzees went their
> separate ways somewhere between 13 and 5 million years ago.

From: `units.miocene.changes` (7); story `humans`, chapter 1.

### E31 · 5.333 Ma · Pliocene epoch <!-- ma=5.333 -->
*Into play 74.5 s · tour clock 16:25 · spoken ≈ 26 s · band `#FFFF99`*

> As the Pliocene begins, the Atlantic pours back into the dry Mediterranean. In East Africa, at Laetoli in Tanzania, upright
> walkers leave trails of footprints in wet volcanic ash, 3.66 million years ago. And the oldest stone tools we know of, from
> Kenya, are 3.3 million years old, older even than our own genus.

From: `units.pliocene` (world, life; change 3.3); story `humans`, chapters 2 and 3.

### E32 · 2.8 Ma · turning point "First humans"; Pleistocene epoch at 2.58 <!-- ma=2.8 -->
*Into play 75.5 s · tour clock 16:52 · spoken ≈ 33 s · band `#FFEFAF` · pin: Ledi-Geraru, Ethiopia*

> About 2.8 million years ago comes the oldest fossil of our genus, Homo: half a jawbone from Ledi-Geraru in Ethiopia. Around the
> same time, North and South America join at Panama, and ice sheets start to grow in the north. From here on, in the Pleistocene,
> the climate swings back and forth between long cold spells and shorter warm ones. And by about 1.8 million years ago, humans
> have walked out of Africa.

From: `origins.homo`; `units.pliocene.changes` (2.8, 2.7); `units.pleistocene` (climate); story `humans`, chapter 6.

### E33 · 0.315 Ma · turning point "Our species" <!-- ma=0.315 -->
*Into play 79.5 s · tour clock 17:30 · spoken ≈ 41 s · pin: Jebel Irhoud, Morocco*

> About 315,000 years ago, at Jebel Irhoud in Morocco, lived the oldest members of our own species yet found, Homo sapiens. Their
> faces looked like ours, though their skulls were still an older shape. For a long time we weren't alone: there were
> Neanderthals, Denisovans, and the small people of the island of Flores. Our species crossed the sea to Australia and New Guinea,
> perhaps 65,000 years ago, perhaps 50,000, and met and mixed with the Neanderthals, who were gone by about 40,000 years ago.

From: `origins.homo-sapiens`; story `humans`, chapters 9 to 15.

### E34 · 0.012026 Ma · the join, 10,000 BCE <!-- ma=0.012026 -->
*Into play 80.0 s · tour clock 18:12 · spoken ≈ 45 s · the globe opens out into the flat map; World history takes over*

> At the coldest point of the last ice age, ice covered about a quarter of all land, and the sea stood more than 120 metres lower
> than it does today. People probably walked across a land bridge from Siberia into the Americas. Then the ice began to melt, and
> most of the great ice-age animals were gone, or going. Here, at ten thousand BCE, the north is in one last cold snap. Within a
> few centuries it will end, and the warm, steady Holocene will begin. And this is where the globe opens out, and World history
> begins.

From: `units.pleistocene` (climate; changes 0.0265, 0.0129); `units.holocene.changes` (0.0117); story `humans`, chapter 16;
story `mammals`, chapter 9.

## Saying the names

| Word | Say |
|---|---|
| Hadean | HAY-dee-un |
| Archean | ar-KEE-un |
| Proterozoic, Paleoproterozoic, Mesoproterozoic | PRO-ter-oh-ZOH-ik, PAY-lee-oh-…, MEZ-oh-… |
| Tonian | TOH-nee-un |
| Cryogenian | cry-oh-JEN-ee-un |
| Ediacaran | ee-dee-AK-a-run |
| Phanerozoic, Paleozoic, Mesozoic, Cenozoic | FAN-er-oh-ZOH-ik, PAY-lee-oh-ZOH-ik, MEZ-oh-ZOH-ik, SEE-noh-ZOH-ik |
| Ordovician | or-doh-VISH-un |
| Silurian | sigh-LOOR-ee-un |
| Devonian | deh-VOH-nee-un |
| Paleocene, Eocene, Oligocene, Miocene, Pliocene, Pleistocene, Holocene | PAY-lee-oh-seen, EE-oh-seen, OL-ig-oh-seen, MY-oh-seen, PLY-oh-seen, PLY-stoh-seen, HOL-oh-seen |
| Pilbara | PIL-ba-ra |
| Acasta Gneiss | a-KAS-ta NICE |
| Bangiomorpha | BAN-jee-oh-MOR-fa |
| Rodinia, Mirovia | roh-DIN-ee-a, mi-ROH-vee-a |
| Gondwana, Laurussia, Pangaea | gond-WAH-na, law-RUSH-a, pan-JEE-a |
| Charnia, Dickinsonia | CHAR-nee-a, dik-in-SOH-nee-a |
| Cooksonia | cook-SOH-nee-a |
| Tiktaalik | tik-TAH-lik |
| Dimetrodon, therapsids | dy-MET-roh-don, ther-AP-sids |
| Meishan | MAY-shahn |
| Lystrosaurus | LIS-troh-SOR-us |
| Ischigualasto | ee-chee-gwa-LAS-toh |
| Eoraptor, Herrerasaurus | EE-oh-RAP-tor, heh-RAIR-a-SOR-us |
| Morganucodon | mor-ga-NOO-koh-don |
| Archaeopteryx | ar-kee-OP-ter-iks |
| Chicxulub | CHEEK-shoo-loob |
| Sahelanthropus | sa-HEL-an-THROH-pus |
| Laetoli | lie-TOH-lee |
| Ledi-Geraru | LEH-dee geh-RAH-roo |
| Jebel Irhoud | JEB-el ir-HOOD |
| Denisovans | deh-NEE-soh-vunz |
| Sahul, Beringia | sa-HOOL, beh-RIN-jee-a |

## The Earth stories on the same line

The six stories in the side pane (`momentList`, oldest first) are a separate way of playing: `storyStart` stops ordinary play and
each chapter lasts 11 seconds. They are not narrated here, but each sits on a stretch of the cues above, so the script's wording
can be reused for them.

| Story | Span (Ma) | Chapters | Playing time | Cues it overlaps |
|---|---|---|---|---|
| The Cambrian explosion | 580 to 485 | 12 | 132 s | E12, E13 |
| Life moves onto land | 470 to 300 | 13 | 143 s | E14 to E19 |
| The Great Dying and the recovery | 262 to 230 | 12 | 132 s | E20 to E22 |
| How the dinosaurs evolved | 252 to 66 | 14 | 154 s | E22 to E26 |
| The age of mammals | 125 to 0.004 | 9 | 99 s | E25 to E34 |
| How humans evolved | 7 to 0.012 | 16 | 176 s | E30 to E34 |

## Recorded and on the page

Part 1 is recorded and plays with the play button on the home page (Part 2 is not recorded).

- **The recording:** `public/one/narration/narration.json` holds the 81 lines of Part 1 with the age (`ma`) each
  starts at. `tools/narration.py public/one/narration/narration.json` recorded them with ElevenLabs in the universe film's voice
  and settings (George, `eleven_multilingual_v2`), each line sent with the lines either side as context so the delivery runs on.
  The files are `public/one/narration/NN-<fingerprint>.m4a` (8.9 MB in all, 12 minutes of speech); the tool writes each one's length
  back into the JSON as `dur`. After editing a line in the JSON, run the tool again: only changed lines are re-recorded.
- **On the page** (`one.js`, the "narration" section; `one.css`, `.narr`): a speaker button beside play (on a phone, under Globe
  and Flat), shown only on the Earth's side and only when the JSON loads; N toggles it too, and the choice is kept as
  `one.narration`. While the voice is on, each stretch of the timeline between two cue points is slowed just enough for its lines
  (`narrPlan`), so a line always lands on its own stretch and the last one ends half a second before the globe opens out. A full
  play-through from 4.57 billion years ago takes about 13 minutes instead of 80 seconds. A line never starts part-way: pressing play in
  the middle of a sentence takes the timeline back to where that sentence starts, so anywhere in the Hadean the voice begins at
  4.57 billion years ago with the opening line (`narrSnap`). A line paused part-way carries on when play is pressed again.
  Dragging the timeline, opening a story or pausing stops the voice.
  If a browser refuses sound until a tap, the button pulses until it is tapped. Cues follow `S.ma`, not a clock, so a slow
  phone that drops frames slows the voice's cues with the picture rather than drifting.

## Fitting the audio to playback

- **Why line by line, not one audio file:** `frame()` caps each step at 0.05 seconds (`Math.min(.05, …)`). Where frames come slower than 20 a second (a phone without
  a graphics chip, software WebGL, a busy tab), the time on the strip falls behind the clock and a single audio file drifts ahead of
  the picture. The safer design is to trigger each cue when `S.ma` first crosses the cue's `ma` going forward, not at a clock time.
  The cue points are listed with their `ma` (the comments in Part 2 hold the exact values).
- **Part 2** needs playback to ease into each cue rather than stop dead: scale the `dt / 80` step down over the last second or so
  before `S.ma` reaches the cue, hold there while the clip plays, and ramp back up over a second from the clip's `ended` event.
  Start the clip as the slowdown begins, so the voice arrives with the picture. The tour clock assumes a half-second breath
  after each clip and ignores the ramps, which add about a second a cue.
- Turning-point boxes show for about a second each during play. In Part 2, a cue that sits on a diamond holds the time there, so
  its box (and its pin on the globe) stays up for the whole passage.
- A reader who drags the timeline, steps with the arrow keys, picks a diamond or opens a story should stop the narration; each of
  those paths calls `setPlaying(false)`, so that is the hook.
- Part 1 is built as described under "Recorded and on the page"; the Part 2 easing is not.

## Things in the data that looked wrong or need a decision

1. **Mammals have three dates.** The "First mammals" diamond sits at 205 million years ago (`origins.mammals.fossilMa`, Morganucodon),
   26 million years after "First dinosaurs" at 231. But the same record's text says mammals "appeared at almost the same time as the
   dinosaurs", the Triassic's own list has "Early mammals appear" at 227 (`units.triassic.changes`), and `claimMa` is 225 (Brasilodon).
   On the timeline the diamond and the text disagree. The script says only that Morganucodon, at 205, "is usually called the first".
2. **Rodinia's 900 million years is used for both ends of its life.** `units.tonian.changes` at 1000 is titled "Rodinia in one
   piece", yet its text says the supercontinent was "assembled by about 900 million years ago", so at the entry's own date it may
   not be whole. The Tonian's card text uses the same figure the other way: Rodinia "stayed in one piece until at least 900 million
   years ago". The Mesoproterozoic gives its assembly as 1.1 to 0.9 billion years ago. One of the two Tonian texts needs rewording.
   The script avoids the date.
3. **The Late Ordovician extinction is at 445 on the timeline, 444 in the period's list.** The diamond and `events` record use 445;
   `units.ordovician.changes` gives 445 to the ice sheet and 444 to the extinction. Small, but the turning-point box and the card
   list differ.
4. **The Earth's side never reaches the Holocene.** The join (12,026 years ago in the code) is before the Holocene's start (11,700),
   so the Holocene band has no width and the card at the join reads "Pleistocene epoch". That is correct; it matters only in that
   the narration must not say "Holocene" before the join. (Strictly, 10,000 BCE is 12,025 years before 2026, as there is no year
   0; the code's 12,026 is a year out, which nobody will see.)
5. **The age of mammals story runs past the join.** Its `to` is 0.004 (4,000 years ago) while its last chapter is at 0.0129, so the
   side pane lists it as "125 million to 4,000 years ago", ending in the middle of World history. The last chapter does mention
   the mammoths that lived on Wrangel Island until about 4,000 years ago, which is probably why; no change needed unless the pane
   should end at the join.
6. **The human cues are squeezed into the last 4.5 seconds.** The scale gives the Pleistocene 0.055 of the strip, so our species
   appears half a second before the join and Sahul, the Americas and the Last Glacial Maximum all fall in its last tenth of a second.
   That is not an error. With the voice on, the page slows that stretch so each human line is heard at its own point; with the
   voice off it passes in 4.5 seconds.

No other mismatch was found between the timeline's labels (`milestones`), their `events`/`origins` records and the period cards for
the facts used here.
