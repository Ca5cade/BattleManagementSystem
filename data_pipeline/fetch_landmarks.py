import requests
import json
import os

def fetch_landmarks():
    """
    Downloads tactical landmarks (Places of Worship, Monuments, and landmarks) 
    from the OSM Overpass API for the Tunisian theater.
    """
    # Query using Tunisia's specific Overpass Area to prevent giant bounding-box 504 timeouts.
    query = """
    [out:json][timeout:300];
    area["ISO3166-1"="TN"][admin_level=2]->.tunisia;
    (
      node["amenity"~"place_of_worship|hospital|police|fire_station|school|university|pharmacy|fuel|bank|atm|townhall"](area.tunisia);
      node["historic"="monument"](area.tunisia);
      node["tourism"~"landmark|hotel"](area.tunisia);
      node["shop"="supermarket"](area.tunisia);
    );
    out body;
    """
    
    overpass_url = "https://overpass-api.de/api/interpreter"
    
    print("[+] Querying Overpass API for landmarks in Tunisia...")
    
    try:
        response = requests.post(overpass_url, data={'data': query})
        response.raise_for_status()
        data = response.json()
        
        # Save to local tile server data folder
        output_dir = os.path.join(os.path.dirname(__file__), "..", "infrastructure", "tileserver", "data")
        output_path = os.path.join(output_dir, "landmarks.json")
        
        # Ensure output directory exists
        if not os.path.exists(output_dir):
            os.makedirs(output_dir)
            
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            
        print(f"[+] Download complete: {len(data.get('elements', []))} landmarks saved to {output_path}")
        
    except Exception as e:
        print(f"[-] FATAL: Failed to fetch landmarks: {e}")

if __name__ == "__main__":
    fetch_landmarks()
