// Package doctools verifies DocTools OAuth access tokens.
//
// Fast path: local JWT verify against JWKS (ES256 / RS256) with in-process
// caching + kid-based rotation refresh. Fallback: RFC 7662 introspection for
// opaque tokens.
package doctools

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rsa"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

const DefaultIssuer = "https://thedoctools.lovable.app"

type Verifier struct {
	Issuer       string
	HTTPClient   *http.Client
	Audience     string
	CacheTTL     time.Duration
	mu           sync.Mutex
	jwks         map[string]any // kid -> crypto.PublicKey
	lastFetch    time.Time
}

func New(issuer string) *Verifier {
	if issuer == "" {
		issuer = DefaultIssuer
	}
	return &Verifier{
		Issuer:     issuer,
		HTTPClient: &http.Client{Timeout: 5 * time.Second},
		CacheTTL:   5 * time.Minute,
		jwks:       map[string]any{},
	}
}

type Claims struct {
	Sub   string `json:"sub"`
	Iss   string `json:"iss"`
	Aud   any    `json:"aud"`
	Exp   int64  `json:"exp"`
	Scope string `json:"scope"`
	Extra map[string]any
}

func (v *Verifier) Verify(ctx context.Context, token, requiredScope string) (*Claims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return v.introspect(ctx, token, requiredScope)
	}

	parsed, err := jwt.Parse(token, func(t *jwt.Token) (any, error) {
		kid, _ := t.Header["kid"].(string)
		return v.key(ctx, kid)
	}, jwt.WithValidMethods([]string{"ES256", "RS256"}))
	if err != nil {
		return nil, err
	}
	mc, ok := parsed.Claims.(jwt.MapClaims)
	if !ok {
		return nil, errors.New("bad claims")
	}
	if iss, _ := mc["iss"].(string); iss != v.Issuer {
		return nil, fmt.Errorf("bad issuer: %s", iss)
	}
	if v.Audience != "" {
		if aud, _ := mc["aud"].(string); aud != "" && aud != v.Audience {
			return nil, fmt.Errorf("bad audience: %s", aud)
		}
	}
	scope, _ := mc["scope"].(string)
	if requiredScope != "" && !hasScope(scope, requiredScope) {
		return nil, fmt.Errorf("missing scope: %s", requiredScope)
	}
	sub, _ := mc["sub"].(string)
	exp, _ := mc["exp"].(float64)
	return &Claims{Sub: sub, Iss: v.Issuer, Aud: mc["aud"], Exp: int64(exp), Scope: scope, Extra: mc}, nil
}

func (v *Verifier) key(ctx context.Context, kid string) (any, error) {
	v.mu.Lock()
	fresh := time.Since(v.lastFetch) < v.CacheTTL
	k, ok := v.jwks[kid]
	v.mu.Unlock()
	if ok && fresh {
		return k, nil
	}
	if err := v.refresh(ctx); err != nil {
		return nil, err
	}
	v.mu.Lock()
	defer v.mu.Unlock()
	if k, ok := v.jwks[kid]; ok {
		return k, nil
	}
	// Fallback to any key when kid is absent.
	for _, k := range v.jwks {
		return k, nil
	}
	return nil, errors.New("no signing key")
}

func (v *Verifier) refresh(ctx context.Context) error {
	req, _ := http.NewRequestWithContext(ctx, "GET", v.Issuer+"/oauth-jwks", nil)
	res, err := v.HTTPClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	var body struct{ Keys []map[string]any `json:"keys"` }
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		return err
	}
	v.mu.Lock()
	defer v.mu.Unlock()
	v.jwks = map[string]any{}
	for _, jwk := range body.Keys {
		kid, _ := jwk["kid"].(string)
		key, err := pubFromJWK(jwk)
		if err != nil {
			continue
		}
		v.jwks[kid] = key
	}
	v.lastFetch = time.Now()
	return nil
}

func pubFromJWK(j map[string]any) (any, error) {
	kty, _ := j["kty"].(string)
	switch kty {
	case "RSA":
		n, _ := j["n"].(string)
		e, _ := j["e"].(string)
		nb, _ := base64.RawURLEncoding.DecodeString(n)
		eb, _ := base64.RawURLEncoding.DecodeString(e)
		ei := 0
		for _, b := range eb {
			ei = ei<<8 | int(b)
		}
		if ei == 0 {
			ei = int(binary.BigEndian.Uint32(append(make([]byte, 4-len(eb)), eb...)))
		}
		return &rsa.PublicKey{N: new(big.Int).SetBytes(nb), E: ei}, nil
	case "EC":
		x, _ := j["x"].(string)
		y, _ := j["y"].(string)
		xb, _ := base64.RawURLEncoding.DecodeString(x)
		yb, _ := base64.RawURLEncoding.DecodeString(y)
		return &ecdsa.PublicKey{
			Curve: elliptic.P256(),
			X:     new(big.Int).SetBytes(xb),
			Y:     new(big.Int).SetBytes(yb),
		}, nil
	}
	return nil, fmt.Errorf("unsupported kty %s", kty)
}

func (v *Verifier) introspect(ctx context.Context, token, requiredScope string) (*Claims, error) {
	form := url.Values{"token": {token}}
	req, _ := http.NewRequestWithContext(ctx, "POST", v.Issuer+"/oauth-introspect",
		strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := v.HTTPClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	var body map[string]any
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		return nil, err
	}
	if a, _ := body["active"].(bool); !a {
		return nil, errors.New("token inactive")
	}
	scope, _ := body["scope"].(string)
	if requiredScope != "" && !hasScope(scope, requiredScope) {
		return nil, fmt.Errorf("missing scope: %s", requiredScope)
	}
	sub, _ := body["sub"].(string)
	return &Claims{Sub: sub, Iss: v.Issuer, Scope: scope, Extra: body}, nil
}

func hasScope(scope, want string) bool {
	for _, s := range strings.Fields(scope) {
		if s == want {
			return true
		}
	}
	return false
}
