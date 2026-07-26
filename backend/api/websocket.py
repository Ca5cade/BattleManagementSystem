import logging
from fastapi import WebSocket

logger = logging.getLogger("bms_websocket")

class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []
        # Lazy import to avoid circular dependency
        self.mesh_node = None

    def bind_mesh(self, mesh_node):
        self.mesh_node = mesh_node

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"Yjs Client connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(f"Yjs Client disconnected. Total: {len(self.active_connections)}")

    async def broadcast_bytes(self, message: bytes, sender: WebSocket = None):
        """Broadcasts binary CRDT updates from one WS to all other local WS."""
        for connection in self.active_connections:
            if connection != sender:
                try:
                    await connection.send_bytes(message)
                except Exception as e:
                    logger.error(f"Failed to send to client: {e}")

        # Also push to the RNS Mesh so remote operators get it
        if self.mesh_node and sender is not None:
             self.mesh_node.broadcast_to_mesh(message)

    async def inject_from_mesh(self, message: bytes):
        """Called by Reticulum when a packet arrives from over the radio."""
        # Broadcast to all local frontend connections
        for connection in self.active_connections:
            try:
                await connection.send_bytes(message)
            except Exception as e:
                pass

manager = ConnectionManager()
