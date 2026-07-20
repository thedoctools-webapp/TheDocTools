# DocToolsAuth for Android

Native "Sign in with DocTools" for Android 7.0+ (API 24). OAuth 2.1 + PKCE (S256)
over Chrome Custom Tabs, following [RFC 8252](https://datatracker.ietf.org/doc/html/rfc8252)
(no WebView).

## Install

Gradle (once published to Maven Central):

```kotlin
implementation("dev.doctools:doctools-auth:1.0.0")
```

Or vendor the module from `sdks/android/doctools-auth/`.

## App Links (recommended)

Register `https://thedoctools.lovable.app/oauth/callback` as a redirect URI on
your [OAuth app](/developers/oauth-apps). Android verifies the association via
the `assetlinks.json` DocTools serves at `/.well-known/assetlinks.json`.

Add your app's package name and SHA-256 cert fingerprint to your OAuth app
metadata so DocTools can advertise it in the association file.

## Custom scheme (fastest)

Override `DocToolsAuthCallbackActivity` in your manifest:

```xml
<activity android:name=".AuthCallback" android:exported="true">
  <intent-filter>
    <action android:name="android.intent.action.VIEW"/>
    <category android:name="android.intent.category.DEFAULT"/>
    <category android:name="android.intent.category.BROWSABLE"/>
    <data android:scheme="doctools-yourapp" android:host="cb"/>
  </intent-filter>
</activity>
```

Register `doctools-yourapp://cb` as a redirect URI.

## Usage

```kotlin
val auth = DocToolsAuth(
    context = applicationContext,
    clientId = "dtc_your_client_id",
    redirectUri = "https://thedoctools.lovable.app/oauth/callback",
    scope = "openid profile email"
)

// Kick off the browser flow:
val deferred = auth.startSignIn(this)

// In your redirect-handling Activity:
lifecycleScope.launch {
    val tokens = auth.handleRedirect(intent.data)
    // Persist tokens.accessToken in EncryptedSharedPreferences.
}
```

## Security

- PKCE S256 verifier via `SecureRandom`; state validated on callback.
- Never use `WebView` for auth (violates Google + RFC 8252).
- Store tokens with `androidx.security:security-crypto` (EncryptedSharedPreferences),
  never plain `SharedPreferences`.
- Revoke from `/settings/connected-apps`.
