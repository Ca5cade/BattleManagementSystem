import asyncio, sys
sys.stdout.reconfigure(encoding='utf-8')
from ai_core.agent_router import AgentRouter

tests = [
    ('medenine city',   'medenine',      33.35),
    ('sfax downtown',   'sfax',          34.74),
    ('mednine',         'medenine',      33.35),
    ('suse',            'sousse',        35.82),
    ('hammam souse',    'hammam sousse', 35.86),
    ('tatauine',        'tataouine',     32.92),
    ('djerba island',   'djerba',        33.80),
    ('monastir area',   'monastir',      35.75),
    ('le kef',          'le kef',        36.18),
    ('msaken',          'msaken',        35.73),
    ('bizerte city',    'bizerte',       37.27),
    ('sfax region',     'sfax',          34.74),
]

async def run():
    a = AgentRouter()
    passed = 0
    for inp, expected, exp_lat in tests:
        geo = await a.handle_geocode(inp)
        if 'error' in geo:
            print(f"FAIL  {inp!r:28} -> NOT FOUND (expected {expected})")
        else:
            lat = geo['lat']
            ok = abs(lat - exp_lat) < 0.5
            src = geo.get('source','?')[:12]
            print(f"{'OK  ' if ok else 'MISS'} {inp!r:28} -> lat={lat:.4f} src={src}")
            if ok: passed += 1
    print(f"\n{passed}/{len(tests)} tests passed")

asyncio.run(run())
