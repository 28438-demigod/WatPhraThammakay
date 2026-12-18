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

The monuments are modelled from published figures:

| Landmark | What the game uses |
|---|---|
| **มหาธรรมกายเจดีย์** Maha Dhammakaya Cetiya | dome ≈ 32 m high and 108 m across; the 22 stepped rings of the *Sangha-ratanam*, the white sloping *Dhamma-ratanam* ring and the golden *Buddha-ratanam* dome and terrace. Rows of small Buddha images are drawn procedurally across the gold (about 300,000 cover the real exterior). Completed in 1999. |
| **มหารัตนวิหารคด** Maha Ratana Wihan Khot | two-storey ring around the plaza, stainless-steel roof of pyramid units on an 18 × 18 m module, numbered “cores” |
| **ลานธรรม** meditation plaza | the gridded plaza (space for about 400,000 meditators) |
| **สภาธรรมกายสากล** World Dhammakaya Centre | two-storey hangar-like hall on its real stepped-cross footprint, with a column grid, mats and stage |
| **มหาวิหารพระมงคลเทพมุนี** | “flying saucer” gold dome on a circular meditation platform, with the gold statue of Luang Pu Sodh (≈ 1,000 kg, 1.5× life size) |
| **มหาวิหารคุณยายอาจารย์ฯ** | 29 m pyramid of gold-tinted glass (2002) on the island, golden image of Khun Yay inside |
| **อุโบสถ** ubosot | Thai-roofed ordination hall with eight *sema* boundary stones |
| **หอฉันคุณยายอาจารย์ฯ** dining hall | where you wake up |

What is **not** real: interiors and furniture, the exact heights of ordinary buildings (estimated from footprint size), the positions of the eight blue signboards and of the street lamps, trees and power banks. The site is shown during a fictional blackout on a moonless night.

![World Dhammakaya Centre](docs/wdc.jpg)
![The ubosot](docs/ubosot.jpg) ![Khun Yay memorial hall](docs/khunyay.jpg)

## Beliefs in the story

- **วันสารทไทย / สารทเดือนสิบ** (15th waning day of the 10th lunar month): the pretas are believed to come up for merit from their relatives, and must return at dawn.
- **เปรต** in the *Traiphum Phra Ruang*: as tall as a sugar palm, withered, with hands as large as palm leaves and a mouth no bigger than the eye of a needle. The *Tirokuḍḍa Sutta* (Khuddakapāṭha 7) describes ghosts waiting “outside the walls” for what their relatives dedicate.
- **กรวดน้ำ**: pouring water while dedicating merit; the verse *อิทัง โว ญาตีนัง โหตุ สุขิตา โหนตุ ญาตะโย* (“may this be for our relatives; may our relatives be happy”) comes from that sutta.
- **เวียนเทียน**: walking clockwise around a shrine with a candle, a lotus and incense, keeping it on the right.
- **สัมมาอะระหัง** and the crystal sphere: the mantra and visualisation of Dhammakaya meditation, used here as the way to hide.

![The candle-lit circumambulation](docs/ritual.jpg)
![A preta](docs/preta.jpg)

> เกมนี้เป็นเรื่องแต่ง ได้แรงบันดาลใจจากความเชื่อพื้นบ้านไทยเรื่องเปรตและประเพณีสารทเดือนสิบ ฉากจำลองจากแผนที่จริงของวัดพระธรรมกาย ซึ่งเป็นศาสนสถานที่ยังใช้งานอยู่ ไม่มีเจตนาลบหลู่ศาสนา สถานที่ หรือบุคคลใด ไม่มีบุคคลจริงที่ยังมีชีวิตปรากฏในเกม
> This is fiction inspired by Thai folk belief. The setting is modelled on an active place of worship, and no disrespect is intended to the religion, the temple or anyone connected with it. No living person appears in the game.

## Run it

It is a static web page with no build step:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

three.js r187 is vendored in `vendor/three/`, so it runs offline apart from the Google Fonts (Sarabun, Srisakdi), which fall back to system Thai fonts. A desktop browser with a real GPU is recommended. Choose “Low” graphics on weaker machines.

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
- dhammakaya.or.th, kalyanamitra.org: temple history, the cetiya and the halls
- Smithsonian Magazine, The Nation Thailand, Amusing Planet, IBTimes, Silpa-Mag, Sanook: dimensions, capacities, ceremonies
- ไตรภูมิพระร่วง (Traiphum Phra Ruang); ติโรกุฑฑสูตร (Tirokuḍḍa Sutta)

## Credits & licences

- [three.js](https://threejs.org) r187, MIT (`vendor/three/LICENSE`)
- Sarabun and Srisakdi fonts (Google Fonts), SIL Open Font License
- Map data under ODbL: see above. All models, textures and sounds are procedural and made for this project.
