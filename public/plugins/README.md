# Sign in with DocTools | Plugin Bundle

Drop-in adapters that wrap the [`/sdk/signin.js`](/sdk/signin.js) OAuth 2.1 + PKCE
client. No server, no client secret. Works with any DocTools OAuth app
registered at `/developers/oauth-apps`.

| Platform  | File                              | Install                                                                 |
| --------- | --------------------------------- | ----------------------------------------------------------------------- |
| WordPress | `wordpress/doctools-signin.php`   | Upload to `wp-content/plugins/`, activate, configure in Settings → DocTools SSO, use shortcode `[doctools_signin]`. |
| Shopify   | `shopify/doctools-signin.liquid`  | Copy to `snippets/doctools-signin.liquid`, add theme settings `doctools_client_id` / `doctools_redirect_uri` / `doctools_scope`, then `{% render 'doctools-signin' %}`. |
| Framer    | `framer/DocToolsSignIn.tsx`       | Framer → Assets → Code → New Code Component, paste, set Client ID + Redirect URI in the property panel. |

## Redirect URIs

Register each site's callback URL in your OAuth app before going live. The
callback page should call:

```js
const { code, verifier } = DocToolsAuth.parseCallback();
const tokens = await DocToolsAuth.exchange(code, verifier);
```

Tokens land in the caller's session; no bearer tokens are ever put in a URL.
