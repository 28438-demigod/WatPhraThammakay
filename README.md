# เปรต · PRETA

**เกมสยองขวัญ 3 มิติ มุมมองบุคคลที่หนึ่ง ในแผนที่จริงขนาด 1:1 ของวัดพระธรรมกาย ต.คลองสาม อ.คลองหลวง จ.ปทุมธานี**
A first-person 3D horror game set on a 1:1 map of the real Wat Phra Dhammakaya, Khlong Sam, Khlong Luang, Pathum Thani, Thailand.

![Title](docs/title.jpg)

> คืนแรม ๑๕ ค่ำ เดือน ๑๐ — วันสารทไทย ตีสองสิบสามนาที ไฟดับทั้งวัด
> คุณตื่นขึ้นในหอฉัน ยายหายไป และมีบางอย่างสูงเท่าต้นตาลยืนอยู่นอกกำแพง
>
> Sat Thai, the last night the hungry ghosts roam. 2:13 AM, and every light in the temple has gone out.
> You wake alone in the dining hall. Grandma is gone, and something as tall as a sugar palm is standing outside the walls.

## เล่นอย่างไร · How to play

You fell asleep in the dining hall of Khun Yay. Grandma's messages arrive on your phone: find the four offerings for your grandfather's merit, then take them to the great cetiya before dawn (05:59).

| Offering | Where (real building) |
|---|---|
| ดอกบัว lotus bud | on the table south of the Khun Yay memorial hall (glass pyramid on the island) |
| น้ำกรวด dedication water | on the altar in the ubosot |
| ธูป incense | before the gold statue in the Phramongkolthepmuni memorial hall |
| เทียน candle | on the stage of the World Dhammakaya Centre |

Then walk **once clockwise around the Maha Dhammakaya Cetiya** (เวียนเทียน / pradakshina, keeping it on your right) without stopping, while the candles light behind you and the pretas walk in procession. Finally, pour the water on the white Dhamma ring (กรวดน้ำ) and recite the dedication verse.

**Controls:** WASD move · mouse look · Shift run · F phone flashlight · E take / read signs · **hold Q to meditate** (“สัมมาอะระหัง”: the pretas lose you unless they are already within reach) · T read messages · M map · Esc pause.

**Messages:** Grandma's texts arrive as a notification only (ข้อความใหม่ / New message); nothing is read out to you. Press T, or tap the notification or the message icon at the top right, to open the phone and read them when you choose. What she tells you (where the offerings are) only shows on the compass and the map once you have read it. The game keeps running while the phone is open.

**Fullscreen and landscape:** pressing Start switches to fullscreen and, on phones, locks the screen sideways (it can be turned off under เต็มจอ / Fullscreen in the menu). A phone held upright shows a “turn your phone sideways” screen until it is rotated. On phones the left thumb walks with an on-screen stick, the right thumb drags to look, and buttons cover take, meditate, flashlight, run, map and pause; tap a notification or the message icon to read messages. iPhones do not allow web pages to go fullscreen, so there the game simply fills the landscape screen. Leaving the game (switching apps, going to the home screen, locking the phone, or switching to another window) pauses it and silences the sound; it comes back when you return.

**Explore mode (secret):** for walking round the temple rather than surviving it. In the pause menu, the faint ⋯ under the controls opens a code box (the code is not written here); typing the code during play also works. Once unlocked (it is remembered), press X or the สำรวจ / Explore button to open the explore page: warp to any of 19 places (landmarks inside and out, the steel halls, the gates), or open the map and tap any point to go there; walk at 1×, 3×, 6× or 12× (about 48 m/s, so the 2 km site takes under a minute); switch the ghosts off; and switch to clear daylight. The clock and the battery stop while it is on.

![Explore mode](docs/explore.jpg)

Things to know:
- The flashlight lets you see, but it also makes you visible from almost twice as far. The phone battery drains, and power banks are lying around.
- Pretas are slower under working street lamps. Lamps die when one comes near.
- Inside the sema boundary of the ubosot they cannot see you.
- Every offering you take makes the night worse. After the third, you are no longer followed by just one.
- Being caught sends you back to your last offering.

## The temple in the game

![The cetiya at night](docs/cetiya.jpg)

The whole site is built from real map data at real scale. The playable area is about **2.2 × 2.4 km**, from the cetiya to the ubosot. These come from OpenStreetMap via the Overture Maps dataset:

- the footprints of **4,927 buildings**, 13 ponds, 5 canals (including คลองสาม), 1,242 road segments and 47 bridges;
- the exact outlines of the cetiya, the Maha Ratana Wihan Khot ring, the meditation plaza, the World Dhammakaya Centre, the Phramongkolthepmuni hall, the Khun Yay hall on its island, the ubosot and the dining hall;
- the positions of “คอร์ 11” and “คอร์ 26” in the ring, **ประตู 5** and **ประตู 7**.

The monuments are modelled from published figures and from photographs (aerial and ground photos on Wikimedia Commons, listed under Sources), each on its real footprint:

| Landmark | What the game models |
|---|---|
| **มหาธรรมกายเจดีย์** Maha Dhammakaya Cetiya | dome ≈ 32 m high and 108 m across; the granite stepped rings of the *Sangha-ratanam*, the white sloping *Dhamma-ratanam* ring and the golden *Buddha-ratanam* dome and terrace, with rows of small Buddha images drawn across the gold (about 300,000 cover the real exterior). The north and south stairways with their cheek walls, the white portal with a red panel and golden Dhamma wheel, two tall floodlight pylons, a ring of gold ball lamps on the slope, alternating Buddhist and Thai flags around the base, the long banners (“The Cetiya of One Million Lord Buddhas”) and the loudspeaker masts on the plaza. Completed in 1999. |
| **มหารัตนวิหารคด** Maha Ratana Wihan Khot | two-storey ring around the plaza (2004, for about 300,000 people), stainless-steel roof of pyramid units on an 18 × 18 m module, numbered “cores” |
| **ลานธรรม** meditation plaza | the gridded plaza; a polished steel mirror-ball sculpture on a marble plinth; rows of white *klot* umbrella-tents with mosquito nets left from a retreat |
| **สภาธรรมกายสากล** World Dhammakaya Centre | the hangar-like two-storey hall of 1997 (150,000 people upstairs, as many again below) on its real stepped-cross footprint: a long ribbed barrel vault over the centre, ridged side wings, smaller vaults on the annexes and four stair towers with teal roofs. Inside: the column grid with loudspeakers, ceiling light panels and fans, rows of mats, hanging relay screens, and the stage with a golden Buddha image, the monks' seats either side and flowers along its edge |
| **มหาวิหารพระมงคลเทพมุนี** Phramongkolthepmuni Memorial Hall | the 108 m round hall of 2003 on its circular meditation platform: granite base with four entrance tunnels, a white roof pierced by oval skylights, a lamp post at every bay, and the golden “saucer” and dome. Inside: marble columns, rings of cushions, red carpet aisles to the four doors, gold rings set in the floor, lit wall panels, downlights on the sloping ceiling, a ring of chandeliers and a cove of light round the inner golden dome, and the gold statue of Luang Pu Sodh (≈ 1,000 kg, 1.5× life size) among flowers and tall candelabra |
| **มหาวิหารคุณยายอาจารย์ฯ** Khun Yay Memorial Hall | the 29 m hexagonal pyramid of gold-tinted plate glass in fine courses (2003) on its white balustraded terrace on the island; a golden lotus sculpture beside it; the golden tiered monument on the hexagonal island next door, ringed with blue lights. **You can go in**, through the north or south door: the lower floor is a museum of Khun Yay's life (twelve lit boards, from her birth in 1909 to this hall, from her Wikipedia biography), and a ramp curls round a central drum up to the upper floor and her life-size golden image (cast in 1998), under the glass apex |
| **อุโบสถ** ubosot | designed after Wat Benchamabophit (ASA honourable mention, 1998): a raised, balustraded terrace with four stairways; a white hall with a red-brick lower facade, rows of lotus-capital columns, a cruciform plan with stacked charcoal roofs, white bargeboards ending in *cho fa* horns and fluted gables; eight *sema* stones. Inside, through the open doors: a coffered red ceiling with gold stars, cream panelled walls with red shutters, two rows of lotus columns, chandeliers, a red carpet to a tiered altar (โต๊ะหมู่บูชา) and the gold image on a stepped base before a radiant backdrop, the monks' dais and cushions for the laity |
| **หอฉันคุณยายอาจารย์ฯ** dining hall | the round hall of 2004 (seats 6,000 monks) as seen from the air: a cone of terracotta tiles with radial ribs, a gold band, a dark band and a white stepped dome with a lantern; a long metal-roofed hall on the west side and a curved entrance canopy on the east. Inside: long tables laid with plates, bowls and water jugs, benches, ceiling fans and tube lights (only a few on tonight), water dispensers, and the monks' dais with cushions and alms bowls. You wake up inside. |
| **อาคาร ๑๐๐ ปี คุณยายอาจารย์ฯ** Centennial Building | the 15-storey sphere of 2017 with its geodesic triangular lattice and scattered lit panes, rising out of a terraced podium with ribbon windows |
| **โถงโครงเหล็ก** the steel halls west of the WDC | four footprints of about 128 × 65 m in the map data, built as open-sided steel halls from a player's photo taken inside a hall like this at the temple (December 2026): a polished concrete floor, long rows of round white steel columns with zone labels (A1, D14…) and loudspeakers, lattice trusses under a dark metal deck with a raised middle bay, fans on long rods (the ones near you turn), high-bay lamps left on at the ends, and pleated blue-and-yellow bunting along the girders. Between the columns is an overnight camp of mosquito nets, mats, plastic chairs, bags, slippers and power strips. It is empty tonight. |
| ถนน roads | after a photo of the street up to the office buildings: the wide roads have a yellow centre line, white edge lines and a grey concrete kerb, and the lanes a dashed white centre line. The lines stop where another road crosses, and the kerbs leave the side roads open |

Wooden signboards in front of the main buildings can be read in the game (press E): each gives the building's history and figures.

What is **not** real: most of the interiors. The steel halls are modelled on one photo, and which hall it was taken in is not known. What the four footprints west of the WDC are used for is not confirmed either, and their heights and column spacing are estimates. Where a layout is published it is followed (the Khun Yay hall's museum below and golden image above, the statue under the Phramongkolthepmuni dome, the stage of the World Dhammakaya Centre), but the drum and ramp, the furniture, colours and decoration are reconstructions in the usual style of Thai temple halls. Also not real: the exact heights of ordinary buildings (estimated from footprint size), the positions of the blue signboards and of the street lamps, trees and power banks. Shapes are simplified, and building heights and roof profiles are estimated from photographs. The site is shown during a fictional blackout on a moonless night.

![The ubosot](docs/ubosot.jpg)
![Inside the ubosot](docs/ubosot_in.jpg)
![Khun Yay memorial hall](docs/khunyay.jpg) ![Phramongkolthepmuni memorial hall](docs/mongkol.jpg)
![The museum in the Khun Yay hall](docs/khunyay_in.jpg) ![The golden image of Khun Yay on the upper floor](docs/khunyay_up.jpg)
![Inside the Phramongkolthepmuni hall](docs/mongkol_in.jpg) ![Inside the dining hall](docs/dining_in.jpg)
![The centennial building](docs/centennial.jpg)
![The dining hall from the air](docs/dining.jpg) ![World Dhammakaya Centre](docs/wdc.jpg)
![The plaza sculpture](docs/plaza.jpg)
![Inside a steel hall](docs/sheds_in.jpg) ![The empty camp in a steel hall](docs/sheds_camp.jpg)
![A road in the temple, with its markings and kerbs](docs/road.jpg)

## How it is made

```
index.html, css/style.css
js/main.js          boot: fonts → data/map.json → world → title, frame loop
js/game.js          story beats, offerings, pretas, meditation, ritual, dawn, endings
js/hud.js           objective, compass, phone messages, inventory, phone map, screens
js/strings.js       all text (Thai + English) and the factual plaques
js/player.js        first-person walker (2D collision, stamina, head bob)
js/preta.js         the preta (model, dissolve shader, AI states) and the white-clad watchers
js/nav.js           A* navigation grid for the pretas
js/audio.js         procedural WebAudio: insects, frogs, bells, chanting, heartbeat, the whistle
js/post.js          bloom + horror pass (grain, vignette, fear, the meditation sphere)
js/collision.js     segments + circles on a spatial hash, floor-height providers
js/textures.js      procedural canvas textures, signs, the Buddha-image tile
js/world/*.js       ground/water/bridges, 4,927 buildings, the ring, the cetiya, the halls,
                    trees, lamps, the candle field, sky
js/world/arch.js    shared Thai architecture: concave roofs with cho fa horns, lotus columns,
                    balustrades
js/world/ubosot.js, khunyay.js, centennial.js, dining.js, plaza.js   one module per landmark
js/world/interior.js  shared interior pieces: lamps, chandeliers, fans, painted ceilings and walls,
                    museum boards
js/world/sheds.js   the four steel halls west of the WDC and the camp inside them
js/world/roads.js   road markings and kerbs
js/explore.js       the secret explore mode: code check, warp list, safe landing spots
data/map.json       the temple map in local metres (x = east, z = south, origin = cetiya centre)
tools/overture_fetch.py  downloads the area from Overture Maps (S3, HTTP range requests)
tools/build_map.py       turns it into data/map.json
```

To rebuild the map data:

```sh
pip install pyarrow requests shapely
python tools/overture_fetch.py geo/            # buildings, water, land use, roads, places
python tools/build_map.py geo/ data/map.json
```

![Phone map](docs/map.jpg)

## Sources

- Map data © OpenStreetMap contributors, distributed by the Overture Maps Foundation (release 2026-12-16), ODbL 1.0
- [Wat Phra Dhammakaya](https://en.wikipedia.org/wiki/Wat_Phra_Dhammakaya), English Wikipedia: building list, dates, sizes and capacities; the Khun Yay hall's two floors; the ubosot's modern Buddha image
- [Chandra Khonnokyoong](https://en.wikipedia.org/wiki/Chandra_Khonnokyoong), English Wikipedia: the dates on the museum boards and the golden image (1998)
- dhammakaya.or.th ([the Master Nun Chandra Centennial Building](https://www.dhammakaya.or.th/dhammakaya-temple/the-master-nun-chandra-centennial-building)), kalyanamitra.org: temple history, the cetiya and the halls
- Smithsonian Magazine, The Nation Thailand, Amusing Planet, IBTimes, Silpa-Mag, Sanook: dimensions, capacities, ceremonies
- ไตรภูมิพระร่วง (Traiphum Phra Ruang); ติโรกุฑฑสูตร (Tirokuḍḍa Sutta)

Reference photographs, [Wikimedia Commons, Category:Wat Phra Dhammakaya](https://commons.wikimedia.org/wiki/Category:Wat_Phra_Dhammakaya). They were used only as modelling references and are not included in the game:

- *Wat Phra Dhammakaya aerial view May 2010*, Paul_012, CC BY-SA 3.0: the dining hall roof, the WDC roofs
- *201701 Aerial Photo of Wat Phra Dhammakaya*, MNXANL, CC BY-SA 4.0; *Wat Phra Dhammakaya temple aerial view*, Suyash.dwivedi, CC BY-SA 3.0: site layout, roofs
- *Aerial view of Wat Phra Dhammakaya at night* and *Aerial view of the older areas of the Dhammakaya temple complex*, Farang Rak Tham, CC BY-SA 4.0: the ubosot, its terrace and the island monument
- *Ceremony held in front of the Memorial Hall of Khun Yai Achan*, *A golden peacock, used as a symbol for Khun Yai*, Farang Rak Tham, CC BY-SA 4.0: the glass pyramid, the lotus sculpture
- *อุโบสถbykarissa*, Karissa072, CC0: the ubosot gables, columns and roof
- *MemorialHall Closeup*, Jpatokal, CC BY-SA 3.0: the Phramongkolthepmuni hall
- *The Dhammakaya Cetiya*, Honey Kochphon Onshawee, CC0: the mirror-ball sculpture and the glot tents on the plaza
- *Dhammakaya Temple Pagoda* 1–3, 咽頭べさ, CC BY-SA 4.0; *Cetiya Gate Warning* and *Cetiya Arena*, Jpatokal, CC BY-SA 4.0; *The Dhammakaya Cetiya Earth Day 2022*, Adirach Toumlamoon, CC BY-SA 4.0; *Dhammakaya cetiya night*, Horsemilk, CC BY-SA 3.0: the cetiya stairs, portal, lamps, flags and banners
- *A street running up to the office buildings*, *Pariyattithum School*, *Greenery at Wat Phra Dhammakaya*, Khemadhammo, CC BY-SA 4.0: streets, road markings and kerbs, and smaller buildings

A player's own photo from inside a steel hall at the temple during an overnight stay (December 2026) was the reference for the steel halls. It is not included.

## Credits & licences

- [three.js](https://threejs.org) r187, MIT (`vendor/three/LICENSE`)
- Sarabun and Srisakdi fonts (Google Fonts), SIL Open Font License
- Map data under ODbL: see above. All models, textures and sounds are procedural and made for this project.
