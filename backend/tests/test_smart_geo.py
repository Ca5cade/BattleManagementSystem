import asyncio
from ai_core.agent_router import AgentRouter

tests = [
    ('medenine city',   'medenine',      33.35),
    ('sfax downtown',   'sfax',          34.74),
    ('go to tunis',     'tunis',         36.80),
    ('mednine',         'medenine',      33.35),   # typo
    ('suse',            'sousse',        35.82),   # typo
    ('hammam souse',    'hammam sousse', 35.86),   # typo
    ('tatauine',        'tataouine',     32.92),   # typo
    ('djerba island',   'djerba',        33.80),   # noise word
    ('monastir area',   'monastir',      35.75),   # noise word
    ('le kef',          'le kef',        36.18),   # two-word
    ('msaken',          'msaken',        35.73),
]

async def run():
    a = AgentRouter()
    print(f"{'Input':<25} {'Expected':<18} {'Got':<18} {'Lat':>8} {'OK'}")
    print('-' * 80)
    for inp, expected, exp_lat in tests:
        geo = await a.handle_geocode(inp)
        if 'error' in geo:
            print(f"{inp:<25} {expected:<18} {'NOT FOUND':<18} {'':>8} FAIL")
        else:
            lat = geo['lat']
            name = geo.get('name', '?')[:17]
            ok = abs(lat - exp_lat) < 0.5
            print(f"{inp:<25} {expected:<18} {name:<18} {lat:>8.4f} {'OK' if ok else 'MISS'}")

asyncio.run(run())
