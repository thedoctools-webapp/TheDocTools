# DocTools.Auth.Maui

Sign in with DocTools for **.NET MAUI 8**. OAuth 2.1 + PKCE (S256) via
`WebAuthenticator` on iOS/Android/macOS and Windows WAM broker on Windows.

## Install

```
dotnet add package DocTools.Auth.Maui
```

## Register redirect URIs

- Mobile / macOS: `doctools-yourapp://oauth/callback`
- Windows (WAM): `ms-app://{PackageSid}/` — get your SID from Partner Center.
- Windows (unpackaged): `http://127.0.0.1:{port}/callback` with `WebAuthenticator`.

## Usage

```csharp
var auth = new DocToolsAuth {
    ClientId = "dtc_your_client_id",
    RedirectUri = "doctools-yourapp://oauth/callback",
};
var tokens = await auth.SignInAsync();
```

## Windows WAM

On Windows, `WebAuthenticator` uses the WAM broker automatically when the app
is packaged (MSIX). No extra code required. Store refresh tokens in
`PasswordVault` (packaged) or `ProtectedData` (unpackaged).
