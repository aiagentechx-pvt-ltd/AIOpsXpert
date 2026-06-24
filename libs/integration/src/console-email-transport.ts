import { EmailTransport } from '@aiopsxpert/domain';

export class ConsoleEmailTransport implements EmailTransport {
  async sendEmail(to: string, subject: string, body: string, html?: string): Promise<void> {
    console.log('--- EMAIL SIMULATION START ---');
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body: ${body}`);
    if (html) {
      console.debug(`HTML: ${html}`);
    }
    console.log('--- EMAIL SIMULATION END ---');
  }
}
