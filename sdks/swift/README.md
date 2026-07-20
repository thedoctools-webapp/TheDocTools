# DocToolsAuth (Swift)

Native "Sign in with DocTools" for iOS 14+, macOS 11+, visionOS 1+, and
Mac Catalyst. OAuth 2.1 + PKCE via `ASWebAuthenticationSession`, with
Universal Links or custom URL scheme redirects.

## Install (Swift Package Manager)

In Xcode: **File | Add Package Dependencies...** and paste your fork or the
published SPM URL. Or add to `Package.swift`:

```swift
.package(url: "https://github.com/your-org/doctools-swift", from: "1.0.0")
```

## Custom URL scheme (fastest path)

1. In your target's **Info** tab, add a URL Type with scheme `doctools-yourapp`.
2. Register the redirect URI `doctools-yourapp://cb` in your OAuth app on
   [Developers | OAuth apps](https://thedoctools.lovable.app/developers/oauth-apps).
3. Call:

```swift
import DocToolsAuth
import AuthenticationServices

@MainActor
func startSignIn(anchor: ASPresentationAnchor) async {
    let auth = DocToolsAuth(
        clientID: "dtc_your_client_id",
        redirectURI: URL(string: "doctools-yourapp://cb")!,
        scope: "openid profile email"
    )
    do {
        let tokens = try await auth.signIn(from: anchor)
        // Persist in Keychain, then call your backend or DocTools MCP endpoint.
    } catch DocToolsAuth.AuthError.userCancelled {
        // User dismissed the sheet.
    } catch {
        print("Sign-in failed:", error)
    }
}
```

## Universal Links (recommended for production)

1. Enable **Associated Domains** capability in Xcode.
2. Add entitlement: `applinks:thedoctools.lovable.app` and
   `webcredentials:thedoctools.lovable.app`.
3. DocTools already serves the AASA file at
   `https://thedoctools.lovable.app/.well-known/apple-app-site-association`.
   Register your app's bundle ID and Team ID with DocTools (open a ticket in
   the developer portal) so it is appended to the `appIDs` list.
4. Register the redirect URI `https://thedoctools.lovable.app/oauth/callback`
   on your OAuth app.
5. Instantiate with `callbackScheme: nil` (auto-detected for https):

```swift
let auth = DocToolsAuth(
    clientID: "dtc_your_client_id",
    redirectURI: URL(string: "https://thedoctools.lovable.app/oauth/callback")!
)
```

## Security

- PKCE S256 verifier and challenge generated with `SecRandomCopyBytes`.
- State + nonce validated on the callback (`AuthError.stateMismatch`).
- Tokens are returned to your app - store them in the Keychain, not
  `UserDefaults`.
- `prefersEphemeralWebBrowserSession = false` so the user stays signed in
  across sessions; set to `true` for shared devices.

## Testing

```bash
swift test
```

The suite includes the RFC 7636 PKCE test vector and authorize-URL invariants.
