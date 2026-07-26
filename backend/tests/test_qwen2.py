import httpx, base64, json
from pathlib import Path

img = base64.b64encode(Path('../msaken.jpg').read_bytes()).decode()

# Test 1: Simple text prompt, no image
print("=== Test 1: Text only, no image ===")
r = httpx.post('http://localhost:11434/api/generate',
    json={'model': 'qwen3.5:latest', 'prompt': 'Say hello in JSON: {"message": "hello"}',
          'stream': False, 'options': {'num_predict': 50}}, timeout=30.0)
print(f"Status: {r.status_code}, Response: {repr(r.json().get('response','')[:200])}")

# Test 2: Image + prompt, no format
print("\n=== Test 2: Image + prompt, no format ===")
r2 = httpx.post('http://localhost:11434/api/generate',
    json={'model': 'qwen3.5:latest', 'prompt': 'Describe this image briefly.',
          'images': [img], 'stream': False, 'options': {'num_predict': 100}}, timeout=60.0)
print(f"Status: {r2.status_code}")
resp2 = r2.json()
print(f"Response: {repr(resp2.get('response','')[:300])}")
print(f"Done: {resp2.get('done')}, done_reason: {resp2.get('done_reason')}")
print(f"Thinking: {repr(resp2.get('thinking','')[:200])}")

# Test 3: Streaming to see intermediate tokens
print("\n=== Test 3: Streamed response ===")
r3 = httpx.post('http://localhost:11434/api/generate',
    json={'model': 'qwen3.5:latest', 'prompt': 'What text do you see in this image?',
          'images': [img], 'stream': True, 'options': {'num_predict': 200}}, timeout=120.0)
all_text = ""
for line in r3.iter_lines():
    if line:
        try:
            chunk = json.loads(line)
            token = chunk.get('response', '')
            all_text += token
            if chunk.get('done'):
                break
        except:
            pass
print(f"Streamed response: {repr(all_text[:500])}")
