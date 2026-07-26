"""
Command BMS — Offline Label & Boundary Tile Seeder
Downloads transparent PNG boundary and label tiles from ESRI Reference Maps.
"""

import os
import sys
import math
import time
import argparse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

# ESRI World Boundaries and Places (Labels with transparent backgrounds)
TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"

def lat_lon_to_tile(lat, lon, zoom):
    lat_rad = math.radians(lat)
    n = 2 ** zoom
    x = int((lon + 180.0) / 360.0 * n)
    y = int((1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n)
    return x, y

def count_tiles(bbox, zoom_min, zoom_max):
    total = 0
    for z in range(zoom_min, zoom_max + 1):
        x_min, y_min = lat_lon_to_tile(bbox["north"], bbox["west"], z)
        x_max, y_max = lat_lon_to_tile(bbox["south"], bbox["east"], z)
        total += (x_max - x_min + 1) * (y_max - y_min + 1)
    return total

def download_tile(z, x, y, output_dir):
    url = TILE_URL.format(z=z, x=x, y=y)
    out_path = os.path.join(output_dir, str(z), str(x), f"{y}.png")

    if os.path.exists(out_path) and os.path.getsize(out_path) > 100:
        return "skip"

    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    HEADERS = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "image/png,*/*;q=0.8"
    }

    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=10) as response:
                if response.getcode() != 200:
                    continue
                data = response.read()
                # Empty tiles (just transparent) are usually small but valid, so we accept >= 100 bytes
                if len(data) < 100: 
                    continue
                with open(out_path, "wb") as f:
                    f.write(data)
            return "ok"
        except urllib.error.HTTPError as e:
            # 404 means no labels/boundaries exist in this ocean/empty tile
            if e.code == 404:
                return "empty"
            time.sleep(1.0)
        except Exception:
            time.sleep(1.0)
    return "fail"

def main():
    parser = argparse.ArgumentParser(description="Command — Offline Label Seeder")
    parser.add_argument("--output", default=os.path.join(os.path.dirname(__file__), "..", "infrastructure", "tileserver", "data", "labels"),
                        help="Output directory for label tiles")
    parser.add_argument("--mode", choices=["tunisia_hq", "world_base", "tunisia_full"], default="tunisia_hq", help="Which bounding box/zoom to use")
    parser.add_argument("--threads", type=int, default=16, help="Number of parallel download threads")
    args = parser.parse_args()

    REGIONS = {
        "tunisia_hq": {"bbox": {"west": 10.2, "south": 35.5, "east": 11.2, "north": 36.5}, "z_min": 0, "z_max": 13},
        "tunisia_full": {"bbox": {"west": 7.3, "south": 30.2, "east": 11.6, "north": 37.4}, "z_min": 6, "z_max": 11},
        "world_base": {"bbox": {"west": -180.0, "south": -85.0, "east": 180.0, "north": 85.0}, "z_min": 0, "z_max": 5}
    }

    config = REGIONS[args.mode]
    bbox = config["bbox"]
    z_min = config["z_min"]
    z_max = config["z_max"]

    output_dir = os.path.abspath(args.output)
    os.makedirs(output_dir, exist_ok=True)

    total = count_tiles(bbox, z_min, z_max)
    print(f"+----------------------------------------------+")
    print(f"|  Command -- Offline Label Seeder          |")
    print(f"|  Mode   : {args.mode}")
    print(f"|  Tiles  : ~{total:,} estimated")
    print(f"|  Output : {output_dir}")
    print(f"+----------------------------------------------+\n")

    downloaded, skipped, failed, empty = 0, 0, 0, 0

    with ThreadPoolExecutor(max_workers=args.threads) as executor:
        futures = []
        for z in range(z_min, z_max + 1):
            x_min, y_min = lat_lon_to_tile(bbox["north"], bbox["west"], z)
            x_max, y_max = lat_lon_to_tile(bbox["south"], bbox["east"], z)
            for x in range(x_min, x_max + 1):
                for y in range(y_min, y_max + 1):
                    futures.append(executor.submit(download_tile, z, x, y, output_dir))

        for i, future in enumerate(as_completed(futures)):
            result = future.result()
            if result == "ok": downloaded += 1
            elif result == "skip": skipped += 1
            elif result == "empty": empty += 1
            else: failed += 1

            if (i + 1) % 50 == 0 or (i + 1) == len(futures):
                pct = ((i + 1) / len(futures)) * 100
                sys.stdout.write(f"\r  [{pct:5.1f}%] DL: {downloaded} | Skip: {skipped} | Empty/Ocean: {empty} | Fail: {failed}")
                sys.stdout.flush()

    print(f"\n\n  [OK] Label Seeding complete!")

if __name__ == "__main__":
    main()
