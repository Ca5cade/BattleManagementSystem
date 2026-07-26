import pocket_tts
from inspect import signature

try:
    print(signature(pocket_tts.TTSModel))
except Exception as e:
    print("Error:", e)
