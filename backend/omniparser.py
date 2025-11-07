"""Minimal OCR-driven detector to unblock /parse until OmniParser v2 lands."""

from __future__ import annotations

from typing import List, Dict, Any
import base64
import io
import re

import cv2
import numpy as np
import pytesseract
from PIL import Image

Target = Dict[str, Any]


def _decode_image(b64_png: str) -> np.ndarray:
    data = base64.b64decode(b64_png)
    img = Image.open(io.BytesIO(data)).convert("RGB")
    return cv2.cvtColor(np.asarray(img), cv2.COLOR_RGB2BGR)


def _ocr_boxes(bgr: np.ndarray):
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    data = pytesseract.image_to_data(rgb, output_type=pytesseract.Output.DICT)
    boxes = []
    for i in range(len(data["text"])):
        txt = data["text"][i].strip()
        if not txt:
            continue
        conf = int(data["conf"][i])
        if conf < 55:
            continue
        x, y, w, h = (
            int(data["left"][i]),
            int(data["top"][i]),
            int(data["width"][i]),
            int(data["height"][i]),
        )
        boxes.append({"text": txt, "bbox": [x, y, w, h]})
    return boxes


def _button_candidates(bgr: np.ndarray):
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    gray = cv2.GaussianBlur(gray, (3, 3), 0)
    edges = cv2.Canny(gray, 50, 150)
    cnts, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    candidates = []
    for c in cnts:
        x, y, w, h = cv2.boundingRect(c)
        if w < 40 or h < 18:
            continue
        aspect = w / max(h, 1)
        if 1.2 <= aspect <= 8.0:
            candidates.append([x, y, w, h])
    return candidates


def _score_match(text: str, query: str) -> float:
    text_l = text.lower()
    query_l = query.lower()
    if text_l == query_l:
        return 1.0
    if query_l in text_l:
        return 0.85
    tset = set(re.findall(r"[a-z0-9]+", text_l))
    qset = set(re.findall(r"[a-z0-9]+", query_l))
    inter = len(tset & qset)
    return 0.6 if inter else 0.0


def detect(b64_png: str, intent_text: str) -> List[Target]:
    bgr = _decode_image(b64_png)
    height, width, _ = bgr.shape
    ocr = _ocr_boxes(bgr)
    buttons = _button_candidates(bgr)

    intents = [
        "ok",
        "cancel",
        "close",
        "submit",
        "search",
        "sign in",
        "log in",
        "continue",
        "next",
        "allow",
        "save",
        "open",
        "yes",
        "no",
    ]

    query = max(intents, key=lambda k: _score_match(intent_text, k))

    hits: List[Target] = []
    for box in ocr:
        score = _score_match(box["text"], query)
        if score < 0.6:
            continue
        x, y, w, h = box["bbox"]
        cx, cy = x + w // 2, y + h // 2

        boost = 0.0
        for bx, by, bw, bh in buttons:
            if bx <= x and by <= y and (bx + bw) >= x + w and (by + bh) >= y + h:
                boost = 0.15
                x, y, w, h = bx, by, bw, bh
                cx, cy = bx + bw // 2, by + bh // 2
                break

        total = min(1.0, score + boost)
        hits.append(
            {
                "target_id": f"ocr:{box['text']}:{x}:{y}:{w}:{h}",
                "bbox": {"x": int(x), "y": int(y), "w": int(w), "h": int(h)},
                "center": {"x": int(cx), "y": int(cy)},
                "score": round(total, 3),
                "label": box["text"],
            }
        )

    cx0, cy0 = width // 2, height // 2
    hits.sort(
        key=lambda t: (
            -t["score"],
            (t["center"]["x"] - cx0) ** 2 + (t["center"]["y"] - cy0) ** 2,
        )
    )
    return hits[:5]

