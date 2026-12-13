import json
import os
import re
from typing import Type, TypeVar

from pydantic import BaseModel
from langchain_core.language_models.chat_models import BaseChatModel

T = TypeVar("T", bound=BaseModel)

# Providers with native tool-calling / structured-output support
_NATIVE_STRUCTURED_PROVIDERS = {"anthropic", "openai"}


def get_llm() -> BaseChatModel:
    provider = os.getenv("LLM_PROVIDER", "anthropic").lower()
    model = os.getenv("LLM_MODEL", "claude-sonnet-4-6")

    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(
            model=model,
            api_key=os.getenv("ANTHROPIC_API_KEY"),
            temperature=0,
        )
    elif provider == "openai":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=model,
            api_key=os.getenv("OPENAI_API_KEY"),
            temperature=0,
        )
    elif provider == "nvidia":
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=model,
            api_key=os.getenv("NVIDIA_API_KEY"),
            base_url="https://integrate.api.nvidia.com/v1",
            temperature=0,
        )
    raise ValueError(f"Unsupported LLM_PROVIDER: {provider!r}. Use 'anthropic', 'openai', or 'nvidia'.")


def _extract_json(text: str) -> str:
    """Pull JSON out of a response that may be wrapped in markdown code fences."""
    # ```json ... ```
    m = re.search(r"```(?:json)?\s*(\{.*?\}|\[.*?\])\s*```", text, re.DOTALL)
    if m:
        return m.group(1)
    # Bare { ... } spanning the whole response
    m = re.search(r"(\{.*\})", text, re.DOTALL)
    if m:
        return m.group(1)
    return text


async def invoke_structured(messages: list, schema: Type[T]) -> T:
    """
    Invoke the configured LLM and return a validated instance of `schema`.

    For Anthropic and OpenAI, uses native .with_structured_output().
    For all other providers (e.g. NVIDIA), injects the JSON schema into the
    prompt and parses the text response — no tool-calling required.
    """
    provider = os.getenv("LLM_PROVIDER", "anthropic").lower()
    llm = get_llm()

    if provider in _NATIVE_STRUCTURED_PROVIDERS:
        structured = llm.with_structured_output(schema)
        return await structured.ainvoke(messages)

    # ── Prompt-based JSON extraction for providers without tool calling ────────
    schema_json = json.dumps(schema.model_json_schema(), indent=2)
    instruction = (
        "\n\nYou MUST respond with ONLY a valid JSON object that strictly matches "
        "the following JSON Schema — no explanation, no markdown, no extra text:\n"
        f"{schema_json}"
    )

    # Append instruction to the last user message
    patched = list(messages)
    for i in range(len(patched) - 1, -1, -1):
        msg = patched[i]
        if isinstance(msg, dict) and msg.get("role") == "user":
            patched[i] = {"role": "user", "content": msg["content"] + instruction}
            break

    response = await llm.ainvoke(patched)
    raw = _extract_json(response.content)
    return schema.model_validate_json(raw)
