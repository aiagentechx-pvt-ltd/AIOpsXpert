/**
 * Browser-visible endpoints for the web app, resolved once at build time.
 *
 * Next.js inlines `process.env.NEXT_PUBLIC_*` into the client bundle when the
 * image is BUILT, so these values must be passed as Docker build args
 * (Dockerfile.web / deploy.yml). Setting them only at container runtime has no
 * effect on browser code.
 *
 * In production, a missing or localhost endpoint throws instead of silently
 * falling back: a localhost fallback once shipped to the live site and broke
 * every login. This guards at module load (page load in the browser); the
 * build-time gate that stops such an image being produced is in Dockerfile.web.
 * Outside production the local dev servers are used.
 */
export interface PublicConfig {
  apiBaseUrl: string;
  iamBaseUrl: string;
  mmsAppId: string;
}

export interface PublicConfigInput {
  nodeEnv?: string;
  apiUrl?: string;
  iamUrl?: string;
  mmsAppId?: string;
}

const DEV_DEFAULTS = {
  apiBaseUrl: 'http://localhost:3333',
  iamBaseUrl: 'http://localhost:8001',
} as const;

/** IAM application id MMS logs in to; public, issued tokens are scoped to it. */
const MMS_APP_ID = 'ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50';

function requireProductionUrl(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`${name} must be set when building for production (pass it as a Docker build arg).`);
  }
  if (/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(value)) {
    throw new Error(`${name} points at localhost (${value}); production builds need the public URL.`);
  }
  return value;
}

export function resolvePublicConfig(input: PublicConfigInput): PublicConfig {
  const mmsAppId = input.mmsAppId || MMS_APP_ID;

  if (input.nodeEnv !== 'production') {
    return {
      apiBaseUrl: input.apiUrl || DEV_DEFAULTS.apiBaseUrl,
      iamBaseUrl: input.iamUrl || DEV_DEFAULTS.iamBaseUrl,
      mmsAppId,
    };
  }

  return {
    apiBaseUrl: requireProductionUrl('NEXT_PUBLIC_API_URL', input.apiUrl),
    iamBaseUrl: requireProductionUrl('NEXT_PUBLIC_IAM_URL', input.iamUrl),
    mmsAppId,
  };
}

// Each `process.env.NEXT_PUBLIC_*` must be written out literally: that is the
// only form Next.js replaces at build time.
export const PUBLIC_CONFIG: PublicConfig = resolvePublicConfig({
  nodeEnv: process.env.NODE_ENV,
  apiUrl: process.env.NEXT_PUBLIC_API_URL,
  iamUrl: process.env.NEXT_PUBLIC_IAM_URL,
  mmsAppId: process.env.NEXT_PUBLIC_MMS_APP_ID,
});
