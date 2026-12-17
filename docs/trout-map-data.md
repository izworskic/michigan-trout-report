# Michigan trout map data

## What a point means

A green dot is a Michigan DNR Trout Trails catalog location. It does not identify a parking spot or establish permission to cross land. The DNR listing year is the source year. It is not an inspection date. Maps and guide links point to [Michigan DNR](https://www.michigan.gov/dnr/things-to-do/fishing/maps) for current rules.

A diamond is a USGS monitoring location. Flow and temperature come from the exact station number in the associated river's `allGauges` array. The existing observation policy expires each sensor separately. Gray indicates no usable flow or temperature. A rating belongs to that station alone. A missing feed leaves the catalog searchable. A station with no readings stays discoverable.

## December 17, 2026 baseline

- The [DNR Trout Trail Points layer](https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/TroutTrailPointsOpenData/FeatureServer/0) supplied 310 catalog records. Retain each original site number and DNR GlobalID. The map uses `latitude2` and `longitude2` for continuity. Preserve the separate feature geometry in the private snapshot.
- `data/trout-waters.json` explicitly groups the site numbers into 125 directory entries. Grouping by name fragments has been retired. County, branch, report coverage and place of access are separate decisions.
- Dogtown (210) and Smith Bridge (226) have identical coordinates. Nearby Canoe Harbor (206) is part of the same review. All three appear in searches without a pin. Keep these on hold until a land manager or other independent source confirms the entrances.
- [USGS monitoring locations](https://api.waterdata.usgs.gov/ogcapi/v1/collections/monitoring-locations) supplied names and coordinates for 91 distinct stations in `lib/rivers.js`. The 63 report keys cover 62 unique primary stations. Both Paint River links resolve to 04061500.
- Kellogg’s Bridge (247) links to 04135800. The North Branch listing has no automatic score. South Branch station 04135700 and Mio 04136500 remain distinct. The Jordan at Graves Crossing (45) still needs reach-specific rule review.
- No routing coordinates, inferred regulations or inherited ratings are provided for access listings. The original directions and full source notes belong in the private archive. Future changes to parking or regulations need their own dated evidence and review.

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
