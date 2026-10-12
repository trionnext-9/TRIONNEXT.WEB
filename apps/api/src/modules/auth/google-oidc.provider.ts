import { Injectable } from '@nestjs/common';
import { ErrorCode } from '@trionnext/shared';
import { createRemoteJWKSet, jwtVerify } from 'jose';

import { ApiException } from '../../common/api-exception';

export interface OidcClaims {
  sub: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

/** ผู้ให้บริการ OAuth/OIDC — test ใช้ provider ปลอมแทน (ไม่ยิงไป Google จริง) */
export interface OAuthProvider {
  configured(): boolean;
  authorizationUrl(p: {
    redirectUri: string;
    state: string;
    nonce: string;
    codeChallenge: string;
  }): string;
  exchange(p: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    nonce: string;
  }): Promise<OidcClaims>;
}

export const GOOGLE_OAUTH = Symbol('GOOGLE_OAUTH');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** Google OpenID Connect: Authorization Code + PKCE (S256) + state + nonce; ตรวจ id_token ด้วย JWKS ของ Google */
@Injectable()
export class GoogleOidcProvider implements OAuthProvider {
  private get clientId() {
    return process.env.GOOGLE_CLIENT_ID ?? '';
  }
  private get clientSecret() {
    return process.env.GOOGLE_CLIENT_SECRET ?? '';
  }

  configured() {
    return this.clientId.length > 0 && this.clientSecret.length > 0;
  }

  authorizationUrl(p: {
    redirectUri: string;
    state: string;
    nonce: string;
    codeChallenge: string;
  }) {
    const q = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: p.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state: p.state,
      nonce: p.nonce,
      code_challenge: p.codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    return `${AUTH_URL}?${q.toString()}`;
  }

  async exchange(p: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    nonce: string;
  }): Promise<OidcClaims> {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: p.code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: p.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: p.codeVerifier,
      }),
    });
    if (!res.ok) throw new ApiException(ErrorCode.OAUTH_FAILED);
    const { id_token: idToken } = (await res.json()) as { id_token?: string };
    if (!idToken) throw new ApiException(ErrorCode.OAUTH_FAILED);
    try {
      const { payload } = await jwtVerify(idToken, jwks, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: this.clientId,
      });
      if (payload.nonce !== p.nonce || !payload.sub) throw new Error('nonce');
      return {
        sub: payload.sub,
        email: typeof payload.email === 'string' ? payload.email.toLowerCase() : undefined,
        emailVerified: payload.email_verified === true,
        name: typeof payload.name === 'string' ? payload.name : undefined,
        picture: typeof payload.picture === 'string' ? payload.picture : undefined,
      };
    } catch {
      throw new ApiException(ErrorCode.OAUTH_FAILED);
    }
  }
}
