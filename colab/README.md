# Free Cloud GPU Option (Google Colab — Works from Android Browser)

If you want **real prompt-driven AI videos at ₹0 cost** without paying for Hugging Face credits or API keys, you can run an open-source video model temporarily on **Google Colab's free T4 GPU**:

1. Open [colab.research.google.com](https://colab.research.google.com) in Chrome on your Android phone.
2. Create a new notebook → **Runtime → Change runtime type → T4 GPU**.
3. Run an open-source Diffusers FastAPI server (`Lightricks/LTX-Video` or `CogVideoX`) implementing:
   - `GET  /health` → `{ "ok": true, "model": "LTX-Video" }`
   - `POST /generate/text` → accepts `{ prompt, negative_prompt, aspect_ratio, duration_seconds }`
   - `POST /generate/image` → accepts `{ prompt, image_url, ... }`
   - `GET  /jobs/<id>` → returns `{ status, progress, video_url }`
4. Expose the notebook port using a free HTTPS tunnel (e.g. Cloudflare Tunnel or ngrok).
5. In **Vercel → Settings → Environment Variables**, add:
   ```env
   VIDEO_PROVIDER=local
   LOCAL_AI_ENDPOINT=https://your-colab-tunnel-url.example.com
   ```
6. Redeploy your Vercel app — FrameForge automatically switches to your live open-source GPU server.

> **Note:** Free Colab GPUs have session limits, idle timeouts, and wait queues. For always-on production generation, add `HF_TOKEN` in Vercel instead to use Hugging Face Inference Providers.
