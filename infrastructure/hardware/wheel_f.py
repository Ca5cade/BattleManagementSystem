import pygame
import socke
import time

# ---------------- SETTINGS ----------------
VPS_IP = "129.151.233.254"
PORT = 5005
REG_INTERVAL = 5.0

# ---------------- INPUT PROFILES ----------------
PROFILES = {
    "Thrustmaster": {
        "AXIS_STEER": 0,
        "AXIS_ACCEL": 1,
        "BTN_BRAKE": 1,
        "BTN_CONTACT": 2,
        "BTN_STARTER": 3
    },
    "Generic": {
        "AXIS_STEER": 0,
        "AXIS_ACCEL": 1,
        "BTN_BRAKE": 0,
        "BTN_CONTACT": 2,
        "BTN_STARTER": 3
    }
}

# ---------------- INIT ----------------
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.setblocking(False)

pygame.init()
pygame.joystick.init()

if pygame.joystick.get_count() == 0:
    print("No wheel detected!")
    exit()

joy = pygame.joystick.Joystick(0)
joy.init()

name = joy.get_name()
profile = PROFILES["Thrustmaster"] if "Thrustmaster" in name else PROFILES["Generic"]

print("Using:", name)
print("Sending to:", VPS_IP, PORT)

# ---------------- STATE ----------------
SMOOTH = 0.2
filtered_steer = 0

contact_state = 0
last_btn_contact = 0

last_reg_time = 0
vps_connected = False
last_vps_msg_time = 0

current_gas = 0

BRAKE_DECEL_STEP = 120
ACCEL_STEP = 35

# DEADZONE so pedal at rest = zero throttle
PEDAL_DEADZONE = 0.15

# ---------------- LOOP ----------------
try:
    while True:
        pygame.event.pump()

        # ---------- STEERING ----------
        x = joy.get_axis(profile["AXIS_STEER"])
        target_steer = int(x * 1000)
        filtered_steer = filtered_steer * (1 - SMOOTH) + target_steer * SMOOTH

        # ---------- ACCEL PEDAL ----------
        accel_axis = joy.get_axis(profile["AXIS_ACCEL"])

        # Convert pedal:
        # rest usually = +1
        # pressed fully = -1
        raw_gas = (1 - accel_axis) / 2   # 0 to 1

        # If pedal nearly untouched -> ZERO throttle
        if raw_gas < PEDAL_DEADZONE:
            target_gas = 0
        else:
            # rescale after deadzone
            raw_gas = (raw_gas - PEDAL_DEADZONE) / (1 - PEDAL_DEADZONE)
            target_gas = int(raw_gas * 1000)

        target_gas = max(0, min(1000, target_gas))

        # ---------- BRAKE ----------
        brake_pressed = joy.get_button(profile["BTN_BRAKE"])

        if brake_pressed:
            brake_val = 1000

            # Brake only while pressed
            current_gas -= BRAKE_DECEL_STEP
            if current_gas < 0:
                current_gas = 0
        else:
            brake_val = 0

            # Progressive acceleration
            if current_gas < target_gas:
                current_gas += ACCEL_STEP
                if current_gas > target_gas:
                    current_gas = target_gas

            elif current_gas > target_gas:
                current_gas -= ACCEL_STEP
                if current_gas < target_gas:
                    current_gas = target_gas

        gas_val = int(current_gas)

        # ---------- CONTACT ----------
        btn_contact = joy.get_button(profile["BTN_CONTACT"])
        if btn_contact and not last_btn_contact:
            contact_state = 1 - contact_state
        last_btn_contact = btn_contact

        # ---------- STARTER ----------
        starter_state = joy.get_button(profile["BTN_STARTER"])

        # ---------- HEARTBEAT ----------
        now = time.time()
        if now - last_reg_time > REG_INTERVAL:
            sock.sendto(b"WHEEL_REG", (VPS_IP, PORT))
            last_reg_time = now

        # ---------- SEND ----------
        packet = f"{int(filtered_steer)},{contact_state},{starter_state},{brake_val},{gas_val}"
        sock.sendto(packet.encode(), (VPS_IP, PORT))

        # ---------- RECEIVE ----------
        try:
            data, addr = sock.recvfrom(1024)
            msg = data.decode().strip()

            if msg == "WHEEL_OK":
                if not vps_connected:
                    print("\nConnected to VPS Relay")
                vps_connected = True
                last_vps_msg_time = time.time()
                continue

            if msg.startswith("C:"):
                last_vps_msg_time = time.time()
                print(
                    f"\r[ESP32] {msg[2:]:<28} | STEER:{int(filtered_steer):>5} | BRAKE:{brake_val:>4} | GAS:{gas_val:>4}",
                    end="",
                    flush=True
                )

        except:
            pass

        # ---------- TIMEOUT ----------
        if vps_connected and (time.time() - last_vps_msg_time > 8):
            print("\nLost connection.")
            vps_connected = False

        time.sleep(0.02)

except KeyboardInterrupt:
    print("\nStopping...")

finally:
    pygame.quit()