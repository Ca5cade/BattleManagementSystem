import asyncio
from ai_core.agent_router import AgentRouter

async def run():
    a = AgentRouter()
    
    print('=== Test 1: go to hammam sousse ===')
    r = await a.process_message('go to hammam sousse')
    tc = r.get('tool_calls', [])
    if tc:
        print(f"SUCCESS: fly_to lat={tc[0]['arguments']['lat']:.4f} lon={tc[0]['arguments']['lon']:.4f}")
    else:
        print(f"FAIL: {r['text']}")
    
    print('=== Test 2: fly to monastir ===')
    r = await a.process_message('fly to monastir')
    tc = r.get('tool_calls', [])
    if tc:
        print(f"SUCCESS: fly_to lat={tc[0]['arguments']['lat']:.4f} lon={tc[0]['arguments']['lon']:.4f}")
    else:
        print(f"FAIL: {r['text']}")

    print('=== Test 3: navigate to sfax ===')
    r = await a.process_message('navigate to sfax')
    tc = r.get('tool_calls', [])
    if tc:
        print(f"SUCCESS: fly_to lat={tc[0]['arguments']['lat']:.4f} lon={tc[0]['arguments']['lon']:.4f}")
    else:
        print(f"FAIL: {r['text']}")

asyncio.run(run())
