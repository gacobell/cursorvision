"""
FastAPI backend for Alfrd
- Vision heuristics (/parse)
- LLM broker (Gemini, GPT, Claude)
- Verification helpers (SSIM)
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, Any, Optional
import base64
import io
import time

import cv2
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity as ssim

from omniparser import detect
from llm_broker import LLMBroker

app = FastAPI(title="Alfrd Backend", version="1.0.0")

# CORS middleware for Electron renderer
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

llm_broker = LLMBroker()


class ParseReq(BaseModel):
    png_b64: str
    intent: str


class LLMRequest(BaseModel):
    prompt: Dict[str, Any]
    image_base64: Optional[str] = None
    mode: str = "NORMAL"
    provider: str = "gemini"  # gemini | gpt | claude
    model: Optional[str] = None
    temperature: float = 0.7


class LLMResponse(BaseModel):
    response: str
    latency_ms: float
    tokens_used: Optional[int] = None


class SsimReq(BaseModel):
    prev_png_b64: str
    next_png_b64: str
    roi: Optional[Dict[str, int]] = None  # {x,y,w,h}


@app.get("/")
def root():
    return {"status": "ok", "service": "Alfrd Backend"}


@app.post("/parse")
async def parse_screen(req: ParseReq):
    start_time = time.time()

    try:
        hits = detect(req.png_b64, req.intent)
        latency_ms = (time.time() - start_time) * 1000.0
        return {"latency_ms": latency_ms, "candidates": hits}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Parse failed: {str(e)}")


@app.post("/llm", response_model=LLMResponse)
async def call_llm(req: LLMRequest):
    """
    Call LLM (Gemini, GPT, or Claude) with prompt and optional image.
    """
    start_time = time.time()

    try:
        response_text = await llm_broker.call(
            provider=req.provider,
            model=req.model,
            prompt=req.prompt,
            image_base64=req.image_base64,
            mode=req.mode,
            temperature=req.temperature,
        )

        latency_ms = (time.time() - start_time) * 1000

        return LLMResponse(
            response=response_text,
            latency_ms=latency_ms,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM call failed: {str(e)}")


@app.post("/verify/ssim")
async def verify_ssim(req: SsimReq):
    try:
        a = _decode_gray(req.prev_png_b64)
        b = _decode_gray(req.next_png_b64)

        if req.roi:
            x = int(req.roi.get("x", 0))
            y = int(req.roi.get("y", 0))
            w = int(req.roi.get("w", a.shape[1]))
            h = int(req.roi.get("h", a.shape[0]))
            a = a[y : y + h, x : x + w]
            b = b[y : y + h, x : x + w]

        if a.shape != b.shape:
            raise ValueError("Images must have identical shapes for SSIM")

        score = float(ssim(a, b))
        return {"ssim": round(score, 4)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"SSIM failed: {str(e)}")


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "llm_broker": llm_broker.is_ready(),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8787, log_level="info")


def _decode_gray(b64_png: str) -> np.ndarray:
    data = base64.b64decode(b64_png)
    img = Image.open(io.BytesIO(data)).convert("RGB")
    arr = cv2.cvtColor(np.asarray(img), cv2.COLOR_RGB2GRAY)
    return arr

