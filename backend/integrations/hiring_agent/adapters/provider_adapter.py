"""
Provider adapter — connects existing LLM gateway to Hiring Agent's
OpenAICompatibleProvider protocol without duplicating provider configuration.
"""

from typing import Any, Dict, List, Optional
from integrations.hiring_agent.upstream.models import OpenAICompatibleProvider


class ProviderAdapter:
    """
    Adapts the existing application LLM infrastructure to Hiring Agent's
    LLMProvider protocol. Does not create a second provider configuration.
    """

    def __init__(self, base_url: str, api_key: Optional[str] = None,
                 structured_output: str = "json_schema",
                 extra_body: Optional[Dict[str, Any]] = None):
        self._provider = OpenAICompatibleProvider(
            base_url=base_url,
            api_key=api_key,
            structured_output=structured_output,
            extra_body=extra_body or {},
        )

    def chat(self, model: str, messages: List[Dict[str, str]],
             options: Optional[Dict[str, Any]] = None,
             **kwargs) -> Dict[str, Any]:
        return self._provider.chat(model=model, messages=messages,
                                   options=options, **kwargs)

    @property
    def provider(self) -> OpenAICompatibleProvider:
        return self._provider
