# Everest · Khumbu, Nepal

The World Tour line drops from **8,849 m to 5,364 m** over **12,504 m** of snow. It opens on the Southeast Ridge facing Lhotse. The steepest sustained turns lead towards the South Col and down the Lhotse Face. There is room to carry speed across the Western Cwm before the line tightens between the towers of the Khumbu Icefall.

**For play only.** The snow bridges, camp sites, widths and continuous skiable surface are fictional. The ice moves, the camps shift and real expeditions encounter cliffs, crevasses, fixed lines and ladders. Never use the [game line](../../public/tour/everest.json) for navigation.

## Geography and ski references

- Nepal’s Department of Tourism places **Sagarmatha (Everest) at 27°59′17″ N, 86°55′31″ E, 8,848.86 m** in [Mountaineering in Nepal, 2025, p. 17](https://giwmscdntwo.gov.np/media/pdf_upload/Facts%202025%20Final_jktttlf.pdf#page=17). [Dangol and colleagues](https://doi.org/10.3126/njg.v20i1.39479) explain how GNSS, levelling and gravity observations gave the summit height jointly announced with China in December 2020. [NASA’s annotated Ikonos image](https://science.nasa.gov/earth/earth-observatory/edmund-hillarys-everest-route-8396/) shows the saddle between Everest and Lhotse, the smooth upper glacier and the broken ice below it.
- [The UIAA’s Everest overview](https://www.theuiaa.org/mountain-medicine/everest/) and [Alan Arnette’s expedition maps and photographs](https://www.alanarnette.com/everest-home/everest-south-col-route/) inform the ridge cornices, exposed rock around the Hillary Step, ochre limestone above Camp III, small tent shelves and larger groups at Camp II and Base Camp. The summit flags, instrument mast and all ice geometry are original game scenery. The [reference clip](https://x.com/ark_deliev/status/2137911230434328924) informed the sense of exposure at the start.
- [Davo Karničar’s uninterrupted summit descent](https://www.guinnessworldrecords.com/world-records/76183-shortest-time-to-ski-down-everest) in October 2000 demonstrated the scale of a continuous descent. [ExplorersWeb’s account](https://explorersweb.com/everest-ski-bargiel-tags-south-col/) describes his line along the flank of the icefall. [Andrzej Bargiel’s 2025 account](https://andrzejbargiel.com/en/mount-everest/) describes a descent without supplemental oxygen, an overnight stop at Camp II and a line through the icefall down to Base Camp altitude. The game takes the latter broad sequence in one run. Its 100 control points were drawn independently on the terrain.
- [Sentinel-2 observations of glacier motion](https://sentinels.copernicus.eu/web/success-stories/-/copernicus-sentinel-2-monitors-glacier-icefall-helping-climbers-ascend-mount-everest) explain why individual ice towers have no durable mapped locations. The game places small isolated blocks in the Cwm and larger, fractured blue masses outside alternating turns below Camp I.

## Terrain and elevation adjustments

The [baker](bake.py) samples the [Copernicus GLO-30 surface model](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) from the [public GeoTIFFs](https://registry.opendata.aws/copernicus-dem/), tiles N27 and N28 by E086 and E087. See [terrain credits and licence](../../public/terrain.html). Local east and north are WGS84 azimuthal equidistant metres about the published Everest summit. The source has one sample per arcsecond, roughly 27 × 31 m here, with heights relative to EGM2008. Cubic interpolation supplies the 2 m ski corridor and the 8 m and 16 m mountain detail. More distant terrain uses 32 m and 64 m grids. Decorative fractures affect only the texture.

Heights are in metres. Each increment is relative to the terrain **after** earlier corrections. Smooth spot adjustments overlap, particularly on the upper ridge. The last column gives the downhill pitch at the left shoulder, centre and right shoulder of the game line. It uses a 12 m window, shortened at the start and finish.

| Feature | Raw grid | Target | Increment | Game centre | Pitch in game |
| --- | ---: | ---: | ---: | ---: | ---: |
| Summit | 8,735 | 8,848.86 | +113 | 8,849 | 26° / 26° / 25° |
| South Summit | 8,631 | 8,750 | +44 | 8,751 | 33° / 32° / 31° |
| Balcony | 8,354 | 8,430 | +76 | 8,430 | 39° / 43° / 47° |
| South Col high camp | 7,865 | 7,945 | +80 | 7,945 | 12° / 16° / 21° |
| Base Camp finish | 5,286 | 5,364 | +78 | 5,364 | 5° / 4° / 4° |

The raw grid reads about 8,711 m at the published origin. The start sits on the nearer of two local high points, 50 m away. A narrow east–west correction preserves the fall on both sides. The opening 78 horizontal metres blend between ridge heights, giving an immediate 26° drop.

[Sherpa and colleagues, Table 1](https://kclpure.kcl.ac.uk/ws/files/344446493/Weather_-_2023_-_Sherpa_-_Insights_from_the_first_winter_weather_observations_near_Mount_Everest_s_summit.pdf#page=3) give elevations and locations of automatic weather stations. These are point observations. The [2019 Balcony installation](https://www.nationalgeographic.com/adventure/article/mount-everest-highest-weather-station-perpetual-planet) inspired the stylised tripod on the shoulder.

- The Balcony height correction sits about 68 m from the instrument location. The decorative tripod sits slightly higher on the lip for visibility.
- The South Col correction sits about 139 m northwest of the raw grid saddle and 381 m from the 7,945 m station. This keeps high camp on the descending line. Nepal’s 1:50,000 sheet 2786-04 marks the pass at 7,906 m. The model’s local saddle is about 7,924 m. The ride passes roughly 114 m west of it at 7,923 m. A second dip in the model about 500 m farther south reaches 7,917 m.
- The line passes within about 45 m of the Camp II station at 6,465 m, close to the observed 6,464 m. The finish uses the conventional 5,364 m Base Camp height at the foot of the icefall, about 1.74 km from the 5,315 m Base Camp weather station.

## Summit panorama

Open **V** high on the ridge in clear daylight. Facing south, the skyline runs from Lhotse Shar on the left through the two central towers to Lhotse on the right. Farther down, Nuptse fills the view across the Cwm. At Base Camp, turn southwest to see Tawoche, Cholatse and the Lobuche summits.

The [georeferenced scans](https://github.com/ramSeraph/nepal_survey_maps) of Nepal Survey Department sheets [2786-04, Sagarmatha](https://github.com/ramSeraph/nepal_survey_maps/releases/download/survey-orig/2786_04.jpg), [2886-16](https://github.com/ramSeraph/nepal_survey_maps/releases/download/survey-orig/2886_16.jpg) and [2787-01](https://github.com/ramSeraph/nepal_survey_maps/releases/download/survey-orig/2787_01.jpg) locate spot heights at 1:50,000. Names and nominal elevations follow the [Himalayan Database](https://www.himalayandatabase.com/Online/peaklist.html) Khumbu–Rolwaling–Makalu report, including subsidiary tops. In Tibet, [Changtse](https://himalayan-database.climbing-history.org/peak/CTSE) uses the database’s Washburn height. [Günter Seyfferth’s catalogue](https://www.himalaya-info.org/Gipfel.htm) supplies Khartaphu at 28°03′50″ N, 86°58′36″ E, 7,213 m.

The table gives **game pin positions** rounded to four decimals so they can be checked against the raster. Map symbols, coordinates and the nearest grid high can differ by hundreds of metres. The height columns compare the uncorrected GLO-30 spline at each pin with the displayed elevation. Historical map heights and the modern DEM have different reference surfaces. These differences are local adjustments for the game, too uncertain for survey work.

Each pin sits on the 16 m grid except the 2 m start. Away from the start and Lhotse ridge, a tapered correction restores each summit within a 400 m radius while retaining the surrounding slopes.

**Views** counts clear lines of sight through the baked terrain at 126 centreline stations, every 100 m from the start to 12,500 m, with a 2.5 m eye height and 15 km range. A separate check every 2 m found a median of seven visible peaks on the centreline and at least three at 95% of either shoulder width. Scenery, camera direction and label spacing can hide individual names.

| Peak | Pin °N | Pin °E | Grid m | Display m | Views |
| --- | ---: | ---: | ---: | ---: | ---: |
| Everest | 27.9885 | 86.9252 | 8,735 | 8,849 | 30 |
| Lhotse | 27.9618 | 86.9324 | 8,417 | 8,516 | 75 |
| Lhotse Middle | 27.9609 | 86.9381 | 7,896 | 8,410 | 24 |
| Lhotse Shar | 27.9589 | 86.9437 | 8,182 | 8,382 | 22 |
| Nuptse | 27.9675 | 86.8869 | 7,797 | 7,864 | 83 |
| Nuptse East I | 27.9628 | 86.8934 | 7,715 | 7,795 | 66 |
| Nuptse West II | 27.9710 | 86.8788 | 7,487 | 7,732 | 99 |
| Shartse | 27.9556 | 86.9651 | 7,543 | 7,591 | 19 |
| Changtse | 28.0244 | 86.9150 | 7,488 | 7,583 | 7 |
| Shartse II | 27.9495 | 86.9833 | 7,422 | 7,457 | 19 |
| Khartaphu | 28.0638 | 86.9767 | 7,207 | 7,213 | 2 |
| Baruntse | 27.8723 | 86.9792 | 7,094 | 7,152 | 4 |
| Pumori | 28.0160 | 86.8275 | 7,108 | 7,138 | 102 |
| Hungchhi | 28.0346 | 86.7598 | 6,936 | 7,029 | 33 |
| Chago | 27.9262 | 87.0543 | 6,856 | 6,893 | 19 |
| Chumbu | 28.0138 | 86.7876 | 6,841 | 6,859 | 95 |
| Ama Dablam | 27.8617 | 86.8608 | 6,663 | 6,814 | 14 |
| Pethangtse | 27.9568 | 87.0147 | 6,657 | 6,739 | 16 |
| Lingtren | 28.0279 | 86.8545 | 6,652 | 6,713 | 53 |
| Khumbutse | 28.0214 | 86.8722 | 6,489 | 6,639 | 39 |
| Tawoche | 27.8977 | 86.7798 | 6,439 | 6,495 | 8 |
| Cholatse | 27.9200 | 86.7652 | 6,261 | 6,423 | 12 |
| Lobuche West | 27.9696 | 86.7815 | 6,102 | 6,135 | 25 |
| Lobuche East | 27.9575 | 86.7928 | 6,024 | 6,119 | 22 |

- **Across the Cwm**, [Nuptse East I](https://himalayan-database.climbing-history.org/peak/NUPE) and [West II](https://himalayan-database.climbing-history.org/peak/NUPW) flank the main summit. Sheet 2786-04 marks both. West II needs a particularly large correction of about 245 m on the narrow northwest ridge. Its location agrees with the scanned spot to within about 25 m. Hungchhi comes into range beyond Chumbu in the Cwm.
- **Looking east**, Shartse is the high western Peak 38 and [Shartse II](https://himalayan-database.climbing-history.org/peak/SHA2) the lower Junction Peak. Pethangtse and Chago extend the view towards Makalu.
- **Looking west**, Pumori hides Khangri Shar. Even at Everest’s summit the ray to the 6,792 m top cuts about 90 m into Pumori.
- **Above the finish**, the [American Alpine Journal’s map correction](https://americanalpineclub.org/publications/aaj/arakam-tse-5904m-northeast-face-tatopani/) and [Cholatse record](https://himalayan-database.climbing-history.org/peak/CHOL) resolve a naming error on sheet 2786-04. The 6,335 m point labelled Cholatse belongs to Tawoche. Cholatse is the 6,423 m spot marked Arakam Tse about 2 km farther north. [Lobuche East](https://himalayan-database.climbing-history.org/peak/LOBE) uses the database’s 6,119 m convention for the summit marked 6,090 m on that sheet.

### Lhotse’s east ridge

The [Nepal Tourism Board](https://ntb.gov.np/en/lhotse) gives Lhotse as 27°57′45″ N, 86°56′03″ E, 8,516 m. Aligning the pin with the existing high point about 188 m away avoids creating a second summit. The detail patch at `[1184, -3376]` covers the ridge and clears the traverse. [Lhotse Middle](https://himalayan-database.climbing-history.org/peak/LHOM) and [Shar](https://himalayan-database.climbing-history.org/peak/LSHR) use the survey sheet’s 8,410 m and 8,382 m. The Tourism Board quotes 8,414 m and 8,383 m. Middle lies within about 25 m of both the scanned spot and [Peakbagger’s position](https://www.peakbagger.com/Peak.aspx?pid=18718). The native surface at that narrow crest is about **514 m too low**.

The [2001 ascent report](https://americanalpineclub.org/publications/aaj/asia-nepal-khumbu-himal-lhotse-middle-first-ascent/) describes roughly 70 m of final climbing from the western notch. [Eberhard Jurgalski’s prominence estimates](https://8000ers.com/cms/en/8000ers-mainmenu-205.html) imply drops of about 65 m for Middle, 37 m for Central II and 72 m for Shar. Those drops give the three model saddles below. Jan Kiełkowski’s [*Mount Everest Massiv*, vol. 2, “Der Ostgrat”](https://pahar.in/pahar/Books%20and%20Articles/Himalaya%20and%20Karakoram/1988%20Mount%20Everest%20Massiv%202%20by%20Jan%20Kielkowski%20in%20German%20and%20English.pdf#page=9) gives 8,344, 8,339 and 8,314 m in the same order. Their agreement supports the shape. The exact locations and intermediate slopes are estimates.

| West to east | East m | North m | Grid m | Model m |
| --- | ---: | ---: | ---: | ---: |
| Lhotse | 704 | −2,912 | 8,417 | 8,516 |
| Western notch | 1,104 | −3,008 | 7,941 | 8,345 |
| Middle (Central I) | 1,264 | −3,008 | 7,896 | 8,410 |
| Between the towers | 1,376 | −3,072 | 7,910 | 8,335 |
| Central II | 1,504 | −3,152 | 7,990 | 8,372 |
| Eastern notch | 1,616 | −3,264 | 8,057 | 8,310 |
| Shar | 1,808 | −3,232 | 8,182 | 8,382 |

The `crest` controls follow the native high ground between these points. For each easting the baker linearly interpolates the crest’s northing and height. It adds the difference from the local DEM, tapering to zero over 400 m on either face. A north–south maximum every 16 m across the baked ridge recovers the four tops and three notches in order. Central II shapes the silhouette without adding a fourth label in this tight group.

Col heights outside this section retain the limits of the source grid. The model gives about 7,518 m between Nuptse and Lhotse, and 7,454 m between Shar and Shartse. Kiełkowski gives roughly 7,569 m and 7,540 m respectively.

## Riding and verification

The timed centreline covers about 11.68 km in plan, with 88 m of additional stopping room. Eight downhill fits smooth short reversals near the col and on the glacier. They change the corrected centre profile by up to about 13 m. Twenty-nine wind rolls, wider powder and lower drag across the Cwm keep the glide varied. Only Freestyle adds kickers. [Course settings and scenery](../../src/tour/everest.js) leave steering, tricks and landings to the shared riding simulation.

The centreline reaches about 53° above the col and 51° on the descent towards the Cwm. Race gates are closer to the centre on the steep faces, where less horizontal distance is available to turn. Wider offsets across the Cwm reward longer carves. The [Everest tests](../../tests/everest.test.js) check the profile, scenery clearance and ten direct powder cuts. They also ride all 239 gates with braking and score a trick on each of the 44 Freestyle ramps on the board, skis and snowmobile. The [World Tour tests](../../tests/tour.test.js) check coast and replay on all three rides.

```sh
.check/venv/bin/python -B tools/tour/bake.py everest
node --test tests/everest.test.js
npm test
```
