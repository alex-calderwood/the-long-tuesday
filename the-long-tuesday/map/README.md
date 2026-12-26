Cut New York City out of OpenStreetMap into small static tiles, so the game can say where you are and point to places there with no live map service. Everywhere else the map is fetched as it is needed (`functions/api/area.js`).

## Files

- `10-cut-the-tiles.js`: Cuts a New York City extract into tiles of named streets, corners and places, by the rules in `navigation/25-cut-the-map.js`. Run by hand, rarely.
- `MAP-DATA.txt`: The OpenStreetMap credit and ODbL notice that ships with the site.
- `tiles/`: The tiles themselves, about 1,200 small JSON files and `index.json` (about 6 MB in all, about 2 MB compressed). Checked in so the site builds without the big extract.

## Remaking the tiles

You need `osmium` and a Geofabrik New York State extract. The Overpass API is not needed for this; cut a downloaded extract instead.

```
osmium extract -b -74.28,40.48,-73.68,40.93 new-york.osm.pbf -o nyc.pbf
osmium tags-filter nyc.pbf w/highway=primary,secondary,tertiary,residential,unclassified,living_street,pedestrian,primary_link,secondary_link,tertiary_link -o streets.pbf
osmium export streets.pbf -f geojsonseq --geometry-types=linestring -o streets.geojsonseq
osmium tags-filter nyc.pbf nwr/leisure=park,garden,playground nwr/railway=station nwr/station=subway nwr/amenity=library,place_of_worship,cafe,theatre,townhall,post_office,courthouse,fire_station,marketplace nwr/tourism=museum,artwork,gallery nwr/natural=water nwr/place=square nwr/man_made=pier,lighthouse -o places.pbf
osmium export places.pbf -f geojsonseq --geometry-types=point,polygon -o places.geojsonseq
npm run tiles -- streets.geojsonseq places.geojsonseq
```
