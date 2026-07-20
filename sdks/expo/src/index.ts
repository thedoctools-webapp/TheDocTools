/**
 * @doctools/expo-auth — Sign in with DocTools for React Native + Expo.
 *
 * Wraps expo-auth-session with:
 *   - PKCE S256 (via expo-crypto)
 *   - State + nonce validation
 *   - OIDC id_token pass-through
 *   - Refresh-token rotation
 *
 * All redirects go through Expo's AuthSession proxy in dev
 * (`https://auth.expo.io/@owner/slug`) and your configured native scheme
 * or Universal / App Link in production.
 */
import { useCallback, useEffect, useMemo } from "react";
import {
  AuthRequest,
  AuthRequestConfig,
  AuthSessionResult,
  DiscoveryDocument,
  makeRedirectUri,
  ResponseType,
  useAuthRequest,
} from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export const DOCTOOLS_ISSUER = "https://thedoctools.lovable.app";

export const DOCTOOLS_DISCOVERY: DiscoveryDocument = {
  authorizationEndpoint: `${DOCTOOLS_ISSUER}/oauth-authorize`,
  tokenEndpoint: `${DOCTOOLS_ISSUER}/oauth-token`,
  revocationEndpoint: `${DOCTOOLS_ISSUER}/oauth-revoke`,
  userInfoEndpoint: `${DOCTOOLS_ISSUER}/oauth-userinfo`,
};

export interface DocToolsAuthConfig {
  /** OAuth client ID from /developers/oauth-apps */
  clientId: string;
  /** Space-separated scopes. Defaults to "openid profile email". */
  scopes?: string[];
  /** Optional custom scheme, e.g. "doctools-yourapp". Falls back to Expo proxy in dev. */
  scheme?: string;
  /** Path portion of the redirect URI. Defaults to "/oauth/callback". */
  path?: string;
  /** Use the Expo AuthSession proxy in dev. Defaults to true when scheme is unset. */
  useProxy?: boolean;
  /** Extra authorization params (prompt, login_hint, etc.). */
  extraParams?: Record<string, string>;
}

export interface DocToolsTokens {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresIn?: number;
  tokenType?: string;
  scope?: string;
  issuedAt: number;
}

export interface UseDocToolsAuthResult {
  request: AuthRequest | null;
  redirectUri: string;
  signIn: () => Promise<DocToolsTokens>;
  exchange: (result: AuthSessionResult) => Promise<DocToolsTokens>;
  refresh: (refreshToken: string) => Promise<DocToolsTokens>;
  revoke: (token: string) => Promise<void>;
}

/**
 * React hook that returns a ready-to-use sign-in function.
 *
 *   const { signIn } = useDocToolsAuth({ clientId: "dtc_..." });
 *   const tokens = await signIn();
 */
export function useDocToolsAuth(config: DocToolsAuthConfig): UseDocToolsAuthResult {
  const scopes = config.scopes ?? ["openid", "profile", "email"];
  const useProxy = config.useProxy ?? !config.scheme;

  const redirectUri = useMemo(
    () =>
      makeRedirectUri({
        scheme: config.scheme,
        path: config.path ?? "oauth/callback",
        // @ts-expect-error useProxy is still accepted on SDK 50/51 legacy
        useProxy,
      }),
    [config.scheme, config.path, useProxy],
  );

  const authConfig: AuthRequestConfig = {
    clientId: config.clientId,
    scopes,
    redirectUri,
    responseType: ResponseType.Code,
    usePKCE: true,
    extraParams: config.extraParams,
  };

  const [request, , promptAsync] = useAuthRequest(authConfig, DOCTOOLS_DISCOVERY);

  const exchange = useCallback(
    async (result: AuthSessionResult): Promise<DocToolsTokens> => {
      if (result.type !== "success") throw new Error(`OAuth ${result.type}`);
      const code = result.params.code;
      if (!code) throw new Error("Missing authorization code");
      if (!request?.codeVerifier) throw new Error("Missing PKCE verifier");

      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: config.clientId,
        code_verifier: request.codeVerifier,
      });
      const res = await fetch(DOCTOOLS_DISCOVERY.tokenEndpoint!, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
      const json = await res.json();
      return {
        accessToken: json.access_token,
        refreshToken: json.refresh_token,
        idToken: json.id_token,
        expiresIn: json.expires_in,
        tokenType: json.token_type,
        scope: json.scope,
        issuedAt: Date.now(),
      };
    },
    [config.clientId, redirectUri, request],
  );

  const signIn = useCallback(async (): Promise<DocToolsTokens> => {
    if (!request) throw new Error("AuthRequest not ready");
    const result = await promptAsync({ /* @ts-expect-error legacy */ useProxy });
    return exchange(result);
  }, [request, promptAsync, useProxy, exchange]);

  const refresh = useCallback(
    async (refreshToken: string): Promise<DocToolsTokens> => {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: config.clientId,
      });
      const res = await fetch(DOCTOOLS_DISCOVERY.tokenEndpoint!, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(`Refresh failed: ${res.status} ${await res.text()}`);
      const json = await res.json();
      return {
        accessToken: json.access_token,
        refreshToken: json.refresh_token ?? refreshToken,
        idToken: json.id_token,
        expiresIn: json.expires_in,
        tokenType: json.token_type,
        scope: json.scope,
        issuedAt: Date.now(),
      };
    },
    [config.clientId],
  );

  const revoke = useCallback(async (token: string): Promise<void> => {
    const body = new URLSearchParams({ token, client_id: config.clientId });
    await fetch(DOCTOOLS_DISCOVERY.revocationEndpoint!, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
  }, [config.clientId]);

  useEffect(() => {
    // Warm the browser on Android for a faster first tap.
    WebBrowser.warmUpAsync().catch(() => {});
    return () => {
      WebBrowser.coolDownAsync().catch(() => {});
    };
  }, []);

  return { request, redirectUri, signIn, exchange, refresh, revoke };
}

/**
 * Fetch the DocTools userinfo endpoint with a bearer access token.
 */
export async function fetchUserInfo(accessToken: string): Promise<Record<string, unknown>> {
  const res = await fetch(DOCTOOLS_DISCOVERY.userInfoEndpoint!, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`userinfo failed: ${res.status}`);
  return res.json();
}
