# Michigan trout map data

## What a point means

A green dot marks a Trout Trails, state launch or Forest Service record. A brown square marks a regulation reference or a stream junction. It does not identify a parking spot or establish permission to cross land. For Trout Trails the listing year describes the source record. Parking and access have no inspection date here. Maps and guide links point to [Michigan DNR](https://www.michigan.gov/dnr/things-to-do/fishing/maps) for current rules.

A diamond is a USGS monitoring location. Flow and temperature come from the exact station number in the associated river's `allGauges` array. The existing observation policy expires each sensor separately. Gray indicates no usable flow or temperature. A rating belongs to that station alone. A missing feed leaves the catalog searchable. A station with no readings stays discoverable.

## December 19, 2026 additions

The directory retains 310 Trout Trails records and 91 station IDs. Another 72 places come from the [DNR boating access inventory](https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/PRDBASPublicView/FeatureServer/0), the [Forest Service recreation inventory](https://services1.arcgis.com/gGHDlz6USftL5Pau/ArcGIS/rest/services/FS_Recreation_One_App_Online_View/FeatureServer/0) and the DNR trout stream layer. Keep the 41 `bas-`, 18 `fs-`, seven `rule-` and six `mouth-` identifiers distinct. Their species lists are empty by design. Filtered species searches use the Trout Trails evidence alone. Road crossings and agency features establish neither a right to cross property nor an open facility.

Trout Trails 175 is the fourth hold. Its old position is inland and cannot distinguish the launches at Tippy Dam. The 2016 record remains searchable without coordinates. Use the DNR records for the upper launch (657, pond) and lower launch (659, river), keeping them separate from Trout Trails 174 on the south side. Check [Tippy Dam Recreation Area](https://www.michigan.gov/recsearch/parks/TippyDam) and signed entrances before publishing any routing. See [the river source notes](trout-river-pilot.md) for the rebuild procedure.

## December 17, 2026 baseline

- The [DNR Trout Trail Points layer](https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/TroutTrailPointsOpenData/FeatureServer/0) supplied 310 catalog records. Retain each original site number and DNR GlobalID. The map uses `latitude2` and `longitude2` for continuity. Preserve the separate feature geometry in the private snapshot.
- `data/trout-waters.json` explicitly groups the site numbers into 125 directory entries. Grouping by name fragments has been retired. County, branch, report coverage and place of access are separate decisions.
- Dogtown (210) and Smith Bridge (226) have identical coordinates. Nearby Canoe Harbor (206) is part of the same review. All three appear in searches without a pin. Keep these on hold until a land manager or other independent source confirms the entrances.
- [USGS monitoring locations](https://api.waterdata.usgs.gov/ogcapi/v1/collections/monitoring-locations) supplied names and coordinates for 91 distinct stations in `lib/rivers.js`. The 63 report keys cover 62 unique primary stations. Both Paint River links resolve to 04061500.
- Kellogg’s Bridge (247) links to 04135800. The North Branch listing has no automatic score. South Branch station 04135700 and Mio 04136500 remain distinct. Graves Crossing (45) on the Jordan has a side selector in the river view.
- No routing coordinates, inferred regulations or inherited ratings are provided for access listings. The original directions and full source notes belong in the private archive. Future changes to parking or regulations need their own dated evidence and review.

## Boardman correction and station policy

The fifth withheld listing is Trout Trails 146. The “Bitner Road” catalog point lies about 3.7 km from the Beitner Road crossing. Both spellings are searchable. The separate square marks the DNR classification change, close to the StreetMap crossing. No routing or access at the old site can be inferred. Keep it off the public coordinate layer until the intended approach is confirmed.

On the Boardman, use 04126970 for the upper river report. The Beitner gauge (04127200) remains searchable and has its own observation state. See [river map notes](trout-river-pilot.md) for the station history transition and the six Rifle confluences.

## Refresh

1. Export the DNR point layer with all fields and geometry in EPSG:4326, checking pagination and transfer limits. Keep an immutable private snapshot outside the source tree with the source URL, date, checksums and `records` entries containing `siteId`, `attributes` and `catalogGeometry`. Match on `attributes.globalid`. Never reuse a number for a different site. Review membership changes before editing the public ID crosswalk.
2. Fetch USGS `monitoring-locations/items` using `f=json`, an adequate `limit` and `id=USGS-04135800,USGS-04136500,...` for the unique station strings in the river registry. Keep leading zeroes. Save the complete GeoJSON FeatureCollection locally.
3. Run the following commands from the repository root with private input paths outside the working tree.


~~~sh
node scripts/trout-catalog.mjs /private/trails.json /private/usgs.json
npm test
~~~

4. Inspect changes in `public/trout-access-points.json`, `public/trout-stations.json` and `public/water-bodies.json` together. Deliberately reconcile moved sites and changed names or counties. Keep the hold list and owner corrections separate from raw imports. Increment the release query string on the homepage, map, map script and service worker and change the service worker cache name when assets change.
5. Test with browser fixtures. The browser runner uses Chrome or the executable named by `CHROMIUM_PATH` for the map suite. The original observations suite expects Chrome. No external requests are needed while running either suite.

~~~sh
npm install --no-save --package-lock=false playwright@1.58.2 leaflet@1.9.4 leaflet.markercluster@1.5.3
node scripts/verify-trout-map-browser.mjs
node scripts/verify-trout-observations-browser.mjs
~~~

Test `/map.html?water=north-branch-au-sable-river`, `?site=210`, `?station=04135800`, `?river=paint-river-up` and a legacy latitude/longitude viewport. Compare phone and desktop use, including browser history, feed failure, missing tiles and old saved links. Confirm the worker replaces the previous release on repeat visits. A stale observation must never become current after an offline reload.
