# Michigan Trout Report river maps

## Source ledger · December 17, 2026

| Evidence | What it supports | Limits and refresh policy |
| --- | --- | --- |
| [Michigan DNR Trout Trails](https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/TroutTrailPointsOpenData/FeatureServer/0) | Existing site IDs, listing names, species, year, catalog points and dated approach notes | Retain reviewed site identities from the private snapshot. A listing never establishes current permission or parking. Review changes manually. |
| [Michigan DNR, Institute for Fisheries Research and National Hydrography Dataset](https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/DNRFisheriesTroutRegsOPENDATA/FeatureServer/0) | Trout stream geometry, upstream to downstream. WaterID 5062 includes 393364 and 395969. The Jordan uses 392192 and 392193. | The 1:24,000 source shows approximate reaches. Require source identity and continuity before regenerating. Review with each order change. |
| [Michigan StreetMap](https://gisp.mcgi.state.mi.us/arcgis/rest/services/BaseMap/StreetMap/MapServer) | Selected highways, primary roads, local roads and town labels | Reference only, with no parcel boundaries, land cover or road permissions implied. Roads may be private or seasonal. Refresh with the DNR extracts. |
| [Crawford County Road Commission](https://crawford-crc.com/summary-of-load-postings/) | North Down River Road crosses the North Branch. Michigan StreetMap places the crossing near both the listing and gauge. | A bridge listing does not establish a roadside parking area or legal entry. No directions. |
| [Fisheries orders 200 and 210](https://www.michigan.gov/dnr/managing-resources/laws/orders/fisheries-orders) and [2026 regulations](https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations) | FO-200.25 pp. 2, 5, 7 and 13, FO-210.26, 2026 North Branch and Jordan entries | Fishing and possession are separate. Show summaries for the reviewed season only, through March 31, 2027 in Michigan time. Review any interim change. Keep official links after expiry. |
| [USGS 04135800](https://waterdata.usgs.gov/monitoring-location/USGS-04135800/) and [USGS 04127800](https://waterdata.usgs.gov/monitoring-location/USGS-04127800/) | Named station flow in cfs, temperature in °F, timestamps and daily median discharge if available | Use only the existing report payload and station registry. Independently age sensor values at 24 hours. No extra external API calls or client polling. A station never supplies an access-site rating. |

All coordinates are longitude and latitude in WGS 84. The river detail projects to Web Mercator, with a local ground scale and fixed-size symbols. The data contains selected linework around the catalog, not a navigable route. Colors and symbols distinguish surveyed features and catalog locations. No generated terrain, paths or fishing-quality zones. This is a static, attributed extract for the project. Review publisher terms and attribution before any wider reuse. No external tiles, quotas or credentials are needed by the river view. The statewide street map remains available separately.

## Review decisions

- Kellogg’s Bridge is a North Branch crossing on East North Down River Road. USGS 04135800 is separately located at the bridge. The original Trout Trails entry describes adjacent private property. A current legal parking location and approach have not been established.
- The DNR guide’s Sheep Ranch coordinate is near the catalog’s Twin Bridges point. The catalog place named Sheep Ranch is roughly 700 m upstream of the mapped change. Neither pin is the regulatory boundary. Ask users to select their side and check the official map at both. The Powerline point is farther from the mapped channel than the original screening radius, so withhold an automatic reach assignment there too.
- At Graves Crossing the Jordan changes from Type 1 to Type 4 downstream toward Lake Charlevoix. Distinguish Pinney Bridge and Webster’s Bridge. Treat the old Type 1 description for Webster’s as a review finding and point to the current order.
- No approach to Canoe Harbor, Dogtown or Smith Bridge is resolved by this pilot. Hold all three. Contact with land managers and field checks have not occurred.

## Regeneration

Run `node scripts/trout-corridors.mjs /private/features.json /private/roads.json`. The first file is the array of four Esri features with all fields, one path each, requested with `outSR=4326`, `geometryPrecision=6` and `maxAllowableOffset=0.000025`. The second is the Michigan StreetMap extract as `[roads, towns]` with roads encoded as `[layer, name, paths]` and towns as `[name, lon, lat]`. Keep original feature attributes private. Review both river maps and the source dates before changing the service worker release. Run `npm test` and both browser suites in the map data notes.


## Au Sable expansion · December 18, 2026

The 13 North Branch listings, 20 South Branch listings and 37 main-stem listings account for all 70 Au Sable entries in the source catalog. The map has 67 pins. Only mapped places participate in upstream and downstream navigation. A river name, a nearby gauge and a road crossing cannot establish access.

| Start | What to check |
| --- | --- |
| `/map.html?reach=south-branch&site=208` | At Chase Bridge, compare the upstream season with the downstream fly restriction and the possession exception for children. |
| `/map.html?reach=south-branch&site=223` | Compare the named reaches at Lower High Banks. No precise boundary or colored rule segment is shown there. |
| `/map.html?reach=south-branch&site=206` | Searchable review record. No pin, gauge, street link or inferred rule. The same holds for 210 and 226. |
| `/map.html?reach=main-stem&site=262&side=down` | Switch upstream to the Holy Water or downstream toward McMasters Bridge. A shared link encodes the chosen side and optional fishing date. |
| `/map.html?reach=main-stem&site=269` | Camp 10 is by the head of Mio Pond. Withhold answers for the pond, and also below 4001 Bridge at site 291. |
| `/map.html?reach=main-stem&site=274` | Distinguish the highway crossing from the Mio power line. The nearby gauge is a separate point. |

### Evidence and limits

- Compare [Fisheries Order 200](https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/Orders/Fish-Orders/FO_200.pdf), especially the seasonal tables and pp. 12–13, with [Order 210](https://www.michigan.gov/dnr/managing-resources/laws/orders/fisheries-orders) and the [2026 guide](https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/LED/digests/2026-Michigan-Fishing-Regulations_web_accessible.pdf), p. 44 and the Crawford and Oscoda lists. The Holy Water covers nine miles. Wakeley to McMasters and the Mio power line to McKinley have different minimum brook trout lengths. Review any amended order and the next guide before extending the March 31, 2027 cutoff.
- At Lower High Banks the printed guide gives roughly 44.563815, −84.499752. The state stream data changes at 44.564040, −84.490470. The two positions are about 740 m apart. The listing is a third position. Do not use a nearest point to resolve it. Ask for a side at Durant’s Castle, High Banks and Lower High Banks and leave the precise boundary off the map. Also withhold inferred answers at the inland Upper Baldwins, Rayburn’s South and Lower TU pins.
- [Canoe Harbor campground](https://www.michigan.gov/recsearch/sfcampgroundsa-m/canoeharbor) is more than a kilometer from the historical fishing record. Dogtown and Smith Bridge share a coordinate. Keep the three records separate from the launch and station. Confirm the signed approach and parking independently before adding any pin or directions.
- [Near Luzerne](https://waterdata.usgs.gov/monitoring-location/USGS-04135700/) is a South Branch reference. On the main stem use the named [Red Oak](https://waterdata.usgs.gov/monitoring-location/USGS-04136000/), [Mio](https://waterdata.usgs.gov/monitoring-location/USGS-04136500/) and [near McKinley](https://waterdata.usgs.gov/monitoring-location/USGS-04136900/) references. The last is by 4001 Bridge. Distances are approximate straight lines from the catalog point. Red Oak includes tributary flows downstream of the Holy Water. No new listing inherits a gauge reading or rating. There is no fallback to Mio if a station is unavailable.

### Rebuilding these two layers

Run `node scripts/trout-ausable.mjs /private/review-directory` from the repository root. The script writes the South Branch and main-stem JSON files separately from the previous two maps. Use only the reviewed extracts below. Regenerate, compare visually and run the tests in [the map data notes](trout-map-data.md). Bump the asset versions and the service worker cache when republishing.

1. Save each Esri feature from the DNR stream service above as `feat-OBJECTID.json` with all fields, longitude first, EPSG 4326, geometry precision 6 and maximum allowable offset 0.000025. The script specifies the path indices, water IDs and classification for each part. Several features have disconnected paths. Check continuity and recheck endpoint cuts if the source changes.
2. Extract Michigan StreetMap layers 18 and 19 as arrays of `[layer, LABEL, geometry.paths]` in `roads-r18-N.json` and `roads-r19-N.json`. Use EPSG 4326, geometry precision 5, maximum allowable offset 0.00008 and intersect the five envelopes in order below. For highway layer 15 use the combined extent and ROUTE_NAME before the town suffix to distinguish business routes, in `roads-r15-0.json`.
3. Save `towns.json` as `[name,lon,lat]` rows for Grayling and Mio from layer 6 polygon centroids and McKinley from layer 7. Towns are approximate orientation labels.

~~~text
-84.62,44.49,-84.43,44.647
-84.785,44.627,-84.54,44.729
-84.54,44.62,-84.269,44.71
-84.269,44.605,-84.08,44.711
-84.08,44.58,-83.807,44.699
~~~

## Manistee, Little Manistee and Pere Marquette · December 19, 2026

These three maps add 57 places to the original 73. The seven river views now cover 126 mapped places and four held records. Five of the mapped places are rule references only. State and federal listings are dated observations about facilities. Direct visitors to the individual Forest Service notice for current closures. Seven recreation records carried a closure flag at review, including Sawdust Hole where the site page and inventory disagreed. No unflagged record establishes that the facility is open.

| River and test link | Places | Source and decision |
| --- | --- | --- |
| `/map.html?reach=manistee&site=bas-659` | 33 pins and one hold | DNR WaterID 4966. Keep the lures-only stretch above M-72 separate from the flies-only stretch down to CCC Bridge. Withhold reservoir answers. Attach no downstream reading to the upper Tippy launch. |
| `/map.html?reach=little-manistee&site=rule-weir` | 8 pins | DNR WaterID 4937. The [DNR weir](https://www.michigan.gov/dnr/managing-resources/fisheries/hatcheries/little-manistee-river-weir) has a permanent 300 ft exclusion in both directions. Order 210 closures override the underlying line classification. Show the adjacent reaches separately. Confirm posted boundaries on site. |
| `/map.html?reach=pere-marquette&site=fs-47661` | 15 pins | DNR WaterID 5115. Flies only from M-37 to the downstream edge of the Gleason’s ramp. Use the season-specific rule from there to the upstream edge of the Rainbow Rapids ramp. [Forest Service watercraft permits](https://www.recreation.gov/permits/249987) are separate from fishing regulations. |

### Sources and checks

- Consult [Order 200](https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/Orders/Fish-Orders/FO_200.pdf), [Order 210 and amendments](https://www.michigan.gov/dnr/managing-resources/laws/orders/fisheries-orders), and the [2026–27 regulations](https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/LED/digests/2026-Michigan-Fishing-Regulations_web_accessible.pdf). Review GR13–15, GR18–19, the Type 3 and 4 rainbow exceptions, county closures and page 8. Apply the August 1 to November 15 gear reminder to the Little Manistee and Pere Marquette and to the lower Manistee starting at Tippy Dam. The model stops returning summaries outside the guide period.
- Keep [Grayling](https://waterdata.usgs.gov/monitoring-location/USGS-04123500/), [Sherman](https://waterdata.usgs.gov/monitoring-location/USGS-04124000/), [Mesick](https://waterdata.usgs.gov/monitoring-location/USGS-04124200/) and [Wellston](https://waterdata.usgs.gov/monitoring-location/USGS-04125550/) separate. [Nine Mile Bridge](https://waterdata.usgs.gov/monitoring-location/USGS-04126195/) is on the Little Manistee. [Scottville](https://waterdata.usgs.gov/monitoring-location/USGS-04122500/) describes the lower Pere Marquette. No reference gauge establishes conditions or wading depth at another place.
- Run `node scripts/trout-west.mjs /private/review` from the repository root with local WGS 84 exports. Use one DNR feature per `feat-OBJECTID.json` with six-decimal coordinates. The explicit path numbers and clipping indices in the script belong to this version of the data. Compare new geometry with boundaries before reusing them. Include the [two agency layers](trout-map-data.md) as feature arrays in `launch.json` and `fs.json`. Keep the launch GlobalID for cross-checks when object IDs change. For StreetMap supply `r-{manistee,little,pm}-{15,18,19}-N.json` arrays of `[layer,name,paths]`, layer 7 arrays of `[name,lon,lat]` with suffix `-7-0.json` and a `towns.json` array in the same town format.
- Rebuild only after reconciling moved places, names, access notices and holds. Run `npm test` and `node scripts/verify-trout-map-browser.mjs` with local Leaflet and Playwright. Tests compare selected reaches to the ordered linework and check both sides of date changes, station identities and held pins.

## Upper Black system, lower Muskegon and northern Pigeon · December 19, 2026

These maps use 47 existing Trout Trails records. Eleven maps now have 173 marked places and four listings held off the map. Each branch has a stable link. Switching between the two Black River branches keeps the fishing date and drops the previous side choice.

| Test link | Listings | Evidence and review |
| --- | ---: | --- |
| `/map.html?reach=black-main&site=71` | 17 | DNR WaterID 400. Compare the two sides of Tin Shanty Bridge and the Town Corner Lake stairs. The historical point for site 72 is roughly 350 m from the mapped change. Use the stairs as the named boundary. |
| `/map.html?reach=black-east&site=31` | 5 | DNR WaterID 1166. Barber Bridge is on the East Branch. The mapped junction with the main stem is at 45.182348, −84.330169. Check that the two paths meet exactly before refreshing. |
| `/map.html?reach=muskegon&site=156` | 14 | DNR WaterID 5050, path 3 of feature 393281. Limit this summary to Croton Dam through M-120. Correct Newaygo Riverfront Park (165) using the Type 3 rainbow exception in the order. Preserve the original catalog record. Follow a single main channel through the lower river. |
| `/map.html?reach=pigeon&site=90` | 11 | DNR WaterID 2998, near Vanderbilt. Compare both sides at Elk Hill and Pine Grove. Keep the Old Vanderbilt Road discrepancy visible. |

### Rules, approaches and stations

- Check [Order 200](https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/Orders/Fish-Orders/FO_200.pdf), including GR7, GR20 and the Muskegon rainbow exception, against [Order 210 and amendments](https://www.michigan.gov/dnr/managing-resources/laws/orders/fisheries-orders) and the [current guide](https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations). The same March 31, 2027 cutoff applies. Review interim changes before extending the summaries.
- Old Vanderbilt Road crosses the Pigeon near 45.12812, −84.50663 in Michigan StreetMap. The DNR line changes classification at 45.131235, −84.501424, about 540 m away in a straight line. The order names the road. Keep the intervening channel dashed and return no rule there. The two side choices describe water beyond the disagreement. Confirm the location with DNR before drawing an exact boundary.
- Hollow marks show approaches at Hardwood Creek (41), Blue Lakes (59), Town Corner Lake (72), Helmers Dam Preserve (92) and Croton Drive (157). Do not move them onto the water or infer permission, current parking or a trail from the catalog. See the [Upper Black River Council](https://www.upperblack.org/index.php/homepage/ubrc-access-navigation-tool) for more context.
- No current USGS flow or temperature station was confirmed for these two Black River branches. Do not substitute a different Black River or the historical station near Tower. Use [04128990](https://waterdata.usgs.gov/monitoring-location/USGS-04128990/) for the northern Pigeon. Compare [Croton](https://waterdata.usgs.gov/monitoring-location/USGS-04121970/), [Bridge Street in Newaygo](https://waterdata.usgs.gov/monitoring-location/USGS-04122001/) and [Bridgeton](https://waterdata.usgs.gov/monitoring-location/USGS-04122025/) separately. Use the Bridgeton report key for its station. A fresh reading at one station cannot replace a missing or old observation at another.

### Rebuilding these maps

Run `node scripts/trout-north.mjs /private/review` from the repository root. Supply individual WGS 84 DNR features as `feat-OBJECTID.json` with six decimal places. The script checks water identities, classifications, selected path endpoints and the Black River junction. Recheck all indices against the source on refresh. For Michigan StreetMap use `r-{black,musk,pigeon}-{15,18,19}-N.json` arrays of `[layer,label,paths]` with five decimal places, `r-{black,musk,pigeon}-7-0.json` arrays of `[name,lon,lat]` and `city8.json` as a layer 8 feature array containing the city of Newaygo. Its bounding box center is a label anchor only.

Run `npm test` and `node scripts/verify-trout-map-browser.mjs` after regenerating. Check upstream order, branch switching, date expiry, missing observations, the three-station comparison and the gap at Old Vanderbilt Road. Confirm the service worker upgrades and the river maps load with the network disabled.

## Rifle, Boardman and Sturgeon systems · December 19, 2026

These five river views and six Rifle tributary views bring the collection to 209 entries. The 204 map markers include seven regulation references and six stream junctions. Five catalog listings remain unpinned. A square does not establish public entry.

| Starting point | Coverage | What to verify when refreshing |
| --- | --- | --- |
| `/map.html?reach=rifle&site=205` | Nine places. DNR WaterID 5161. | Sage Lake Road separates Type 1 from Type 3. The park’s Ranch Road Bridge (204) and The Ranch carry-down (874) are distinct. The launch listings at Headwaters and Sage Lake share the crossing areas already represented by 204 and 205. |
| `/map.html?reach=wilkins` | Switch among Gamble, Houghton, Wilkins, Klacking, West Branch Rifle and Eddy. | Wilkins connects to Houghton. Each of the other five connects to the Rifle. Check the exact endpoint of every source path. No creek inherits a Sterling observation. |
| `/map.html?reach=boardman&site=rule-beitner` | Five markers and one hold. WaterID 428. | Beitner Road separates Types 1 and 4. Stop the drawing before Boardman Lake. Do not extend a fishing answer across the lake or the downtown weir. Check the [DNR weir page](https://www.michigan.gov/dnr/managing-resources/fisheries/hatcheries/boardman-river-weir) and the current closure order. |
| `/map.html?reach=sturgeon&site=rule-webb` | Six places on the river to Burt Lake. WaterID 3793. | East Main Street at Wolverine corresponds to the named Afton / Webb crossing. The northern Trowbridge crossing (116) and the carry-down (232) are on opposite sides of I-75. |
| `/map.html?reach=sturgeon-west&site=114` | Shingle Mill Bridge. WaterID 4225. | The branch enters just above the main-stem rule change. Keep the Wolverine gauge off this branch. |
| `/map.html?reach=sturgeon-delta&site=183` | Four places near Nahma Junction. WaterID 5284. | County Road 442 is marked 33rd Road on StreetMap. This is independent of Wolverine, Loretto and the western U.P. stations. |

### Evidence and checks

- Compare [Order 200](https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/Orders/Fish-Orders/FO_200.pdf), [Order 210 and applicable closures](https://www.michigan.gov/dnr/managing-resources/laws/orders/fisheries-orders) and [the DNR guide](https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations). The same March 31, 2027 cutoff applies. The crossing points on StreetMap were within 10 m of the four DNR changes. The drawing is approximate.
- Use [Rifle River Recreation Area](https://www.michigan.gov/recsearch/parks/rifleriver) for facilities and park access. The park locator uses the upper main stem, the two mapped creek mouths and two agency points. [Sterling](https://waterdata.usgs.gov/monitoring-location/USGS-04142000/) measures the lower river in Arenac County.
- [Mayfield](https://waterdata.usgs.gov/monitoring-location/USGS-04126970/) returned recent discharge. [Beitner](https://waterdata.usgs.gov/monitoring-location/USGS-04127200/) only had historical series in the [USGS metadata](https://api.waterdata.usgs.gov/ogcapi/v0/collections/time-series-metadata/items?monitoring_location_id=USGS-04127200&parameter_code=00060&f=json). The Boardman primary changed to 04126970. The new history, detail and recommendation keys include its station ID. The old series remains intact. Cached daily reports may only reuse the exact Mayfield observation and must drop the old trend.
- [Wolverine](https://waterdata.usgs.gov/monitoring-location/USGS-04127997/) and [Nahma Junction](https://waterdata.usgs.gov/monitoring-location/USGS-04057510/) have separate registry records. A blank discharge at Nahma must never become zero or a Wolverine observation.
- Rebuild with `node scripts/trout-systems.mjs /private/review`. Supply individual fisheries features as above, the DNR boating features with geometry in `launch3.json` and Michigan StreetMap arrays named `r-{rifle,board,wolv,delta}-{15,18,19}-N.json`. Use layer 7 town arrays as above and layer 8 city feature arrays for Omer and Traverse City in `city3-rifle.json` and `city3-board.json`. Use the review envelopes below in WGS 84, with StreetMap geometry precision 5 and fisheries precision 6. Review all path cuts and new road names on changes. Rebuild the registry with the [catalog procedure](trout-map-data.md), then run both browser suites and `npm test`.

| Layer set | West | South | East | North |
| --- | ---: | ---: | ---: | ---: |
| rifle | −84.255 | 43.946 | −83.84 | 44.50 |
| board | −85.689 | 44.598 | −85.363 | 44.78 |
| wolv | −84.8 | 45.06 | −84.469 | 45.464 |
| delta | −86.854 | 45.819 | −86.613 | 46.12 |
