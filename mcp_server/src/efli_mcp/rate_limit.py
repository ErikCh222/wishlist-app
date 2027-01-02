"""Bounded in-memory sliding-window rate limiter for PATs and client IPs."""

from __future__ import annotations

import math
import time
from collections import OrderedDict, deque
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    retry_after: int = 0
    limit_scope: str = ""


class _SlidingWindowStore:
    """Bounded LRU store of per-key timestamp deques."""

    def __init__(self, *, max_keys: int, clock: Callable[[], float]) -> None:
        self._max_keys = max(1, max_keys)
        self._clock = clock
        self._entries: OrderedDict[str, deque[float]] = OrderedDict()

    def _evaluate(
        self,
        timestamps: deque[float],
        now: float,
        windows: tuple[tuple[int, float, str], ...],
    ) -> RateLimitResult:
        max_window = max(w for _, w, _ in windows)
        oldest_allowed = now - max_window
        while timestamps and timestamps[0] <= oldest_allowed:
            timestamps.popleft()

        for limit, window_seconds, scope in windows:
            cutoff = now - window_seconds
            count = 0
            earliest_in_window: float | None = None
            for ts in timestamps:
                if ts > cutoff:
                    if earliest_in_window is None:
                        earliest_in_window = ts
                    count += 1
            if count >= limit and earliest_in_window is not None:
                wait = max(1, math.ceil((earliest_in_window + window_seconds) - now))
                return RateLimitResult(allowed=False, retry_after=wait, limit_scope=scope)

        return RateLimitResult(allowed=True)

    def is_blocked(
        self,
        key: str,
        windows: tuple[tuple[int, float, str], ...],
    ) -> RateLimitResult:
        """Check whether ``key`` is currently over any window without recording a new event."""
        timestamps = self._entries.get(key)
        if not timestamps:
            return RateLimitResult(allowed=True)
        return self._evaluate(timestamps, self._clock(), windows)

    def check_and_record(
        self,
        key: str,
        windows: tuple[tuple[int, float, str], ...],
    ) -> RateLimitResult:
        """
        Check all (limit, window_seconds, scope_name) constraints for ``key``.
        Records the request timestamp only if every window allows it.
        """
        now = self._clock()
        timestamps = self._entries.get(key)
        if timestamps is None:
            timestamps = deque()
            self._entries[key] = timestamps
            if len(self._entries) > self._max_keys:
                self._entries.popitem(last=False)
        else:
            self._entries.move_to_end(key)

        result = self._evaluate(timestamps, now, windows)
        if result.allowed:
            timestamps.append(now)
        return result

    def clear(self) -> None:
        self._entries.clear()


class RateLimiter:
    """Enforces per-PAT (minute + hour) and per-IP (invalid/unauth minute) limits."""

    def __init__(
        self,
        *,
        pat_per_min: int = 30,
        pat_per_hour: int = 300,
        invalid_ip_per_min: int = 15,
        max_keys: int = 10000,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._pat_windows = (
            (pat_per_min, 60.0, "pat_minute"),
            (pat_per_hour, 3600.0, "pat_hour"),
        )
        self._ip_windows = (
            (invalid_ip_per_min, 60.0, "invalid_ip_minute"),
        )
        self._pat_store = _SlidingWindowStore(max_keys=max_keys, clock=clock)
        self._ip_store = _SlidingWindowStore(max_keys=max_keys, clock=clock)

    def check_pat(self, pat_key: str) -> RateLimitResult:
        return self._pat_store.check_and_record(pat_key, self._pat_windows)

    def is_invalid_ip_blocked(self, client_ip: str) -> RateLimitResult:
        """Non-recording check whether an IP has exhausted its invalid-token allowance."""
        return self._ip_store.is_blocked(client_ip, self._ip_windows)

    def check_invalid_ip(self, client_ip: str) -> RateLimitResult:
        return self._ip_store.check_and_record(client_ip, self._ip_windows)

    def clear(self) -> None:
        self._pat_store.clear()
        self._ip_store.clear()


def extract_client_ip(headers: dict[str, str], client_host: str | None) -> str:
    """
    Extract client IP from X-Forwarded-For (rightmost entry appended by Caddy)
    or fall back to the direct peer host.
    """
    xff = headers.get("x-forwarded-for", "")
    if xff:
        parts = [part.strip() for part in xff.split(",") if part.strip()]
        if parts:
            return parts[-1]
    return client_host or "unknown"
