"""DocTools REST v1 sync client. Mirrors the TS SDK surface."""
from __future__ import annotations

import os
import random
import secrets
import time
from dataclasses import dataclass
from typing import Any, Callable, Dict, Generator, Iterable, Mapping, Optional, Union

import httpx

Problem = Dict[str, Any]
Envelope = Dict[str, Any]

RETRY_STATUS = {408, 425, 429, 500, 502, 503, 504}


class ApiError(Exception):
    """Raised for non-2xx responses. Wraps an RFC 7807 problem+json body."""

    def __init__(self, problem: Problem, correlation_id: Optional[str] = None):
        self.status: int = int(problem.get("status") or 0)
        self.problem: Problem = problem
        self.correlation_id: Optional[str] = correlation_id or problem.get("correlation_id")
        super().__init__(problem.get("detail") or problem.get("title") or f"HTTP {self.status}")


@dataclass
class _Options:
    base_url: str
    api_key: Optional[str] = None
    bearer_token: Union[str, Callable[[], Optional[str]], None] = None
    timeout: float = 30.0
    max_retries: int = 3
    retry_base_ms: int = 250
    user_agent: str = "doctools-sdk-python/0.1.0"
    correlation_id: Optional[str] = None


def _hex_id(nbytes: int = 16) -> str:
    return secrets.token_hex(nbytes)


def _clean_query(q: Optional[Mapping[str, Any]]) -> Optional[Dict[str, Any]]:
    if not q:
        return None
    return {k: (str(v).lower() if isinstance(v, bool) else v) for k, v in q.items() if v is not None}


class DocToolsClient:
    def __init__(
        self,
        base_url: str,
        *,
        api_key: Optional[str] = None,
        bearer_token: Union[str, Callable[[], Optional[str]], None] = None,
        timeout: float = 30.0,
        max_retries: int = 3,
        retry_base_ms: int = 250,
        user_agent: Optional[str] = None,
        correlation_id: Optional[str] = None,
        transport: Optional[httpx.BaseTransport] = None,
    ) -> None:
        if not base_url:
            raise ValueError("base_url is required")
        self._opts = _Options(
            base_url=base_url.rstrip("/"),
            api_key=api_key or os.environ.get("DOCTOOLS_API_KEY"),
            bearer_token=bearer_token,
            timeout=timeout,
            max_retries=max_retries,
            retry_base_ms=retry_base_ms,
            user_agent=user_agent or "doctools-sdk-python/0.1.0",
            correlation_id=correlation_id or _hex_id(),
        )
        self._http = httpx.Client(timeout=timeout, transport=transport)

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> "DocToolsClient":
        return self

    def __exit__(self, *exc: Any) -> None:
        self.close()

    # ---------------------------------------------------------------- #
    # Low-level request
    # ---------------------------------------------------------------- #

    def _resolve_token(self) -> Optional[str]:
        t = self._opts.bearer_token
        if callable(t):
            return t()
        return t

    def request(
        self,
        path: str,
        *,
        method: str = "GET",
        query: Optional[Mapping[str, Any]] = None,
        body: Any = None,
        idempotency_key: Optional[str] = None,
    ) -> Envelope:
        url = f"{self._opts.base_url}{path}"
        headers: Dict[str, str] = {
            "Accept": "application/json",
            "X-Correlation-Id": self._opts.correlation_id or _hex_id(),
            "User-Agent": self._opts.user_agent,
        }
        if body is not None:
            headers["Content-Type"] = "application/json"
        if idempotency_key:
            headers["X-Idempotency-Key"] = idempotency_key
        if self._opts.api_key:
            headers["X-Api-Key"] = self._opts.api_key
        token = self._resolve_token()
        if token:
            headers["Authorization"] = f"Bearer {token}"

        attempt = 0
        while True:
            res = self._http.request(
                method,
                url,
                params=_clean_query(query),
                json=body,
                headers=headers,
            )
            try:
                parsed = res.json() if "json" in res.headers.get("content-type", "") else None
            except ValueError:
                parsed = None
            corr = res.headers.get("X-Correlation-Id") or headers["X-Correlation-Id"]

            if res.is_success:
                return parsed if isinstance(parsed, dict) else {"data": None}

            if res.status_code in RETRY_STATUS and attempt < self._opts.max_retries:
                retry_after = res.headers.get("Retry-After")
                delay = (
                    float(retry_after)
                    if retry_after and retry_after.replace(".", "", 1).isdigit()
                    else min(8.0, (self._opts.retry_base_ms / 1000.0) * (2 ** attempt))
                    + random.uniform(0, 0.1)
                )
                time.sleep(delay)
                attempt += 1
                continue

            problem = parsed if isinstance(parsed, dict) else {
                "type": "about:blank",
                "title": res.reason_phrase or "Error",
                "status": res.status_code,
            }
            raise ApiError(problem, corr)

    # ---------------------------------------------------------------- #
    # Endpoint helpers
    # ---------------------------------------------------------------- #

    def health(self) -> Envelope:
        return self.request("/v1/health")

    def openapi(self) -> Envelope:
        return self.request("/v1/openapi.json")

    def me(self) -> Envelope:
        return self.request("/v1/me")

    def list_tools(self, **query: Any) -> Envelope:
        return self.request("/v1/tools", query=query)

    def get_tool(self, slug: str, *, fields: Optional[str] = None) -> Envelope:
        return self.request(f"/v1/tools/{slug}", query={"fields": fields})

    def list_orgs(self, **query: Any) -> Envelope:
        return self.request("/v1/orgs", query=query)

    def get_org(self, org_id: str) -> Envelope:
        return self.request(f"/v1/orgs/{org_id}")

    def list_workspaces(self, **query: Any) -> Envelope:
        return self.request("/v1/workspaces", query=query)

    def get_workspace(self, workspace_id: str) -> Envelope:
        return self.request(f"/v1/workspaces/{workspace_id}")

    def list_collections(self, **query: Any) -> Envelope:
        return self.request("/v1/collections", query=query)

    def get_collection(self, slug: str) -> Envelope:
        return self.request(f"/v1/collections/{slug}")

    def list_ai_runs(self, **query: Any) -> Envelope:
        return self.request("/v1/ai/runs", query=query)

    def get_ai_run(self, run_id: str, *, fields: Optional[str] = None) -> Envelope:
        return self.request(f"/v1/ai/runs/{run_id}", query={"fields": fields})

    def list_webhooks(self, workspace_id: str, **query: Any) -> Envelope:
        return self.request("/v1/webhooks", query={"workspace_id": workspace_id, **query})

    def create_webhook(
        self,
        *,
        workspace_id: str,
        url: str,
        events: Iterable[str],
        secret: str,
        description: Optional[str] = None,
        is_active: bool = True,
        idempotency_key: Optional[str] = None,
    ) -> Envelope:
        body = {
            "workspace_id": workspace_id,
            "url": url,
            "events": list(events),
            "secret": secret,
            "description": description,
            "is_active": is_active,
        }
        return self.request("/v1/webhooks", method="POST", body=body, idempotency_key=idempotency_key)

    def delete_webhook(self, webhook_id: str) -> Envelope:
        return self.request(f"/v1/webhooks/{webhook_id}", method="DELETE")

    def emit_event(
        self,
        *,
        event_name: str,
        aggregate_type: Optional[str] = None,
        aggregate_id: Optional[str] = None,
        payload: Optional[Mapping[str, Any]] = None,
        idempotency_key: Optional[str] = None,
    ) -> Envelope:
        body = {
            "event_name": event_name,
            "aggregate_type": aggregate_type,
            "aggregate_id": aggregate_id,
            "payload": dict(payload or {}),
        }
        return self.request("/v1/events", method="POST", body=body, idempotency_key=idempotency_key)

    def paginate(
        self,
        path: str,
        **query: Any,
    ) -> Generator[Dict[str, Any], None, None]:
        """Yield every item from a cursor-paginated endpoint."""
        cursor = query.pop("cursor", None)
        while True:
            page = self.request(path, query={**query, "cursor": cursor})
            for item in page.get("data") or []:
                yield item
            meta = page.get("meta") or {}
            if not meta.get("has_more") or not meta.get("next_cursor"):
                return
            cursor = meta["next_cursor"]
