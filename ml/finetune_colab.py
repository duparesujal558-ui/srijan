"""Fine-tune the AI-image detector on Indian handicraft photos — run on free Google Colab (T4 GPU).

Dataset layout (zip it and upload to Colab):
    data/
      real/   <- real photos of handicrafts (your team's phone photos + artisan photos)
      ai/     <- AI-generated handicraft images (make them free with Bing Image Creator,
                 Gemini, Leonardo free tier, or Stable Diffusion on Colab)
Aim for 300+ images per class. Keep 20% for validation (done automatically).

In Colab:
    !pip install -q transformers datasets accelerate evaluate
    !python finetune_colab.py data
Then download the `srijan-detector` folder and set on your server:
    KP_MODEL=/path/to/srijan-detector
"""
import sys

import numpy as np
from datasets import load_dataset
from transformers import (AutoImageProcessor, AutoModelForImageClassification, Trainer,
                          TrainingArguments)

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
BASE = "Organika/sdxl-detector"
OUT = "srijan-detector"

ds = load_dataset("imagefolder", data_dir=DATA)["train"].train_test_split(test_size=0.2, seed=42)
labels = ds["train"].features["label"].names          # ['ai', 'real']
id2label = {i: ("artificial" if n == "ai" else "human") for i, n in enumerate(labels)}
label2id = {v: k for k, v in id2label.items()}

proc = AutoImageProcessor.from_pretrained(BASE)
model = AutoModelForImageClassification.from_pretrained(
    BASE, num_labels=2, id2label=id2label, label2id=label2id, ignore_mismatched_sizes=True)


def tf(batch):
    out = proc([im.convert("RGB") for im in batch["image"]], return_tensors="pt")
    out["labels"] = batch["label"]
    return out


ds = ds.with_transform(tf)


def metrics(p):
    preds = np.argmax(p.predictions, axis=1)
    return {"accuracy": float((preds == p.label_ids).mean())}


args = TrainingArguments(
    OUT, per_device_train_batch_size=16, per_device_eval_batch_size=16, num_train_epochs=4,
    learning_rate=2e-5, eval_strategy="epoch", save_strategy="epoch", load_best_model_at_end=True,
    metric_for_best_model="accuracy", remove_unused_columns=False, fp16=True, report_to="none")

trainer = Trainer(model=model, args=args, train_dataset=ds["train"], eval_dataset=ds["test"],
                  compute_metrics=metrics, data_collator=lambda b: {
                      "pixel_values": __import__("torch").stack([x["pixel_values"] for x in b]),
                      "labels": __import__("torch").tensor([x["labels"] for x in b])})
trainer.train()
print(trainer.evaluate())
trainer.save_model(OUT)
proc.save_pretrained(OUT)
print("Saved to", OUT)
