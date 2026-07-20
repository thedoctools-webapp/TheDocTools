# doctools_auth (Flutter / Dart)

Sign in with DocTools for Flutter. OAuth 2.1 + PKCE (S256) via
`flutter_web_auth_2`. iOS, macOS, Android, Windows, Linux, web.

## Install

```yaml
dependencies:
  doctools_auth: ^1.0.0
```

## Configure the callback scheme

Register `doctools-yourapp://oauth/callback` on your
[OAuth app](/developers/oauth-apps).

**Android** — add to `AndroidManifest.xml`:

```xml
<activity android:name="com.linusu.flutter_web_auth_2.CallbackActivity" android:exported="true">
  <intent-filter android:label="flutter_web_auth_2">
    <action android:name="android.intent.action.VIEW"/>
    <category android:name="android.intent.category.DEFAULT"/>
    <category android:name="android.intent.category.BROWSABLE"/>
    <data android:scheme="doctools-yourapp"/>
  </intent-filter>
</activity>
```

**iOS/macOS** — add URL scheme `doctools-yourapp` in Info.plist.

## Usage

```dart
final auth = DocToolsAuth(
  clientId: 'dtc_your_client_id',
  redirectUri: 'doctools-yourapp://oauth/callback',
  callbackUrlScheme: 'doctools-yourapp',
);

final tokens = await auth.signIn();
```
