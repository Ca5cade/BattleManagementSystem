"""
Standalone debug script - runs the full geolocation pipeline offline on a test image.
Usage: .venv/Scripts/python debug_pipeline.py <path_to_image>
"""
import sys, asyncio, base64, httpx, json, io, os, re
from pathlib import Path

# Fix unicode printing on Windows console
if sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass

OVERPASS_SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]

async def overpass_query(query: str, client: httpx.AsyncClient) -> dict:
    for server in OVERPASS_SERVERS:
        try:
            r = await client.post(server, content=query.encode("utf-8"),
                headers={"Content-Type": "application/x-www-form-urlencoded"}, timeout=30.0)
            print(f"  Overpass {server}: HTTP {r.status_code}, body_len={len(r.content)}")
            if r.status_code == 200 and r.content:
                return r.json()
        except Exception as e:
            print(f"  Overpass {server} failed: {e}")
    return {}

async def debug_photo(image_path: str):
    os.chdir(Path(__file__).parent)
    image_bytes = Path(image_path).read_bytes()
    image_b64 = base64.b64encode(image_bytes).decode()
    print(f"\n{'='*60}\nDEBUG PIPELINE: {image_path}\n{'='*60}\n")

    # ---- Layer 1: EXIF ----
    from PIL import Image as PILImage
    try:
        img = PILImage.open(io.BytesIO(image_bytes))
        exif_data = img._getexif() or {}
        gps_info = exif_data.get(34853)
        print(f"[1] EXIF GPS present: {gps_info is not None}")
    except Exception as e:
        print(f"[1] EXIF: {e}")

    # ---- Layer 2: City Classifier ----
    print(f"\n[2] Loading city classifier...")
    from ai_core.city_classifier import city_classifier
    city_classifier.load()
    pred = city_classifier.predict(image_bytes)
    print(f"[2] Top-1: {pred['city']}  conf={pred['confidence']:.4f}")
    top3 = pred['top3']
    print(f"[2] Top-3: {[(r['city'], round(r['confidence'],3), r['lat'], r['lng']) for r in top3]}")
    ml_lat, ml_lng = pred['lat'], pred['lng']
    city = pred['city']

    # ---- Layer 3: Overpass POIs across ALL top-3 cities ----
    print(f"\n[3] Querying Overpass for POIs across top-3 cities...")
    all_pois = []
    seen_keys = set()
    async with httpx.AsyncClient() as client:
        for candidate in top3:
            c_lat, c_lng = candidate["lat"], candidate["lng"]
            if c_lat == 0 and c_lng == 0:
                continue
            q = f"""[out:json][timeout:25];\n(\n  node["name"](around:5000,{c_lat},{c_lng});\n  way["name"](around:5000,{c_lat},{c_lng});\n);\nout center tags;"""
            print(f"  Querying around {candidate['city']} ({c_lat}, {c_lng})...")
            data = await overpass_query(q, client)
            batch = []
            for el in data.get("elements", []):
                n = el.get("tags", {}).get("name", "").strip()
                if not n: continue
                if el["type"] == "node":
                    batch.append({"name": n, "lat": float(el["lat"]), "lng": float(el["lon"])})
                elif el["type"] == "way" and "center" in el:
                    batch.append({"name": n, "lat": float(el["center"]["lat"]), "lng": float(el["center"]["lon"])})
            for p in batch:
                k = f"{p['name']}_{p['lat']:.4f}_{p['lng']:.4f}"
                if k not in seen_keys:
                    seen_keys.add(k)
                    all_pois.append(p)
            print(f"  {candidate['city']}: {len(batch)} POIs (running total: {len(all_pois)})")

    print(f"\n[3] TOTAL unique POIs: {len(all_pois)}")

    # ---- Layer 4: CLIP semantic matching ----
    if all_pois:
        print(f"\n[4] CLIP matching against {len(all_pois)} POIs...")
        from ai_core.landmark_matcher import landmark_matcher
        m = landmark_matcher.predict_from_pois(image_bytes, all_pois, ml_lat, ml_lng)
        if m:
            print(f"[4] CLIP winner: '{m['landmark']}' @ lat={m['lat']}, lng={m['lng']}, conf={m['confidence']:.4f}")
        else:
            print(f"[4] CLIP: no result")
    else:
        print(f"\n[4] Skipped - no POIs")

    # ---- Layer 5: Qwen VLM ----
    print(f"\n[5] Testing Qwen VLM (WITHOUT format:json)...")
    prompt = (
        f"You are a tactical geolocation AI. Attached is a photo taken in Tunisia near {city}.\n\n"
        "Task 1: Carefully read ALL visible text in the image (storefronts, bank signs, street signs, "
        "business names, license plates, any written text). This is the highest priority.\n"
        "Task 2: Provide a brief tactical assessment of the scene (1-2 sentences).\n\n"
        "Respond with a JSON object only:\n"
        "{\"landmark_or_sign\": \"EXACT text you can read from the image, or null if none\", "
        "\"assessment\": \"brief scene description\"}\n\n"
        "If you see a bank name, shop name, or any sign, include it EXACTLY as written."
    )
    landmark_text = None
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.post(
                "http://localhost:11434/api/generate",
                json={"model": "qwen3.5:latest", "prompt": prompt, "images": [image_b64],
                      "stream": False, "options": {"temperature": 0.05, "num_predict": 256}},
                timeout=300.0
            )
            print(f"[5] Qwen HTTP: {resp.status_code}")
            if resp.status_code == 200:
                resp_json = resp.json()
                raw = resp_json.get("response", "") + resp_json.get("thinking", "")
                raw = raw.strip()
                print(f"[5] Combined response+thinking length: {len(raw)}")
                
                json_match = re.search(r'\{[^{}]*\}', raw, re.DOTALL)
                if json_match:
                    try:
                        parsed = json.loads(json_match.group())
                        landmark_text = parsed.get("landmark_or_sign")
                        print(f"[5] landmark_or_sign = '{landmark_text}'")
                        print(f"[5] assessment = '{parsed.get('assessment','')[:150]}'")
                    except:
                        print(f"[5] JSON parse failed from: {json_match.group()[:200]}")
                else:
                    print(f"[5] No JSON found in response")
        except Exception as e:
            print(f"[5] Error: {e}")

    # ---- Layer 5b: name-search + pure-vision disambiguation ----
    if landmark_text and str(landmark_text).lower() not in ("null", "none", ""):
        print(f"\n[5b] Overpass name-search for '{landmark_text}' within 15km of ALL top-3 cities...")
        safe = str(landmark_text).replace('"', '').replace("'", "")
        best_pois = []
        async with httpx.AsyncClient() as client:
            for candidate in top3:
                c_lat, c_lng = candidate["lat"], candidate["lng"]
                q = f"""[out:json][timeout:20];\n(\n  node["name"~"{safe}",i](around:15000,{c_lat},{c_lng});\n  way["name"~"{safe}",i](around:15000,{c_lat},{c_lng});\n);\nout center tags;"""
                data = await overpass_query(q, client)
                for el in data.get("elements", []):
                    en = el.get("tags", {}).get("name", landmark_text).strip()
                    if el["type"] == "node":
                        best_pois.append({"name": en, "lat": float(el["lat"]), "lng": float(el["lon"])})
                    elif el["type"] == "way" and "center" in el:
                        best_pois.append({"name": en, "lat": float(el["center"]["lat"]), "lng": float(el["center"]["lon"])})
        print(f"[5b] Found {len(best_pois)} branches: {best_pois}")
        if best_pois:
            from ai_core.landmark_matcher import landmark_matcher
            m = landmark_matcher.predict_from_pois(image_bytes, best_pois, ml_lat, ml_lng, pure_vision=True)
            if m:
                print(f"[5b] Pure-vision WINNER: '{m['landmark']}' @ lat={m['lat']}, lng={m['lng']}")
            else:
                print(f"[5b] Pure-vision: no result, nearest={best_pois[0]}")
    else:
        print(f"\n[5b] Skipped - no text found by Qwen")

    print(f"\n{'='*60}\nDONE\n{'='*60}\n")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python debug_pipeline.py <image_path>")
        sys.exit(1)
    asyncio.run(debug_photo(sys.argv[1]))
