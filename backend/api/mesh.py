import RNS
import logging
import asyncio
from api.websocket import manager

logger = logging.getLogger("bms_mesh")

class MeshNode:
    def __init__(self):
        self.reticulum = None
        self.destination = None
        self.link = None

    def start(self):
        """Initializes the Reticulum Networking Stack."""
        logger.info("Initializing Reticulum Mesh Network...")
        # In production this uses /etc/reticulum/config for Serial/LoRa config
        self.reticulum = RNS.Reticulum()
        
        # Create a defined identity for this node
        self.identity = RNS.Identity()
        
        # Create a channel for Grand Atlas CRDT sync
        self.destination = RNS.Destination(
            self.identity,
            RNS.Destination.IN,
            RNS.Destination.SINGLE,
            "grand_atlas", "crdt"
        )
        
        # Bind the callback for incoming mesh packets
        self.destination.set_packet_callback(self._on_packet_received)
        logger.info("Reticulum Node active. Listening on grand_atlas.crdt")

    def _on_packet_received(self, data, packet):
        """Fired when an RNS packet arrives from over the radio/mesh."""
        logger.info(f"Received {len(data)} bytes from mesh.")
        
        # Reticulum runs its callbacks in a background thread, so we 
        # schedule the async broadcast onto the main event loop
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(manager.inject_from_mesh(data))
        except Exception as e:
            logger.error(f"Mesh to WS Injection failed: {e}")

    def broadcast_to_mesh(self, data: bytes):
        """Sends a Yjs CRDT binary blob over the mesh."""
        if not self.reticulum:
            return
            
        try:
            # Broadcast destination to all listening nodes on the local mesh
            # For PLAIN type destinations, no identity is required as they are not 
            # authenticated/encrypted to a specific user.
            target_dest = RNS.Destination(
                None,
                RNS.Destination.OUT,
                RNS.Destination.PLAIN,
                "grand_atlas", "crdt"
            )
            
            # Max RNS packet size is typically ~500 bytes on LoRa.
            # Yjs deltas are tiny, but we should chunk if len(data) > 400.
            # For simplicity here, we assume small CoT placement deltas.
            packet = RNS.Packet(target_dest, data)
            packet.send()
            # logger.info(f"Broadcasted {len(data)} bytes to mesh.")
        except Exception as e:
            logger.error(f"Mesh Broadcast Error: {e}")

mesh_node = MeshNode()
