export interface DocToolsClaims {
  sub: string;
  iss?: string;
  aud?: string;
  scope?: string;
  exp?: number;
  iat?: number;
  [k: string]: unknown;
}

export interface VerifyOptions {
  audience?: string;
  requiredScope?: string;
}

export function verifyAccessToken(token: string, opts?: VerifyOptions): Promise<DocToolsClaims>;
export function introspect(token: string, opts?: VerifyOptions): Promise<DocToolsClaims & { active: boolean }>;
export function requireDocToolsAuth(opts?: VerifyOptions): (req: any, res: any, next: any) => Promise<void>;
