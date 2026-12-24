import torch
from transformers import AutoProcessor, AutoModelForImageTextToText

model_id = "ibm-granite/granite-docling-v2-500m"

print("Loading processor...")
processor = AutoProcessor.from_pretrained(model_id)

print("Loading Granite model...")

model = AutoModelForImageTextToText.from_pretrained(
    model_id,
    dtype=torch.float16,
    device_map="auto",
    use_kernels=False
)

model.eval()

print("\nGranite loaded successfully!")
print("Device:", model.device)

print(
    "GPU memory:",
    round(torch.cuda.memory_allocated() / 1024**3, 2),
    "GB"
)