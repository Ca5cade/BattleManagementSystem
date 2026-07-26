import socket
import time

# Configuration
LISTEN_PORT = 5005
TIMEOUT = 60  # Seconds to keep a registration active without heartbeats

# Registration messages
REG_WHEEL = b"WHEEL_REG"
REG_ESP32 = b"ESP32_REG"

def relay():
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.bind(("0.0.0.0", LISTEN_PORT))
    sock.settimeout(1.0)
    
    wheel_addr = None
    esp32_addr = None
    last_wheel_time = 0
    last_esp32_time = 0
    
    print(f"UDP Relay started on port {LISTEN_PORT}...")
    
    while True:
        try:
            data, addr = sock.recvfrom(2048)
            now = time.time()
            
            # Use data.strip() to handle potential newlines or extra chars
            message = data.strip()
            
            if message == REG_WHEEL:
                if wheel_addr != addr:
                    print(f"New Wheel registered: {addr}")
                wheel_addr = addr
                last_wheel_time = now
                sock.sendto(b"WHEEL_OK", addr)
                continue
                
            if message == REG_ESP32:
                if esp32_addr != addr:
                    print(f"New ESP32 registered: {addr}")
                esp32_addr = addr
                last_esp32_time = now
                sock.sendto(b"ESP32_OK", addr)
                continue
            
            # Relay logic
            if addr == wheel_addr:
                if esp32_addr:
                    sock.sendto(data, esp32_addr)
                    # print(f"Relayed Wheel -> ESP32: {len(data)} bytes")
                last_wheel_time = now
            elif addr == esp32_addr:
                if wheel_addr:
                    sock.sendto(data, wheel_addr)
                    # print(f"Relayed ESP32 -> Wheel: {len(data)} bytes")
                last_esp32_time = now
            else:
                # Unknown sender
                # print(f"Unknown data from {addr}: {message}")
                pass
                
        except socket.timeout:
            pass
        except Exception as e:
            print(f"Error: {e}")
            
        # Check for timeouts
        now = time.time()
        if wheel_addr and (now - last_wheel_time > TIMEOUT):
            print(f"Wheel timeout: {wheel_addr}")
            wheel_addr = None
        if esp32_addr and (now - last_esp32_time > TIMEOUT):
            print(f"ESP32 timeout: {esp32_addr}")
            esp32_addr = None

if __name__ == "__main__":
    relay()
