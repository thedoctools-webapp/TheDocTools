# doctools-go

```go
import doctools "github.com/your-org/doctools-go/doctools"

v := doctools.New("")   // default issuer
claims, err := v.Verify(ctx, bearerToken, "openid")
```

- ES256 / RS256 local verify against `/oauth-jwks` with 5-minute cache.
- RFC 7662 fallback for opaque tokens.
