# North Branch and Jordan river map pilot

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
