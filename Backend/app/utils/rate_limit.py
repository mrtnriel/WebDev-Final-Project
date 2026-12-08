import math
import time
from collections import deque
from functools import wraps
from threading import Lock
from flask import request, current_app, make_response
from app.utils.responses import error_response

_lock = Lock()
_buckets = {}
_last_prune = 0.0
_PRUNE_INTERVAL_SECONDS = 300.0


def _get_client_ip():
    """Extract real client IP, honoring Vercel / reverse-proxy X-Forwarded-For."""
    forwarded = request.headers.get('X-Forwarded-For', '')
    if forwarded:
        first_ip = forwarded.split(',')[0].strip()
        if first_ip:
            return first_ip
    return request.remote_addr or 'unknown'


def _prune_stale_buckets(now):
    global _last_prune
    if now - _last_prune < _PRUNE_INTERVAL_SECONDS:
        return
    stale_keys = [k for k, (dq, win) in _buckets.items() if not dq or (now - dq[-1]) > win]
    for k in stale_keys:
        _buckets.pop(k, None)
    _last_prune = now


def clear_rate_limits():
    """Reset in-memory rate limit buckets (useful for tests)."""
    with _lock:
        _buckets.clear()


def rate_limit(max_requests, window_seconds, scope=None):
    """
    Sliding-window per-IP rate limiter decorator.

    Returns HTTP 429 with Retry-After and X-RateLimit-* headers when exceeded.
    Can be toggled via Config.RATE_LIMIT_ENABLED (defaults to True).
    """
    def decorator(f):
        bucket_scope = scope or f"{f.__module__}.{f.__name__}"

        @wraps(f)
        def wrapped(*args, **kwargs):
            if not current_app.config.get('RATE_LIMIT_ENABLED', True):
                return f(*args, **kwargs)

            client_ip = _get_client_ip()
            key = f"{bucket_scope}:{client_ip}"
            now = time.monotonic()

            with _lock:
                _prune_stale_buckets(now)
                entry = _buckets.get(key)
                if entry is None:
                    dq = deque()
                    _buckets[key] = (dq, window_seconds)
                else:
                    dq, _ = entry

                cutoff = now - window_seconds
                while dq and dq[0] <= cutoff:
                    dq.popleft()

                if len(dq) >= max_requests:
                    retry_after = max(1, math.ceil(window_seconds - (now - dq[0])))
                    resp = make_response(
                        error_response(
                            f"Too many requests. Please try again in {retry_after} seconds.",
                            429,
                        )
                    )
                    resp.headers['Retry-After'] = str(retry_after)
                    resp.headers['X-RateLimit-Limit'] = str(max_requests)
                    resp.headers['X-RateLimit-Remaining'] = '0'
                    resp.headers['X-RateLimit-Reset'] = str(retry_after)
                    return resp

                dq.append(now)
                remaining = max(0, max_requests - len(dq))

            resp = make_response(f(*args, **kwargs))
            resp.headers['X-RateLimit-Limit'] = str(max_requests)
            resp.headers['X-RateLimit-Remaining'] = str(remaining)
            return resp

        return wrapped

    return decorator
