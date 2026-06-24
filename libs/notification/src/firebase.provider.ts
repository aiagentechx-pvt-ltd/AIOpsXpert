import * as admin from 'firebase-admin';

export interface PushNotificationProvider {
  sendToDevice(token: string, title: string, body: string, data?: Record<string, string>): Promise<void>;
  sendToTopic(topic: string, title: string, body: string, data?: Record<string, string>): Promise<void>;
}

export class FirebasePushProvider implements PushNotificationProvider {
  private readonly isInitialized: boolean;

  constructor(serviceAccountPath?: string) {
    if (serviceAccountPath && !admin.apps.length) {
      try {
        const serviceAccount = require(serviceAccountPath);
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount)
        });
        this.isInitialized = true;
      } catch (err) {
        console.error(`[Firebase] Failed to initialize from ${serviceAccountPath}:`, err);
        this.isInitialized = false;
      }
    } else {
      this.isInitialized = admin.apps.length > 0;
    }
  }

  async sendToDevice(token: string, title: string, body: string, data?: Record<string, string>): Promise<void> {
    if (!this.isInitialized) {
      console.warn(`[Firebase] Push skipped (not initialized). Device token: ${token}, Title: ${title}`);
      return;
    }

    try {
      await admin.messaging().send({
        token,
        notification: { title, body },
        data
      });
      console.log(`[Firebase] Sent push to ${token}`);
    } catch (err) {
      console.error(`[Firebase] Failed to send push to ${token}:`, err);
    }
  }

  async sendToTopic(topic: string, title: string, body: string, data?: Record<string, string>): Promise<void> {
    if (!this.isInitialized) {
      console.warn(`[Firebase] Push skipped (not initialized). Topic: ${topic}, Title: ${title}`);
      return;
    }

    try {
      await admin.messaging().send({
        topic,
        notification: { title, body },
        data
      });
      console.log(`[Firebase] Sent push to topic ${topic}`);
    } catch (err) {
      console.error(`[Firebase] Failed to send push to topic ${topic}:`, err);
    }
  }
}
