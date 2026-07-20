# doctools-auth (Python)

```sh
pip install doctools-auth
```

```python
from doctools_auth import verify_access_token

# FastAPI dependency
from fastapi import Depends, HTTPException, Request

def user_claims(request: Request):
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        raise HTTPException(401)
    try:
        return verify_access_token(auth.split(" ", 1)[1], required_scope="openid")
    except Exception as e:
        raise HTTPException(401, str(e))
```

- Local JWT verify against `/oauth-jwks` (ES256/RS256), 5-minute JWKS cache.
- RFC 7662 fallback for opaque tokens.
