export const EMAIL_TRANSPORT = 'EMAIL_TRANSPORT';

export interface EmailTransport {
  sendEmail(to: string, subject: string, body: string, html?: string): Promise<void>;
}
