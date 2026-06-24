# Configurable Storage, Firebase Push Notifications & DO Deployment

## Overview

Three new cross-cutting capabilities:

1. **Storage Provider Abstraction** — Upload files, get back a URL. Storage backend is configurable per environment (S3, Azure Blob, DigitalOcean Spaces, local disk). The app never knows which provider is active; it just stores URLs.
2. **Firebase Cloud Messaging (FCM)** — Real push notifications to Android & iOS devices, replacing the current console-log-only notification subscriber.
3. **DigitalOcean Droplet Deployment** — Docker Compose config, Nginx reverse proxy, and deployment scripts for the user's existing DO droplet.

---

## User Review Required

> [!IMPORTANT]
> **DigitalOcean Spaces vs S3**: Since you have a DO droplet, do you want the *default* storage provider to be **DigitalOcean Spaces** (S3-compatible)? This would mean one bill for both compute + storage. The code will support all providers, but I'll wire DO Spaces as the default.

> [!IMPORTANT]
> **Firebase Project**: You'll need to create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com) and download:
> - `google-services.json` (Android)
> - `GoogleService-Info.plist` (iOS)
> - A **Service Account JSON key** (for the backend to send push notifications via FCM Admin SDK)
>
> Do you already have these, or should the plan include step-by-step Firebase console setup instructions?

> [!WARNING]
> **iOS Push Notifications** require an Apple Developer Account ($99/year) and an APNs key uploaded to Firebase. Do you have an Apple Developer account?

## Open Questions

1. **Max file size?** What's the maximum upload size you want to allow? (Suggested: 10MB for photos, 50MB for documents)
2. **Droplet specs**: What's the droplet size (RAM/CPU)? This affects whether we run PostgreSQL on the same droplet or use DO Managed Database.
3. **Domain name**: Do you have a domain pointed at the droplet? (e.g., `mms.aiagentechx.com`)
4. **SSL**: Should I set up Let's Encrypt auto-SSL via Certbot?

---

## Proposed Changes

### Component 1: Storage Provider (`libs/storage`) [NEW]

A pure business library with no framework dependencies — just a `StorageProvider` interface and multiple adapter implementations.

---

#### [NEW] [storage.interface.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/storage/src/storage.interface.ts)

Domain-level interface (framework-free):

```typescript
export interface UploadInput {
  tenantId: string;
  file: Buffer;
  fileName: string;
  mimeType: string;
  folder?: string; // e.g. 'work-orders', 'inspections', 'avatars'
}

export interface UploadResult {
  url: string;        // The publicly accessible URL
  key: string;        // Internal storage key for deletion
  size: number;
  mimeType: string;
}

export interface StorageProvider {
  upload(input: UploadInput): Promise<UploadResult>;
  delete(key: string): Promise<void>;
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string>;
}
```

#### [NEW] [s3.provider.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/storage/src/providers/s3.provider.ts)

Uses `@aws-sdk/client-s3` — works for **AWS S3, DigitalOcean Spaces, and MinIO** since they are all S3-compatible. Configuration determines which endpoint to use.

#### [NEW] [azure-blob.provider.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/storage/src/providers/azure-blob.provider.ts)

Uses `@azure/storage-blob` — Azure Blob Storage adapter.

#### [NEW] [local.provider.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/storage/src/providers/local.provider.ts)

Writes files to a local `./uploads` directory. Serves them via a static file route. Ideal for development.

#### [NEW] [storage.factory.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/storage/src/storage.factory.ts)

Reads `STORAGE_PROVIDER` env var and returns the appropriate implementation:

```typescript
export function createStorageProvider(config: StorageConfig): StorageProvider {
  switch (config.provider) {
    case 'do-spaces':
    case 's3':
      return new S3StorageProvider(config.s3!);
    case 'azure':
      return new AzureBlobProvider(config.azure!);
    case 'local':
    default:
      return new LocalStorageProvider(config.local!);
  }
}
```

---

### Component 2: Domain Token & API Contracts

#### [MODIFY] [index.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/domain/src/index.ts)

Add `STORAGE_PROVIDER` injection token:

```typescript
export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');
```

#### [MODIFY] [index.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/api-contracts/src/index.ts)

Add `UploadFileResponse` DTO:

```typescript
export interface UploadFileResponse {
  url: string;
  key: string;
  mimeType: string;
  size: number;
}
```

---

### Component 3: Upload Controller & API Wiring

#### [NEW] [upload.controller.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/apps/api/src/modules/uploads/upload.controller.ts)

Single endpoint that handles all file uploads. Uses NestJS `@UseInterceptors(FileInterceptor)` (multer) to accept `multipart/form-data`:

```
POST /uploads
  Body: multipart/form-data { file, folder? }
  Response: { success: true, data: { url, key, mimeType, size } }
```

The controller passes the buffer to the injected `StorageProvider`. The caller gets back a URL string to store in any entity (work order photos, inspection images, avatars, etc.).

#### [MODIFY] [app.module.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/apps/api/src/app.module.ts)

Register `STORAGE_PROVIDER` using the factory, passing env config:

```typescript
{
  provide: STORAGE_PROVIDER,
  useFactory: () => createStorageProvider({
    provider: process.env.STORAGE_PROVIDER || 'local',
    s3: { /* from env */ },
    azure: { /* from env */ },
    local: { basePath: './uploads', baseUrl: process.env.API_BASE_URL || 'http://localhost:3333' }
  })
}
```

---

### Component 4: Mobile Camera Integration

#### [MODIFY] [TaskExecutionScreen.tsx](file:///d:/Personal/my-start-up/aiagentechx-mms/apps/mobile/src/features/work-order/TaskExecutionScreen.tsx)

Replace mock `handleSimulatePhoto` with real camera/gallery picker using `react-native-image-picker`. After capturing, upload to `POST /uploads` and receive the URL:

```typescript
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

const handleTakePhoto = async () => {
  const result = await launchCamera({ mediaType: 'photo', quality: 0.7 });
  if (result.assets?.[0]) {
    const formData = new FormData();
    formData.append('file', { uri: result.assets[0].uri, type: 'image/jpeg', name: 'photo.jpg' });
    formData.append('folder', 'work-orders');
    const uploaded = await uploadFile(formData); // calls POST /uploads
    setPhotoUrls([...photoUrls, uploaded.url]);
  }
};
```

---

### Component 5: Firebase Push Notifications (`libs/notification`)

#### [NEW] [firebase.provider.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/notification/src/firebase.provider.ts)

Uses `firebase-admin` SDK to send push notifications:

```typescript
export interface PushNotificationProvider {
  sendToDevice(token: string, title: string, body: string, data?: Record<string, string>): Promise<void>;
  sendToTopic(topic: string, title: string, body: string, data?: Record<string, string>): Promise<void>;
}

export class FirebasePushProvider implements PushNotificationProvider {
  constructor(serviceAccountPath: string) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccountPath)
    });
  }
  // ...
}
```

#### [MODIFY] [notification.subscriber.ts](file:///d:/Personal/my-start-up/aiagentechx-mms/libs/notification/src/notification.subscriber.ts)

Add `PushNotificationProvider` as a constructor dependency. On `TaskCompleted` and `WorkOrderCompleted`, send a push notification in addition to WhatsApp:

```typescript
constructor(
  private readonly eventBus: EventBus,
  private readonly whatsappProvider: WhatsAppProvider,
  private readonly pushProvider: PushNotificationProvider  // NEW
) {}
```

#### Mobile App: Firebase Client SDK

- **Android**: Add `@react-native-firebase/app` and `@react-native-firebase/messaging`. Place `google-services.json` in `apps/mobile/android/app/`.
- **iOS**: Add `GoogleService-Info.plist` to the Xcode project. Enable Push Notifications capability + Background Modes (Remote notifications).
- **Token Registration**: On app launch, get the FCM token and send it to `POST /users/:id/device-token` so the backend knows where to push.

#### [NEW] [device-token endpoint](file:///d:/Personal/my-start-up/aiagentechx-mms/apps/api/src/modules/workforce/workforce.controller.ts)

```
POST /workforce/users/:userId/device-token
Body: { token: string, platform: 'ios' | 'android' }
```

Stores the device token on the `UserEntity` for push targeting.

---

### Component 6: DigitalOcean Deployment

#### [NEW] [docker-compose.yml](file:///d:/Personal/my-start-up/aiagentechx-mms/docker-compose.yml)

Production-ready Docker Compose for the DO droplet:

```yaml
services:
  api:
    build: .
    ports: ["3333:3333"]
    env_file: .env
    volumes:
      - ./uploads:/app/uploads  # For local storage provider
    depends_on: [postgres, redis]

  web:
    build:
      context: .
      dockerfile: Dockerfile.web
    ports: ["3000:3000"]
    env_file: .env

  postgres:
    image: postgres:15-alpine
    volumes: [pgdata:/var/lib/postgresql/data]
    environment:
      POSTGRES_DB: mms
      POSTGRES_USER: mms_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass ${REDIS_PASSWORD}

  nginx:
    image: nginx:alpine
    ports: ["80:80", "443:443"]
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./certbot:/etc/letsencrypt
    depends_on: [api, web]

volumes:
  pgdata:
```

#### [NEW] [Dockerfile](file:///d:/Personal/my-start-up/aiagentechx-mms/Dockerfile)

Multi-stage build for the NestJS API.

#### [NEW] [Dockerfile.web](file:///d:/Personal/my-start-up/aiagentechx-mms/Dockerfile.web)

Multi-stage build for the Next.js web dashboard.

#### [NEW] [nginx.conf](file:///d:/Personal/my-start-up/aiagentechx-mms/nginx.conf)

Reverse proxy routing:
- `/api/*` → API container (port 3333)
- `/*` → Web container (port 3000)
- SSL termination via Let's Encrypt

#### [NEW] [deploy.sh](file:///d:/Personal/my-start-up/aiagentechx-mms/deploy.sh)

One-command deployment script:
```bash
#!/bin/bash
git pull origin main
docker compose build
docker compose up -d --remove-orphans
docker compose exec api npx typeorm migration:run -d dist/data-source.js
```

#### [NEW] [.env.example](file:///d:/Personal/my-start-up/aiagentechx-mms/.env.example)

Updated with all new environment variables:

```env
# Storage
STORAGE_PROVIDER=do-spaces  # s3 | do-spaces | azure | local
DO_SPACES_KEY=
DO_SPACES_SECRET=
DO_SPACES_BUCKET=mms-uploads
DO_SPACES_REGION=blr1
DO_SPACES_ENDPOINT=https://blr1.digitaloceanspaces.com

# Firebase
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json

# Database
DATABASE_URL=postgresql://mms_user:${DB_PASSWORD}@postgres:5432/mms
```

---

## Verification Plan

### Automated Tests
- Unit test `LocalStorageProvider` — upload a buffer, verify file exists, verify URL format
- Unit test `S3StorageProvider` — mock `@aws-sdk/client-s3`, verify `PutObjectCommand` called with correct params
- Unit test `FirebasePushProvider` — mock `firebase-admin`, verify `messaging().send()` called
- Integration test: `POST /uploads` with multipart file → returns `{ url, key }`

### Manual Verification
1. **Local dev**: Run with `STORAGE_PROVIDER=local`, upload a photo from the mobile emulator, verify file lands in `./uploads/` and URL works in browser.
2. **DO Spaces**: Set `STORAGE_PROVIDER=do-spaces`, upload, verify file appears in the Spaces bucket and URL is publicly accessible.
3. **Firebase Push**: Install the app on a real device/emulator, trigger a task completion, verify push notification arrives.
4. **Deployment**: SSH into the DO droplet, run `deploy.sh`, verify `https://your-domain.com` serves the web dashboard and API responds at `/api/v1/health`.
