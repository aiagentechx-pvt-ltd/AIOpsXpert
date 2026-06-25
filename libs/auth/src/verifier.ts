import { verify, decode, JwtPayload, VerifyOptions, Algorithm } from 'jsonwebtoken';
import jwksClient, { JwksClient } from 'jwks-rsa';
import { IamPrincipal, parseIamToken } from './principal';

export interface IamVerifierOptions {
  /** JWKS endpoint exposed by the IAM service (preferred over static key). */
  jwksUrl?: string;
  /** PEM-encoded RSA public key. Used only if jwksUrl is not set. */
  publicKey?: string;
  /** Expected issuer claim. Optional but recommended. */
  issuer?: string;
  /** Expected audience claim. Optional but recommended. */
  audience?: string;
  /** Allowed signing algorithms. Defaults to RS256-only to prevent algorithm confusion. */
  algorithms?: Algorithm[];
  /** Clock skew tolerance, in seconds. Default 30. */
  clockTolerance?: number;
  /**
   * When true, accept unsigned tokens via `decode()` instead of `verify()`.
   * NEVER enable this in production. Auto-enabled when jwksUrl + publicKey are both absent
   * AND NODE_ENV !== 'production'.
   */
  unsafeDevDecode?: boolean;
}

export class IamTokenError extends Error {
  constructor(message: string, public readonly code: 'NO_KEY' | 'INVALID' | 'EXPIRED' | 'WRONG_ALG' | 'PARSE') {
    super(message);
    this.name = 'IamTokenError';
  }
}

/**
 * Verifies IAM-issued JWTs and parses them into an IamPrincipal.
 *
 * Production path: JWKS endpoint (preferred) or static RSA public key.
 * Dev path: when no key is configured AND NODE_ENV !== 'production', falls back to unsigned decode.
 *
 * The verifier enforces RS256 by default to prevent HS256-confusion attacks where a forged
 * token claims `alg: HS256` and the verifier accepts the public key as a shared secret.
 */
export class IamTokenVerifier {
  private readonly jwks?: JwksClient;

  constructor(private readonly opts: IamVerifierOptions = {}) {
    if (opts.jwksUrl) {
      this.jwks = jwksClient({
        jwksUri: opts.jwksUrl,
        cache: true,
        cacheMaxAge: 10 * 60 * 1000,
        rateLimit: true,
      });
    }
  }

  /**
   * Verify the token's signature and claims, then parse into an IamPrincipal.
   */
  async verify(token: string): Promise<IamPrincipal> {
    if (this.opts.unsafeDevDecode || (!this.jwks && !this.opts.publicKey && process.env.NODE_ENV !== 'production')) {
      return this.unsafeDevDecode(token);
    }

    if (!this.jwks && !this.opts.publicKey) {
      throw new IamTokenError(
        'No IAM verification key configured. Set IAM_JWKS_URL or IAM_PUBLIC_KEY in production.',
        'NO_KEY'
      );
    }

    const algorithms = this.opts.algorithms ?? ['RS256'];
    const verifyOpts: VerifyOptions = {
      algorithms,
      clockTolerance: this.opts.clockTolerance ?? 30,
    };
    if (this.opts.issuer) verifyOpts.issuer = this.opts.issuer;
    if (this.opts.audience) verifyOpts.audience = this.opts.audience;

    const payload = await new Promise<JwtPayload>((resolve, reject) => {
      verify(
        token,
        (header, callback) => this.resolveKey(header, callback),
        verifyOpts,
        (err, decoded) => {
          if (err) {
            const code = err.name === 'TokenExpiredError' ? 'EXPIRED' : 'INVALID';
            return reject(new IamTokenError(err.message, code));
          }
          resolve(decoded as JwtPayload);
        }
      );
    });

    return parseIamToken(payload as Record<string, unknown>);
  }

  private resolveKey(header: any, callback: (err: Error | null, key?: string) => void): void {
    if (this.jwks) {
      this.jwks.getSigningKey(header.kid, (err, key) => {
        if (err) return callback(err);
        callback(null, key?.getPublicKey());
      });
      return;
    }
    if (this.opts.publicKey) {
      return callback(null, this.opts.publicKey);
    }
    callback(new IamTokenError('No signing key available', 'NO_KEY'));
  }

  private unsafeDevDecode(token: string): IamPrincipal {
    const decoded = decode(token);
    if (!decoded || typeof decoded === 'string') {
      throw new IamTokenError('Could not decode JWT', 'PARSE');
    }
    return parseIamToken(decoded as Record<string, unknown>);
  }
}

/**
 * Build a verifier from environment variables. Call once at module init.
 *
 * - IAM_JWKS_URL    — preferred. e.g. https://iam.example.com/.well-known/jwks.json
 * - IAM_PUBLIC_KEY  — fallback. PEM-encoded RSA public key.
 * - IAM_JWT_ISSUER  — optional issuer to validate.
 * - IAM_JWT_AUDIENCE — optional audience to validate.
 */
export function createIamVerifierFromEnv(): IamTokenVerifier {
  return new IamTokenVerifier({
    jwksUrl: process.env.IAM_JWKS_URL,
    publicKey: process.env.IAM_PUBLIC_KEY,
    issuer: process.env.IAM_JWT_ISSUER,
    audience: process.env.IAM_JWT_AUDIENCE,
  });
}
