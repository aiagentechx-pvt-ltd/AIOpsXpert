import { PUBLIC_CONFIG } from './public-config';

const IAM_BASE_URL = PUBLIC_CONFIG.iamBaseUrl;
const MMS_APP_ID = PUBLIC_CONFIG.mmsAppId;

/** How long a sign-out may take before the browser goes on without the answer. Longer than the proxy waits for the sign-in service. */
const SIGN_OUT_TIMEOUT_MS = 5_000;

interface PostOptions {
  token?: string;
  signal?: AbortSignal;
}

interface IamResponse {
  status: boolean;
  statusCode: number;
  message: string;
  data?: {
    accessToken: string;
    refreshToken: string;
    accessMenuObj?: Record<string, unknown>;
  };
}

function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server-side';
  let deviceId = localStorage.getItem('mms_device_id');
  if (!deviceId) {
    deviceId = crypto.randomUUID ? crypto.randomUUID() : 'web-' + Math.random().toString(36).substring(2, 15);
    localStorage.setItem('mms_device_id', deviceId);
  }
  return deviceId;
}

export class AuthenticationsClient {
  public static readonly BASE_PATH = 'authentications';

  public static readonly ROUTES = {
    LOGIN: 'login',
    SEND_OTP: 'sendOtpForLogin',
    VERIFY_OTP: 'otpValidationLogin',
    LOGOUT: 'logout',
    MY_MENUS: 'my-menus',
  } as const;

  private static async post(path: string, body: unknown, { token, signal }: PostOptions = {}): Promise<IamResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${IAM_BASE_URL}/${this.BASE_PATH}/${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok && res.status !== 401) {
      const text = await res.text();
      try {
        const json = JSON.parse(text);
        if (json && json.message) throw new Error(json.message);
      } catch (e: any) {
        if (e.name === 'SyntaxError') {
           throw new Error(`IAM request failed: ${res.status}. Server returned HTML. Check CORS or IAM server status.`);
        }
        throw e;
      }
      throw new Error(`IAM request failed: ${res.status} ${res.statusText}`);
    }

    return res.json();
  }

  public static async login(username: string, password: string, appId = 'mms'): Promise<IamResponse> {
    const deviceId = getDeviceId();
    const mappedAppId = appId === 'mms' ? MMS_APP_ID : appId;
    return this.post(this.ROUTES.LOGIN, { username, password, deviceId, appId: mappedAppId });
  }

  public static async sendOtp(username: string): Promise<IamResponse> {
    return this.post(this.ROUTES.SEND_OTP, { username });
  }

  public static async verifyOtp(userName: string, otp: string, appId?: string): Promise<IamResponse> {
    const mappedAppId = (appId ?? 'mms') === 'mms' ? MMS_APP_ID : (appId ?? 'mms');
    return this.post(this.ROUTES.VERIFY_OTP, { userName, otp, appId: mappedAppId });
  }

  /** Never fails, because a sign-out goes on without the sign-in service. The proxy adds the token when it is not given. */
  public static async logout(token?: string, sessionId?: string, global = false): Promise<void> {
    const signal = AbortSignal.timeout(SIGN_OUT_TIMEOUT_MS);
    await this.post(this.ROUTES.LOGOUT, { sessionId, global }, { token, signal }).catch(() => {});
  }

  public static async getMyMenus(token: string, appId = 'mms'): Promise<IamResponse> {
    const mappedAppId = appId === 'mms' ? MMS_APP_ID : appId;
    return this.post(this.ROUTES.MY_MENUS, { appId: mappedAppId }, { token });
  }
}
