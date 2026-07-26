import os
import torch
from transformers import ViTModel, ViTConfig
import onnxruntime as ort
import numpy as np

MODEL_ID = "google/vit-base-patch16-224-in21k"
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "../models")
OUTPUT_PATH = os.path.join(OUTPUT_DIR, "tunisia_vit.onnx")

def export_vit():
    print(f"[*] Starting Vision Transformer (ViT) setup...")
    print(f"[*] Model ID: {MODEL_ID}")
    
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)
        print(f"[*] Created models directory: {OUTPUT_DIR}")

    # 1. Load Pretrained Weights
    print("[*] Downloading pretrained weights (this may take a few minutes)...")
    model = ViTModel.from_pretrained(MODEL_ID)
    model.eval()

    # 2. Define Dummy Input for Tracer
    # ViT expects (Batch, Channels, Height, Width) -> (1, 3, 224, 224)
    dummy_input = torch.randn(1, 3, 224, 224)

    # 3. Export to ONNX
    print(f"[*] Exporting to ONNX: {OUTPUT_PATH}...")
    torch.onnx.export(
        model,
        dummy_input,
        OUTPUT_PATH,
        export_params=True,
        opset_version=18,
        do_constant_folding=True,
        input_names=['pixel_values'],
        output_names=['last_hidden_state', 'pooler_output'],
        dynamic_axes={
            'pixel_values': {0: 'batch_size'},
            'last_hidden_state': {0: 'batch_size'},
            'pooler_output': {0: 'batch_size'}
        }
    )

    # 4. Verify Export
    print("[*] Verifying ONNX model...")
    session = ort.InferenceSession(OUTPUT_PATH)
    vec = np.random.randn(1, 3, 224, 224).astype(np.float32)
    outputs = session.run(None, {'pixel_values': vec})
    
    # Pooler output is (batch, 768)
    pooler_output = outputs[1]
    print(f"[OK] Export successful. Output Embedding Dimension: {pooler_output.shape}")
    print(f"[OK] Model ready at: {OUTPUT_PATH}")

if __name__ == "__main__":
    try:
        export_vit()
    except Exception as e:
        print(f"[ERR] Model setup failed: {e}")
        print("[!] Ensure you have transformers and torch installed:")
        print("    pip install transformers torch onnxruntime")
