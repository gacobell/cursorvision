"""
LLM Broker - Unified interface for Gemini, GPT, Claude
Handles multimodal prompts (text + image)
"""

import os
import json
import base64
from typing import Dict, Any, Optional
import aiohttp


class LLMBroker:
    def __init__(self):
        self.gemini_key = os.getenv("GEMINI_API_KEY", "")
        self.openai_key = os.getenv("OPENAI_API_KEY", "")
        self.anthropic_key = os.getenv("ANTHROPIC_API_KEY", "")

    async def call(
        self,
        provider: str,
        model: Optional[str],
        prompt: Dict[str, Any],
        image_base64: Optional[str],
        mode: str,
        temperature: float = 0.7,
    ) -> str:
        """
        Unified LLM call interface.
        """
        if provider == "gemini":
            return await self._call_gemini(model, prompt, image_base64, mode, temperature)
        elif provider == "gpt":
            return await self._call_openai(model, prompt, image_base64, mode, temperature)
        elif provider == "claude":
            return await self._call_anthropic(model, prompt, image_base64, mode, temperature)
        else:
            raise ValueError(f"Unknown provider: {provider}")

    async def _call_gemini(
        self, model: Optional[str], prompt: Dict, image_base64: Optional[str], mode: str, temperature: float
    ) -> str:
        """
        Call Google Gemini API.
        """
        if not self.gemini_key:
            raise RuntimeError("GEMINI_API_KEY not set")

        model_name = model or "gemini-2.0-flash-exp"
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={self.gemini_key}"

        # Build contents
        contents = []
        
        # System instruction (if applicable)
        system_text = prompt.get("system", "")
        
        # User prompt
        user_parts = []
        if image_base64:
            user_parts.append({
                "inline_data": {
                    "mime_type": "image/png",
                    "data": image_base64
                }
            })
        
        user_parts.append({"text": json.dumps(prompt.get("user", prompt))})
        
        contents.append({
            "role": "user",
            "parts": user_parts
        })

        payload = {
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": 2048,
            }
        }

        if system_text:
            payload["systemInstruction"] = {"parts": [{"text": system_text}]}

        # For Passive/Armed modes, request JSON output
        if mode in ["PASSIVE", "ARMED"]:
            payload["generationConfig"]["responseMimeType"] = "application/json"

        async with aiohttp.ClientSession() as session:
            async with session.post(url, json=payload) as resp:
                if resp.status != 200:
                    error_text = await resp.text()
                    raise RuntimeError(f"Gemini API error: {error_text}")
                
                result = await resp.json()
                text = result["candidates"][0]["content"]["parts"][0]["text"]
                return text

    async def _call_openai(
        self, model: Optional[str], prompt: Dict, image_base64: Optional[str], mode: str, temperature: float
    ) -> str:
        """
        Call OpenAI GPT API.
        """
        if not self.openai_key:
            raise RuntimeError("OPENAI_API_KEY not set")

        model_name = model or "gpt-4o"
        url = "https://api.openai.com/v1/chat/completions"

        messages = []
        
        # System message
        if "system" in prompt:
            messages.append({"role": "system", "content": prompt["system"]})

        # User message with image
        user_content = []
        if image_base64:
            user_content.append({
                "type": "image_url",
                "image_url": {"url": f"data:image/png;base64,{image_base64}"}
            })
        
        user_content.append({
            "type": "text",
            "text": json.dumps(prompt.get("user", prompt))
        })
        
        messages.append({"role": "user", "content": user_content})

        payload = {
            "model": model_name,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": 2048,
        }

        # JSON mode for Passive/Armed
        if mode in ["PASSIVE", "ARMED"]:
            payload["response_format"] = {"type": "json_object"}

        headers = {
            "Authorization": f"Bearer {self.openai_key}",
            "Content-Type": "application/json",
        }

        async with aiohttp.ClientSession() as session:
            async with session.post(url, json=payload, headers=headers) as resp:
                if resp.status != 200:
                    error_text = await resp.text()
                    raise RuntimeError(f"OpenAI API error: {error_text}")
                
                result = await resp.json()
                text = result["choices"][0]["message"]["content"]
                return text

    async def _call_anthropic(
        self, model: Optional[str], prompt: Dict, image_base64: Optional[str], mode: str, temperature: float
    ) -> str:
        """
        Call Anthropic Claude API.
        """
        if not self.anthropic_key:
            raise RuntimeError("ANTHROPIC_API_KEY not set")

        model_name = model or "claude-3-5-sonnet-20241022"
        url = "https://api.anthropic.com/v1/messages"

        # Build content blocks
        content_blocks = []
        if image_base64:
            content_blocks.append({
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": "image/png",
                    "data": image_base64,
                }
            })
        
        content_blocks.append({
            "type": "text",
            "text": json.dumps(prompt.get("user", prompt))
        })

        payload = {
            "model": model_name,
            "max_tokens": 2048,
            "temperature": temperature,
            "messages": [
                {"role": "user", "content": content_blocks}
            ]
        }

        # System prompt
        if "system" in prompt:
            payload["system"] = prompt["system"]

        headers = {
            "x-api-key": self.anthropic_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }

        async with aiohttp.ClientSession() as session:
            async with session.post(url, json=payload, headers=headers) as resp:
                if resp.status != 200:
                    error_text = await resp.text()
                    raise RuntimeError(f"Anthropic API error: {error_text}")
                
                result = await resp.json()
                text = result["content"][0]["text"]
                return text

    def is_ready(self) -> bool:
        return bool(self.gemini_key or self.openai_key or self.anthropic_key)

