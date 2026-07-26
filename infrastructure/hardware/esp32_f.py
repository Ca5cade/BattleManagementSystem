from machine import Pin, PWM
import network
import usocket as socket
import time

# ==========================================================
# HARDENED BTS7960 + RELAYS + SERVOS (VPS RELAY CONTROL)
# ==========================================================

# 1. WIFI SETTINGS
SSID = "RM1-2-5G"      
PASS = "98252023"  

# 2. PIN CONFIGURATION
RPWM_PIN = 25
LPWM_PIN = 26
REN_PIN  = 32
LEN_PIN  = 33

RELAY1_PIN = 19  # Contact (Toggle)
RELAY2_PIN = 21  # Starter (Momentary)

SERVO_BRAKE_PIN = 22
SERVO_ACCEL_PIN = 23

# 3. SETTINGS
PWM_FREQ = 20000 # 20kHz for EPS
MAX_DUTY = 1023  
VPS_IP = "129.151.233.254"
PORT = 5005
SAFETY_TIMEOUT_MS = 500
REG_INTERVAL_MS = 5000

# Servo Settings
SERVO_FREQ = 50
DUTY_0_DEG = 40      
DUTY_180_DEG = 115   
ACCEL_MAX_DEG = 45   
BRAKE_MAX_DEG = 144  # 80% of 180 (Limit to 800/1000)

# ---------------- INITIALIZATION ----------------
rpwm = PWM(Pin(RPWM_PIN), freq=PWM_FREQ, duty=0)
lpwm = PWM(Pin(LPWM_PIN), freq=PWM_FREQ, duty=0)
ren = Pin(REN_PIN, Pin.OUT)
len_pin = Pin(LEN_PIN, Pin.OUT)

# Initialize Relays
relay1 = Pin(RELAY1_PIN, Pin.OUT)
relay2 = Pin(RELAY2_PIN, Pin.OUT)
relay1.value(1) # OFF (Active Low)
relay2.value(1) # OFF

# Initialize Servos
servo_brake = PWM(Pin(SERVO_BRAKE_PIN), freq=SERVO_FREQ)
servo_accel = PWM(Pin(SERVO_ACCEL_PIN), freq=SERVO_FREQ)

def set_servo(pwm_obj, angle):
    """Maps 0-180 angle to duty cycle"""
    duty = int(DUTY_0_DEG + (angle / 180) * (DUTY_180_DEG - DUTY_0_DEG))
    pwm_obj.duty(duty)

# ---------------- NETWORKING ----------------
def connect_wifi():
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        print(f"Connecting to {SSID}...")
        wlan.connect(SSID, PASS)
        while not wlan.isconnected():
            time.sleep(1)
    print('WiFi Status: Connected')
    print('ESP32 IP Address:', wlan.ifconfig()[0])

connect_wifi()

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.bind(('0.0.0.0', PORT))
sock.setblocking(False)

# ---------------- MAIN LOOP ----------------
print(f"READY: Connecting to VPS Relay at {VPS_IP}:{PORT}")
ren.value(1) 
len_pin.value(1)

# Motor State Variables
current_duty = 0
current_dir = 0 # 1=Right, -1=Left, 0=Stop
last_dir_change = time.ticks_ms()
SLEW_RATE = 50 # Max change per 10ms (adjust if needed)
DEAD_TIME_MS = 50

last_packet = time.ticks_ms()
last_reg = time.ticks_ms() - REG_INTERVAL_MS # Force immediate first registration
last_telem = time.ticks_ms()
TELEM_INTERVAL_MS = 250 # Send telemetry back to wheel every 250ms

print("Waiting for VPS OK...")

try:
    while True:
        current_time = time.ticks_ms()
        
        # 1. Registration Heartbeat
        if time.ticks_diff(current_time, last_reg) > REG_INTERVAL_MS:
            sock.sendto(b"ESP32_REG", (VPS_IP, PORT))
            last_reg = current_time
            
        # 2. Telemetry Heartbeat to Wheel
        if time.ticks_diff(current_time, last_telem) > TELEM_INTERVAL_MS:
            if time.ticks_diff(current_time, last_packet) > SAFETY_TIMEOUT_MS:
                state_msg = "ERR: NO_WHEEL_DATA"
            else:
                d_str = "RIGHT" if current_dir == 1 else ("LEFT" if current_dir == -1 else "STOP ")
                state_msg = f"OK | {d_str} | PWM:{current_duty}"
            try:
                sock.sendto(f"C:{state_msg}".encode(), (VPS_IP, PORT))
            except OSError:
                pass
            last_telem = current_time
        
        try:
            data, addr = sock.recvfrom(1024)
            last_packet = current_time 
            
            line = data.decode().strip()
            
            if line == "ESP32_OK":
                print("--> Successfully Registered with VPS Server!")
                continue

            parts = line.split(',')
            
            if len(parts) >= 5:
                try:
                    # 1. Steering
                    steer_val = int(parts[0])
                    target_duty = int((abs(steer_val) / 1000) * MAX_DUTY)
                    target_duty = max(0, min(MAX_DUTY, target_duty))
                    
                    target_dir = 0
                    if steer_val > 50:
                        target_dir = 1
                    elif steer_val < -50:
                        target_dir = -1
                        
                    # Soft Stop if direction changes
                    if target_dir != current_dir and current_duty > 0:
                        target_duty = 0 # Force duty to 0 before changing direction

                    # Slew rate limiter
                    if target_duty > current_duty:
                        current_duty = min(current_duty + SLEW_RATE, target_duty)
                    elif target_duty < current_duty:
                        current_duty = max(current_duty - SLEW_RATE, target_duty)

                    # Direction control with dead-time
                    if current_duty == 0:
                        if target_dir != current_dir:
                            if time.ticks_diff(current_time, last_dir_change) > DEAD_TIME_MS:
                                current_dir = target_dir
                                last_dir_change = current_time
                            else:
                                current_dir = 0 # Enforce stop during dead time
                    
                    if current_dir == 1:
                        lpwm.duty(0)
                        rpwm.duty(current_duty)
                    elif current_dir == -1:
                        rpwm.duty(0)
                        lpwm.duty(current_duty)
                    else:
                        rpwm.duty(0)
                        lpwm.duty(0)
                    
                    # 2. Relays (Active Low: 0 is ON, 1 is OFF)
                    r1_state = int(parts[1])
                    r2_state = int(parts[2])
                    relay1.value(1 - r1_state)
                    relay2.value(1 - r2_state)

                    # 3. Servos (brake/accel 0-1000)
                    raw_brake = int(parts[3])
                    raw_accel = int(parts[4])
                    
                    brake_angle = (raw_brake / 1000) * BRAKE_MAX_DEG
                    set_servo(servo_brake, brake_angle)

                    accel_angle = (1 - raw_accel / 1000) * ACCEL_MAX_DEG
                    set_servo(servo_accel, accel_angle)
                        
                except ValueError:
                    pass
                    
        except OSError:
            pass
            
        # Safety Timeout
        if time.ticks_diff(current_time, last_packet) > SAFETY_TIMEOUT_MS:
            current_duty = 0
            current_dir = 0
            rpwm.duty(0)
            lpwm.duty(0)
            relay2.value(1) # Turn off starter relay if connection lost
            
        time.sleep_ms(10)

except KeyboardInterrupt:
    rpwm.duty(0)
    lpwm.duty(0)
    ren.value(0)
    len_pin.value(0)
    relay1.value(1)
    relay2.value(1)
    print("Shutdown.")
