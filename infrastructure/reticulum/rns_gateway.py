import RNS
import sys
import time

def setup_rns():
    # Initialize Reticulum
    # In production, config would point to the hardware SerialInterface
    reticulum = RNS.Reticulum()
    print("Reticulum Mesh Gateway Initialized.")
    
    # Setup a destination for CoT messages
    # This is a hypothetical setup for listening to UI messages
    # and broadcasting them to other mesh nodes.
    
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("Shutting down.")

if __name__ == "__main__":
    setup_rns()
