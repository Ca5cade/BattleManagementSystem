import urllib.request, json, os

# Operational Theater: Tunisia (expanded)
# 30.0N to 38.0N, 7.0E to 12.0E
query = """[out:json][timeout:60];
(
  way["natural"="coastline"](30.0, 7.0, 38.0, 12.0);
);
out geom;"""

try:
    print("Fetching expanded Tunisian theater coastline...")
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', data=query.encode('utf-8'))
    res = urllib.request.urlopen(req)
    data = json.loads(res.read().decode('utf-8'))

    features = []
    for el in data.get('elements', []):
        if el['type'] == 'way' and 'geometry' in el:
            coords = [[p['lon'], p['lat']] for p in el['geometry']]
            features.append({
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": coords
                },
                "properties": el.get('tags', {})
            })

    geojson = {
        "type": "FeatureCollection",
        "features": features
    }

    print(f'Got {len(features)} coastal segments.')

    os.makedirs('src/assets', exist_ok=True)
    with open('src/assets/sea.json', 'w') as f:
        json.dump(geojson, f)
    print('Saved GeoJSON to src/assets/sea.json')
except Exception as e:
    print('Error:', e)
