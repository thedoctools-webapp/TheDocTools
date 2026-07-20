# @doctools/server (Node)

```sh
npm i @doctools/server
```

```ts
import express from "express";
import { requireDocToolsAuth } from "@doctools/server";

const app = express();
app.get("/me", requireDocToolsAuth({ requiredScope: "openid" }), (req, res) => {
  res.json(req.doctools); // parsed claims
});
```

- Local JWT verify against `/oauth-jwks` (ES256/RS256), 5-minute cache with
  kid-based rotation refresh.
- Falls back to RFC 7662 `/oauth-introspect` for opaque tokens.
- Zero runtime dependencies.
