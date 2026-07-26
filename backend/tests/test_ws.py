import asyncio
import websockets
import json

async def test_ws():
    uri = "ws://localhost:8000/ws/agent"
    async with websockets.connect(uri) as websocket:
        # Receive welcome message
        welcome = await websocket.recv()
        print(f"Welcome: {welcome}")
        
        # Send "do area intelligence"
        await websocket.send(json.dumps({
            "type": "chat",
            "message": "do area intelligence"
        }))
        
        # Receive thinking
        thinking = await websocket.recv()
        print(f"Thinking: {thinking}")
        
        # Receive response
        response = await websocket.recv()
        print(f"Response: {response}")

if __name__ == "__main__":
    asyncio.run(test_ws())
