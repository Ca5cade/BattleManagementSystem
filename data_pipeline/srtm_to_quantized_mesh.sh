#!/bin/bash
# Pre-requisite: GDAL installed and cesium-terrain-builder (ctb-tile) compiled.

INPUT_TIF=$1
OUTPUT_DIR=$2

if [ -z "$INPUT_TIF" ] || [ -z "$OUTPUT_DIR" ]; then
    echo "Usage: ./srtm_to_quantized_mesh.sh <input_merged.tif> <output_dir>"
    exit 1
fi

echo "Building terrain tiles for Cesium..."
# ctb-tile creates the quantized-mesh structure
ctb-tile -o "$OUTPUT_DIR" "$INPUT_TIF"
echo "Creating layer.json metadata..."
ctb-tile -o "$OUTPUT_DIR" -l "$INPUT_TIF"
echo "Compression to gzip format for optimal edge delivery..."
find "$OUTPUT_DIR" -type f -name "*.terrain" -exec gzip -9 {} \+
find "$OUTPUT_DIR" -type f -name "*.terrain.gz" -exec rename 's/\.terrain\.gz$/.terrain/' {} \+
echo "Complete!"
