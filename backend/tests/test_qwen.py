import httpx, base64, json
from pathlib import Path

img = base64.b64encode(Path('../msaken.jpg').read_bytes()).decode()

# Test WITHOUT format:json — qwen3.5 returns empty with format:json due to thinking mode
prompt = "What written text do you see in this image? Reply with ONLY a JSON object: {\"text_found\": \"exact text you see or null\"}"
r = httpx.post(
    'http://localhost:11434/api/generate',
    json={
        'model': 'qwen3.5:latest',
        'prompt': prompt,
        'images': [img],
        'stream': False,
        # NO format:json - let the model respond freely
        'options': {'temperature': 0.05, 'num_predict': 500, 'num_ctx': 4096}
    },
    timeout=120.0
)
print('Status:', r.status_code)
resp = r.json()
raw = resp.get('response', '')
print('Raw response (first 1000):', repr(raw[:1000]))

# Try to extract JSON from the response
import re
json_match = re.search(r'\{[^{}]*\}', raw, re.DOTALL)
if json_match:
    try:
        parsed = json.loads(json_match.group())
        print('Extracted JSON:', parsed)
    except:
        print('Could not parse extracted JSON:', json_match.group())
