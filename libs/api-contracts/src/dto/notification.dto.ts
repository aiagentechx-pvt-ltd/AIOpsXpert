import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray, IsObject } from 'class-validator';
import { BaseRequest } from '../index';
import { NotificationChannel, NotificationType, NotificationStatus, JsonObject } from '@aiopsxpert/domain';

export class NotificationResponse {
  id!: string;
  recipientUserId!: string;
  channel!: NotificationChannel;
  type!: NotificationType;
  title!: string;
  body!: string;
  data?: JsonObject;
  status!: NotificationStatus;
  sentAt?: Date;
  readAt?: Date;
}

export class UpdateNotificationPreferencesRequest extends BaseRequest {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsObject()
  preferences!: Record<NotificationType, NotificationChannel[]>;
}

export class NotificationPreferencesResponse {
  id!: string;
  userId!: string;
  preferences!: Record<NotificationType, NotificationChannel[]>;
}
