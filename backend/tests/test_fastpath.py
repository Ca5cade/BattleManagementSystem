import asyncio
from ai_core.agent_router import AgentRouter

async def run():
    a = AgentRouter()
    
    print('=== Test 1: go to hammam sousse ===')
    r = await a.process_message('go to hammam sousse')
    print(f"text: {r['text']}")
    print(f"tool_calls: {r['tool_calls']}")
    print()
    
    print('=== Test 2: fly to monastir ===')
    r = await a.process_message('fly to monastir')
    print(f"text: {r['text']}")
    print(f"tool_calls: {r['tool_calls']}")
    print()
    
    print('=== Test 3: go to tunis ===')
    r = await a.process_message('go to tunis')
    print(f"text: {r['text']}")
    print(f"tool_calls: {r['tool_calls']}")
    print()

asyncio.run(run())
