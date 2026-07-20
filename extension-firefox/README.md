# DocTools Sign-in - Firefox & Safari

WebExtension port of the DocTools Chrome extension. Same OAuth 2.1 + PKCE flow,
using the standard `browser.*` namespace so Firefox and Safari can share one
codebase.

## Firefox (temporary install for development)

1. Unzip `doctools-signin-firefox.zip`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and pick the unzipped `manifest.json`.
4. Open the toolbar icon, paste your Client ID, and sign in.

For permanent installs, submit the same zip to
[addons.mozilla.org](https://addons.mozilla.org/developers/) for signing.

## Safari (macOS 13+ / iOS 16.4+)

Safari runs the same WebExtension source but requires a native app wrapper.
Convert the unzipped folder with Apple's tooling:

```bash
xcrun safari-web-extension-converter ./extension-firefox \
  --bundle-identifier app.doctools.signin \
  --project-location ./safari-build \
  --swift --no-open
```

Then open the generated Xcode project, enable your signing team, and run.
The popup, PKCE flow, and token storage all work unchanged - Safari maps
`browser.identity.launchWebAuthFlow` to `ASWebAuthenticationSession` behind the
scenes.

## Security

- PKCE (S256) generated fresh on every sign-in.
- Redirect via `browser.identity.getRedirectURL()` (Firefox) or the Safari
  equivalent - never a hard-coded URL.
- Tokens live in `browser.storage.local` only. Revoke from
  [Connected apps](https://thedoctools.lovable.app/settings/connected-apps).
