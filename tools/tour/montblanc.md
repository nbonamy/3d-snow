# Mont Blanc to Chamonix

The [game line](../../public/tour/montblanc.json) drops **3,488 m in 10,208 m** from the summit to a snowy clearing above the French entrance to the Mont Blanc tunnel. The arch is at about 1,320 m, well above the centre of town. A further 96 m of snow is reserved for braking.

**For play only. Never use these data for navigation.** The line connects terrain that can require roped travel, climbing and carrying skis. The [Grands Mulets refuge](https://refugedesgrandsmulets.ffcam.fr/acces.html) describes a changing passage at La Jonction. An [April 2026 field report](https://skitour.fr/sorties/188195) describes a change within days and skiing only above La Para. The game assumes continuous deep snow and fixed ice.

## Why this side of the mountain

The [Cinémathèque d’images de montagne](https://www.cimalpes.fr/films-de-montagne-grande-descente-la-752-1069-0-140.html) documents Lionel Terray and Bill Dunaway skiing from the summit through the séracs of the north face in 1952. The [Compagnie des Guides de Chamonix](https://www.chamonix-guides.com/fr/activites/details/ski-de-randonnee-mont-blanc) distinguishes this direct descent from a return along the summit ridge. Both feed the plateaux and Grands Mulets. The direct face gives the game a view straight into the valley and a 566 m drop in the opening kilometre.

The lower choice matters too. The guides’ Plan de l’Aiguille exit includes a short climb. The tunnel alternative passes through the former Glaciers ski area and adds a second sustained downhill after the glacier crossing.

| Surface distance in game | What to look for |
| --- | --- |
| 0–1.5 km | The summit rolls towards the Rochers Foudroyés. The Aiguille du Midi is on the right, with the Vallot buildings away to the left. |
| 1.5–4.1 km | The broad Grand Plateau gives way to the Grandes Montées, Petit Plateau and Petites Montées. Wide turns alternate with short drops. |
| 4.1–5.8 km | The turn below Pic Wilson points at the Grands Mulets hut on its rock island. The line swings left and runs between the ice towers at La Jonction. |
| 5.8–8.0 km | The crossing over the Bossons passes Plan Glacier and the high bank at Pierre à l’Échelle. The old Gare des Glaciers marks the next drop. |
| 8.0–10.2 km | The view opens onto the valley roofs, then the line winds past La Para and into the trees above the portal. |

The lower sector takes inspiration from the **Piste des Glaciers**. [Joëlle Dartigue-Paccalet’s account](https://www.toutchamonix.fr/les_articles/la-piste-des-glaciers/) describes Armand Charlet winning the 1927 race for the opening of the second cableway section. The [Swiss Alpine Club](https://www.sac-cas.ch/fr/les-alpes/nostalgie-au-pied-de-laiguille-du-midi-26231/) documents the disused line. The precise bends and finish are original to Alpenglow.

## Terrain and landmarks

- The [IGN summit survey](https://www.ign.fr/mag/altitude-et-pesanteur-du-mont-blanc-recit-dune-mission-au-sommet) reports **4,807.47 m** in 2026. [TERIA](https://www.reseau-teria.com/altitude-du-mont-blanc-2026/) describes how wind and weather reshape the ice cap. The start uses the high point on the raster crest, within 50 m of the mapped summit name. The terrain grid there reads about 4,779 m. A local height correction with a 165 m Gaussian radius restores the measured altitude. The baked snow rounds to 4,807 m.
- The 107 control points are hand drawn in local east/north metres against [RGE ALTI](https://geoservices.ign.fr/rgealti) contours, [BD TOPO](https://geoservices.ign.fr/bdtopo) place names, buildings and cable lines, and [IGN aerial imagery](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities). The baker samples the [Géoplateforme](https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetCapabilities) high-resolution elevation and surface models. Near-field tiles use 2 m and 8 m spacing. [Copernicus DEM GLO-30](https://doi.org/10.5270/ESA-c5d3d65) supplies the distant terrain. See [credits and licences](../../public/terrain.html).
- The [Vallot observatory](https://www.chamonix.com/infos-et-services/espace-presse/joseph-vallot-le-scientifique-du-mont-blanc) and the emergency shelter have separate footprints. The [Grands Mulets gallery](https://refugedesgrandsmulets.ffcam.fr/galerie-photos.html) informed the metal hut and its rocky base. The [habitat protection map](https://www.saintgervais.com/app/uploads/saint-gervais/2023/09/Carte-APHN.pdf#page=1) explains why there is no expedition camp on this route.
- A denser patch covers the Midi skyline. Three spot corrections support the [3,842 m terrace](https://aiguilledumidi.montblancnaturalresort.com/en/page/step-into-the-void), the separate cable terminal and the [Cosmiques refuge](https://www.chamonix.com/infos-et-services/espace-presse/visages-d-altitude-2026). Only the modern upper cable span operates. The old station halls and ironwork are interpretations of [architectural photographs](https://www.acamontagne.com/galeries/station-des-glaciers/). The valley mesh uses 896 simplified, oriented BD TOPO footprints from the [IGN feature service](https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetCapabilities), December 2026, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).

The [baker](bake.py) corrects the summit and the rock beneath three buildings. The building targets use approximate BD TOPO ground levels. Radii describe the taper of each correction, and nearby corrections can overlap. Values below are in metres.

| Location | Original ground | Target ground | Radius |
| --- | ---: | ---: | ---: |
| Summit | 4,779 | 4,807.47 | 165 |
| Midi central pinnacle | 3,785 | 3,830 | 60 |
| Midi cable terminal | 3,727 | 3,779 | 45 |
| Cosmiques | 3,588 | 3,604 | 35 |

## The V panorama

In clear daylight, pan from southeast to southwest **before leaving the summit** to see Mont Blanc de Courmayeur and the Aiguille des Glaciers. The first roll hides both almost immediately. Look west for Mont Joly and then Bionnassay during the opening turns. From Grands Mulets the Fiz cliffs appear beyond the lower ridge of the Aiguilles Rouges. Mont Buet briefly clears that ridge near the old cableway. Mont Lachat comes into view on the left above the valley.

### Identifying the crests

The [peak list](../../public/tour/montblanc.json) gives each name, local east and north in metres, displayed altitude and any height above the ground. The origin is 6.865° E, 45.833° N in a WGS84 azimuthal equidistant projection. The pins use the 16 m grid, except for the start on the 2 m grid and the Midi on its own fixed mesh.

The positions combine IGN BD TOPO names (`detail_orographique` and `toponymie`), [Plan IGN](https://cartes.gouv.fr/catalogue/dataset/IGNF_PLAN-IGN) spot heights, [French geodetic network](https://geodesie.ign.fr/les-points-geodesiques) records and the surrounding RGE ALTI ridge. The [vector tiles](https://data.geopf.fr/tms/1.0.0/PLAN.IGN/metadata.json) carry the spot heights in `oro_ponc` as `POINT_COTE` at zoom 14. Survey sheet altitudes below use NGF-IGN69. A place name, a survey monument and the highest snow or rock can occupy different locations.

- **Tacul.** [IGN maps two tops](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&STYLES=&LAYERS=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&CRS=EPSG%3A3857&BBOX=765983.826%2C5756618.287%2C767535.551%2C5758170.011&WIDTH=720&HEIGHT=720&FORMAT=image%2Fpng) about 129 m apart. The pin sits 6 m from the western 4,248 m spot and about 118 m from the BD TOPO name. The eastern top carries a 4,232 m spot. Both appear in the raw ridge profile.
- **Les Droites and the Goûter.** The 4,000 m spot lies over 250 m west of the BD TOPO label for the eastern summit of Les Droites. Its pin is within 6 m of the spot, near the high point of the raster. On the broad Dôme du Goûter, the raster crest lies about 100 m west of the 4,304 m spot. Following the crest keeps the dome rounded.
- **Aiguille du Midi.** The central model, rock correction and pin share `[1752, 5072]`, within 5 m horizontally of an [IGN terrace marker](https://data.geopf.fr/annexes/geodesie/pt-rsgf-173735.pdf) at 3,836.6 m. The game places the [upper viewing terrace](https://aiguilledumidi.montblancnaturalresort.com/fr/page/pas-dans-le-vide) 12 m above its 3,830 m model base. That offset describes the model. The [rock mark](https://data.geopf.fr/annexes/geodesie/pt-rsgf-173729.pdf), terrace marker, antenna and cable terminal are distinct.
- **Les Houches ridge.** The [2,285 m Aiguillette des Houches viewpoint](https://www.chamonix.com/la-vallee/patrimoine-culture/patrimoine-naturel-de-la-vallee-de-chamonix-mont-blanc/aiguillette-des-houches) is a shoulder. The higher crest farther east is [Pointe de Lapaz in BD TOPO](https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:detail_orographique&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&BBOX=6.81340,45.91940,6.81350,45.91950,EPSG:4326). A [1957 granite monument](https://data.geopf.fr/annexes/geodesie/pt-rsgf-174238.pdf) about 7 m from the pin reads 2,312.9 m. Its sheet uses the older location name Aiguillette du Brévent. The [Club Alpin Français de Meythet](https://www.cafmeythet.org/wp/topos/) identifies Lapaz at 2,313 m.

### Heights and profiles

The first height is the raw [RGE ALTI sample](sources.py) at the pin, rounded to the nearest metre. The second is the altitude shown in **V**. Mont Blanc uses the 2026 survey above. The other summits at or above 4,000 m follow the [UIAA and Club Alpino Italiano list](https://theuiaa.org/documents/mountaineering/UIAA_MOUNTAINEERING_4000ERS.pdf). Lower peaks use Plan IGN or the cited local references. Data checked in December 2026.

| Peak | RGE ALTI (m) | V (m) | Reference or distinguishing feature |
| --- | ---: | ---: | --- |
| Mont Blanc | 4,779 | 4,807 | Moving ice cap, measured at 4,807.47 m |
| Mont Blanc de Courmayeur | 4,739 | 4,748 | Southeast of the start, across Col Major |
| Mont Maudit | 4,430 | 4,465 | The nearer of the two high tops towards Tacul |
| Dôme du Goûter | 4,301 | 4,304 | Broad snow dome east of the Aiguille du Goûter |
| Mont Blanc du Tacul | 4,215 | 4,248 | Western top |
| Grandes Jorasses | 4,159 | 4,208 | Pointe Walker, within 8 m of the [4,208.6 m rock survey](https://data.geopf.fr/annexes/geodesie/pt-rsgf-173804.pdf) |
| Aiguille Verte | 4,079 | 4,122 | Above the Drus, west of Grande Rocheuse |
| Aiguille de Bionnassay | 4,041 | 4,052 | West of the Dôme du Goûter |
| Dent du Géant | 3,885 | 4,013 | Sharp granite tooth at the western end of the Rochefort ridge |
| Les Droites | 3,952 | 4,000 | Main top, east of the 3,956 m spot |
| Aiguille du Goûter | 3,854 | 3,863 | Summit above the refuge |
| Aiguille du Midi | 3,785 | 3,842 | Upper terrace |
| Aiguille du Chardonnet | 3,785 | 3,824 | Beyond the Grands Montets |
| Aiguille des Glaciers | 3,811 | 3,816 | Southwest, towards the Chapieux valley |
| Grand Dru | 3,688 | 3,754 | Higher, eastern member of the pair |
| Aiguille du Plan | 3,617 | 3,673 | [Chamonix needles](https://www.larousse.fr/encyclopedie/groupe-homonymes/aiguilles_de_Chamonix/112609). A nearby IGN spot reads 3,631 m |
| Aiguille de Blaitière | 3,454 | 3,522 | [Central summit](https://www.camptocamp.org/waypoints/42284). A nearby IGN spot reads 3,514 m |
| Grands Charmoz | 3,397 | 3,445 | [Guide Vallot peak list](https://www.camptocamp.org/books/209299/fr/la-chaine-du-mont-blanc-guide-vallot-ii-aiguilles-de-chamonix). A nearby IGN spot reads 3,441 m |
| Grands Montets | 3,258 | 3,295 | IGN recorded the [granite monument](https://data.geopf.fr/annexes/geodesie/pt-rsgf-173781.pdf) at 3,295.45 m and the [orientation table](https://data.geopf.fr/annexes/geodesie/pt-rsgf-173783.pdf) at 3,296.35 m |
| Mont Buet | 3,093 | 3,096 | [Summit survey](https://data.geopf.fr/annexes/geodesie/pt-rsgf-175194.pdf) beyond the Aiguilles Rouges |
| Aiguille du Belvédère | 2,952 | 2,965 | Highest point of the [Aiguilles Rouges](https://www.camptocamp.org/waypoints/1938011/fr/massif-des-aiguilles-rouges-chamonix-) |
| Aiguille de l’Encrenaz | 2,875 | 2,887 | [Geodetic mark](https://data.geopf.fr/annexes/geodesie/pt-rsgf-173755.pdf) at 2,886.7 m |
| Tête à l’Âne | 2,775 | 2,804 | [Fiz cliffs above Passy](https://www.passy-mont-blanc.com/decouvrir-passy/sites-naturels-remarquables/massif-des-fiz/) |
| Pointe de Platé | 2,530 | 2,554 | [IGN summit monument](https://data.geopf.fr/annexes/geodesie/pt-rsgf-174593.pdf) west of Tête à l’Âne |
| Aiguille de Charlanon | 2,544 | 2,549 | [Summit above Lac Cornu](https://www.camptocamp.org/waypoints/38282). A nearby IGN spot reads 2,547 m |
| Mont Joly | 2,511 | 2,525 | [Saint-Gervais](https://www.saintgervais.com/je-minspire/destination-responsable/le-patrimoine-naturel-de-saint-gervais/le-mont-joly-saint-gervais-les-bains-fr-5522827/) west of the summit |
| Le Brévent | 2,507 | 2,525 | [Chamonix summit panorama](https://www.chamonix.com/webcams/brevent-2525m), across the valley |
| Pointe de Lapaz | 2,308 | 2,313 | Ridge between the two Aiguillettes |
| Mont Lachat | 2,115 | 2,115 | [Saint-Gervais](https://www.saintgervais.com/je-minspire/destination-responsable/le-patrimoine-naturel-de-saint-gervais/le-mont-lachat-saint-gervais-les-bains-fr-5522826/) above the tramway. A nearby IGN spot reads 2,117 m |

The [terrain blend](relief.py) joins the main IGN survey to Copernicus GLO-30. Around the named peaks, the baker samples RGE ALTI within 400 m, tapers the height correction and blends the outer 110 m back into the surroundings. The 2, 8, 16, 32 and 64 m grids share edge heights.

The ridge shapes are approximate. At the Dent du Géant, even the fine raster misses about 128 m of the pinnacle. The unlabelled eastern top of Tacul keeps its native height of about 4,209 m. At Courmayeur a neighbouring 8 m cell is 0.125 m higher than the pin. Both round to 4,748 m.

The panorama has a 15.15 km range. A terrain check placed the eye 2.5 m above the snow every 5 m along the centreline and at 50% and 95% of the available width on either side. All 29 peaks came into view somewhere along the centreline, with a median of ten at a time. Even when the Aiguille d’Argentière fell within range, the ridge around the Aiguille Verte blocked the view. Trees, structures, framing and label spacing can further limit the names visible at once.

## The playable snow

The summit roll, several rough transitions and the long traverse are graded. At 95% of the baker’s centreline samples, the winter surface is within 4.1 m of the corrected terrain. The largest adjustment is about 9.1 m. The banks blend back into the survey.

Wind rolls, powder widths, glide, exposed granite, crevasses, séracs, pennants, difficulty colours and competition features are game design. Reduced snow drag keeps the crossing fast. Steering stays with the player. The small `village` area keeps trees clear of La Para’s buildings.

Use the [standard baker](README.md) with `montblanc`. Run `node --test tests/montblanc.test.js` to check the terrain anchors, clearance for the scenery, glide and stopping distance, all 195 gates with 100 ms key holds, and a scored grab at every one of the 39 kickers on board, skis and sled.
