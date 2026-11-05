"""
Rate Limiting Configuration using SlowAPI.
Protects backend endpoints against Denial of Service (DoS) and abuse.
"""
from slowapi import Limiter
from slowapi.util import get_remote_address

# Tracks requests per client IP address
limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])