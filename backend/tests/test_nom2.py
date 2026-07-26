import asyncio, httpx
async def run():
  async with httpx.AsyncClient() as client:
    resp = await client.get('https://nominatim.openstreetmap.org/search', params={'q': 'hammam sousse', 'format': 'json', 'limit': 1, 'countrycodes': 'TN'}, headers={'User-Agent': 'CommandBMS/1.0'})
    print(resp.status_code)
    import json
    print(json.dumps(resp.json()))
asyncio.run(run())
