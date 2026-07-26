import asyncio
from ai_core.agent_router import AgentRouter
async def run():
  a = AgentRouter()
  res = await a.process_message('go to hammam sousse')
  print(res)
asyncio.run(run())
