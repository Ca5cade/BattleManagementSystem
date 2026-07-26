import asyncio
import json
from ai_core.agent_router import AgentRouter

async def main():
    agent = AgentRouter()
    agent.battlespace_state = {
        "camera": {"lat": 35.8273, "lon": 10.6367, "height": 2000},
        "units": []
    }
    response = await agent.process_message("do area intelligence")
    print(json.dumps(response, indent=2))

if __name__ == "__main__":
    asyncio.run(main())
