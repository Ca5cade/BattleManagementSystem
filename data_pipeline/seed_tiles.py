"""
Command BMS — Offline Satellite Tile Seeder
Downloads high-resolution satellite tiles from ESRI World Imagery (freely available)
for offline tactical operations.

Usage:
    python seed_tiles.py                          # Default: Tunisia, zoom 0-15
    python seed_tiles.py --zoom-max 17            # Higher detail (warning: large download)
    python seed_tiles.py --bbox 9.5 34.5 10.5 35  # Custom bounding box
"""

import os
import sys
import math
import time
import argparse
import urllib.request
import urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

# ESRI World Imagery — High-resolution global coverage (Generally more resilient for offline seeding)
TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"

# Tunisia full coverage bounding box
DEFAULT_BBOX = {
    "west": 7.5,
    "south": 30.2,
    "east": 11.6,
    "north": 37.4
}


def lat_lon_to_tile(lat, lon, zoom):
    """Convert lat/lon to tile coordinates at given zoom level."""
    lat_rad = math.radians(lat)
    n = 2 ** zoom
    x = int((lon + 180.0) / 360.0 * n)
    y = int((1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n)
    return x, y


def count_tiles(bbox, zoom_min, zoom_max):
    """Estimate total tile count for the given region and zoom range."""
    total = 0
    for z in range(zoom_min, zoom_max + 1):
        x_min, y_min = lat_lon_to_tile(bbox["north"], bbox["west"], z)
        x_max, y_max = lat_lon_to_tile(bbox["south"], bbox["east"], z)
        total += (x_max - x_min + 1) * (y_max - y_min + 1)
    return total


def download_tile(z, x, y, output_dir):
    """Download a single tile and save it to the output directory."""
    url = TILE_URL.format(z=z, x=x, y=y)
    out_path = os.path.join(output_dir, str(z), str(x), f"{y}.png")

    if os.path.exists(out_path) and os.path.getsize(out_path) > 1000:
        return "skip"

    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    # Use a modern browser User-Agent to avoid being blocked/throttled
    HEADERS = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Referer": "https://www.google.com/"
    }

    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=15) as response:
                if response.getcode() != 200:
                    continue
                data = response.read()
                # Verify data is a real image and not a 1-byte empty response or 1x1 placeholder
                if len(data) < 5000: 
                    continue
                with open(out_path, "wb") as f:
                    f.write(data)
            return "ok"
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return "fail"


def main():
    parser = argparse.ArgumentParser(description="Command — Offline Satellite Tile Seeder")
    parser.add_argument("--output", default=os.path.join(os.path.dirname(__file__), "..", "infrastructure", "tileserver", "data", "satellite"),
                        help="Output directory for satellite tiles")
    parser.add_argument("--global-base", action="store_true", help="Download a low-res global base map (Zoom 0-8)")
    parser.add_argument("--region", choices=["tunisia", "world"], default="tunisia", help="Which bounding box to use")
    parser.add_argument("--zoom-min", type=int, default=0, help="Minimum zoom level")
    parser.add_argument("--zoom-max", type=int, default=15, help="Maximum zoom level (15=street, 17=building, 19=max)")
    parser.add_argument("--bbox", nargs=4, type=float, metavar=("WEST", "SOUTH", "EAST", "NORTH"),
                        help="Bounding box: west south east north")
    parser.add_argument("--threads", type=int, default=16, help="Number of parallel download threads")
    args = parser.parse_args()

    # Predefined Regions
    REGIONS = {
        "tunisia": {"west": 7.5, "south": 30.2, "east": 11.6, "north": 37.4},
        "world": {"west": -180.0, "south": -85.0, "east": 180.0, "north": 85.0}
    }

    bbox = REGIONS[args.region]
    if args.bbox:
        bbox = {"west": args.bbox[0], "south": args.bbox[1], "east": args.bbox[2], "north": args.bbox[3]}

    if args.global_base:
        # Override for global low-res base
        bbox = REGIONS["world"]
        args.zoom_max = min(args.zoom_max, 8)
        print("[!] Global Base Mode Active (Zoom 0-8)")

    output_dir = os.path.abspath(args.output)
    os.makedirs(output_dir, exist_ok=True)

    total = count_tiles(bbox, args.zoom_min, args.zoom_max)
    print(f"+----------------------------------------------+")
    print(f"|  Command -- Offline Tile Seeder           |")
    print(f"+----------------------------------------------+")
    print(f"|  Region : [{bbox['west']}, {bbox['south']}] -> [{bbox['east']}, {bbox['north']}]")
    print(f"|  Zoom   : {args.zoom_min} -> {args.zoom_max}")
    print(f"|  Tiles  : ~{total:,} estimated")
    print(f"|  Output : {output_dir}")
    print(f"|  Threads: {args.threads}")
    print(f"+----------------------------------------------+")
    print()

    downloaded = 0
    skipped = 0
    failed = 0

    with ThreadPoolExecutor(max_workers=args.threads) as executor:
        futures = []
        for z in range(args.zoom_min, args.zoom_max + 1):
            x_min, y_min = lat_lon_to_tile(bbox["north"], bbox["west"], z)
            x_max, y_max = lat_lon_to_tile(bbox["south"], bbox["east"], z)
            for x in range(x_min, x_max + 1):
                for y in range(y_min, y_max + 1):
                    futures.append(executor.submit(download_tile, z, x, y, output_dir))

        for i, future in enumerate(as_completed(futures)):
            result = future.result()
            if result == "ok":
                downloaded += 1
            elif result == "skip":
                skipped += 1
            else:
                failed += 1

            if (i + 1) % 100 == 0 or (i + 1) == len(futures):
                pct = ((i + 1) / len(futures)) * 100
                sys.stdout.write(f"\r  [{pct:5.1f}%] Downloaded: {downloaded} | Skipped: {skipped} | Failed: {failed} | Total: {i+1}/{len(futures)}")
                sys.stdout.flush()

    print(f"\n\n  [OK] Seeding complete!")
    print(f"    Downloaded : {downloaded}")
    print(f"    Skipped    : {skipped} (already cached)")
    print(f"    Failed     : {failed}")
    print(f"    Location   : {output_dir}")


if __name__ == "__main__":
    main()
