#!/bin/bash

# Import Tunisia OpenStreetMap PBF into PostGIS using osm2pgsql
PBF_FILE="tunisia-latest.osm.pbf"
DB_NAME="grand_atlas"
DB_USER="bms_user"

# Run this locally with osm2pgsql installed
osm2pgsql -d $DB_NAME -U $DB_USER -H localhost -P 5432 \
    --create --slim -G --hstore \
    $PBF_FILE

echo "OSM Data ingested to PostGIS."
