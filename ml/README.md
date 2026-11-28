# Model

**Base model:** [Organika/sdxl-detector](https://huggingface.co/Organika/sdxl-detector), a Swin Transformer AI-image detector.
The web app runs [amrita-detectly/detect-ai-image-v1](https://huggingface.co/amrita-detectly/detect-ai-image-v1), a quantized ONNX version of
[Smogy/SMOGY-Ai-images-detector](https://huggingface.co/Smogy/SMOGY-Ai-images-detector) (fine-tuned from sdxl-detector on 50,000+ real and AI images;
the model card reports 98% accuracy on its test split), in the browser with Transformers.js.

**Our fine-tuning (`finetune_colab.py`):** real phone photos of Maharashtra crafts + AI-generated craft images, 300+ per class,
trained on a free Google Colab T4 GPU.

```
data/real/   data/ai/
!pip install -q transformers datasets accelerate evaluate
!python finetune_colab.py data
```

`Srijan_Colab.ipynb` runs the full backend on Colab with a temporary public link (Cloudflare quick tunnel).
