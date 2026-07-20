# Enterprise SSO, SCIM & Passkeys

## SAML 2.0 SP (Wave BK)

DocTools acts as a SAML **service provider**. Assertions are exchanged for
a Supabase session and the pending OAuth authorization (if any) resumes on the
standard `/oauth-authorize` consent screen | so external AI clients and
third-party apps that speak OAuth automatically work with corporate IdPs.

### Service provider details

| Field | Value |
| --- | --- |
| ACS URL | `https://thedoctools.lovable.app/auth/v1/sso/saml/acs` |
| Entity ID | `https://thedoctools.lovable.app` |
| NameID format | `urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress` |

### Enabling SAML for a workspace

Activation is handled by DocTools ops via the managed Supabase Auth API. The
admin console at `/admin/enterprise-sso` displays the SP metadata the
customer's IdP needs. The DocTools operations team then registers the IdP's
metadata URL + email domains through the platform's `configure_saml_sso` flow.

Supported IdPs (verified via Supabase Auth SAML support):

- Okta
- Azure AD / Microsoft Entra ID
- OneLogin
- Google Workspace (SAML app)
- Any generic SAML 2.0 IdP

## SCIM 2.0 provisioning (Wave BL)

Endpoint: `POST/GET/PATCH/DELETE https://thedoctools.lovable.app/functions/v1/scim/v2/Users`

Auth: `Authorization: Bearer <scim_token>` — tokens are minted at
`/admin/enterprise-sso` and stored SHA-256-hashed.

Supported operations:

- `GET /v2/ServiceProviderConfig`
- `GET /v2/Users?filter=userName eq "user@corp.com"`
- `GET /v2/Users/{id}`
- `POST /v2/Users` (creates or upserts an auth.users row + scim_users row)
- `PATCH /v2/Users/{id}` (`replace` on `active` supported)
- `DELETE /v2/Users/{id}` (soft delete via `active=false`)

## Passkeys / WebAuthn (Wave BM)

Users register FIDO2 passkeys at `/settings/passkeys`. The login page offers
a passkey button next to Google + email/password, and any user redirected to
`/login?next=/oauth-authorize?...` can sign in with a passkey and be returned
to the consent screen with a single tap of Face ID / Touch ID / Windows Hello.

Registration/authentication is handled by four edge functions:

- `webauthn-register-options`
- `webauthn-register-verify`
- `webauthn-auth-options`
- `webauthn-auth-verify`

RP ID defaults to `thedoctools.lovable.app` and is overridable via the
`WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` edge-function environment variables.
