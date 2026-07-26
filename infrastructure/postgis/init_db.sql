-- Command BMS — Database Initialization
-- Run with: psql -U bms_user -d grand_atlas -f init_db.sql

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS hstore;

-- Table for explicit tactical markers (CoT data)
CREATE TABLE IF NOT EXISTS tactical_markers (
    id VARCHAR(50) PRIMARY KEY,
    sidc VARCHAR(30) NOT NULL,
    geom GEOMETRY(Point, 4326),
    altitude FLOAT,
    timestamp TIMESTAMP,
    properties JSONB
);

-- Create spatial index for pg_tileserv performance
CREATE INDEX IF NOT EXISTS tactical_markers_geom_idx
    ON tactical_markers USING GIST (geom);
