import asyncio, httpx
async def run():
  async with httpx.AsyncClient() as client:
    try:
      resp = await client.get('https://nominatim.openstreetmap.org/search', params={'q': 'hammam sousse', 'format': 'json', 'limit': 1, 'countrycodes': 'TN'}, headers={'User-Agent': 'CommandBMS/1.0'}, timeout=10.0)
      print(resp.status_code, resp.text)
    except Exception as e: print('Error:', e)
asyncio.run(run())
