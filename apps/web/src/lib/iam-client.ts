const IAM_BASE_URL =
  process.env.NEXT_PUBLIC_IAM_URL || 'http://localhost:8001';

const MMS_APP_ID = 
  process.env.NEXT_PUBLIC_MMS_APP_ID || 'ad91a15c-8f68-4ad0-a7bc-cee1c24fdb50';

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

  private static async post(path: string, body: unknown, token?: string): Promise<IamResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${IAM_BASE_URL}/${this.BASE_PATH}/${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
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

  public static async logout(token: string, sessionId?: string, global = false): Promise<void> {
    await this.post(this.ROUTES.LOGOUT, { sessionId, global }, token).catch(() => {});
  }

  public static async getMyMenus(token: string, appId = 'mms'): Promise<IamResponse> {
    const mappedAppId = appId === 'mms' ? MMS_APP_ID : appId;
    return this.post(this.ROUTES.MY_MENUS, { appId: mappedAppId }, token);
  }
}
