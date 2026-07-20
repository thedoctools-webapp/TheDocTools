# @doctools/cli

Terminal + CI helper for DocTools OAuth. Uses [RFC 8628 Device Authorization
Grant](https://datatracker.ietf.org/doc/html/rfc8628) so it works without a
browser on the host machine.

## Install

```sh
npm i -g @doctools/cli
```

## Usage

```sh
doctools login     # prints a URL + user code, poll until approved
doctools whoami    # prints /oauth-userinfo
doctools logout    # revokes tokens
```

Tokens are stored in `~/.doctools/credentials.json` with `0600` perms.
Set `DOCTOOLS_CLIENT_ID` to use a custom OAuth client.
