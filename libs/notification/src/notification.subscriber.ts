import { EventBus } from '@aiopsxpert/event-bus';
import { StandardEventType, IntegrationEvent } from '@aiopsxpert/domain';
import { WhatsAppProvider } from './whatsapp.provider';
import { PushNotificationProvider } from './firebase.provider';

export class NotificationSubscriber {
  constructor(
    private readonly eventBus: EventBus,
    private readonly whatsappProvider: WhatsAppProvider,
    private readonly pushProvider?: PushNotificationProvider
  ) {}

  init(): void {
    this.eventBus.subscribe(StandardEventType.AssignmentPerformed, this.handleAssignment.bind(this));
    this.eventBus.subscribe(StandardEventType.TaskEscalated, this.handleEscalation.bind(this));
    this.eventBus.subscribe(StandardEventType.TaskCompleted, this.handleTaskCompleted.bind(this));
    this.eventBus.subscribe(StandardEventType.WorkOrderCompleted, this.handleWorkOrderCompleted.bind(this));
    this.eventBus.subscribe(StandardEventType.WorkOrderReopened, this.handleWorkOrderReopened.bind(this));
  }

  private async handleAssignment(event: IntegrationEvent): Promise<void> {
    const { workerName, taskName, phoneNumber } = event.payload as any;
    if (!phoneNumber) return;

    await this.whatsappProvider.sendMessage({
      to: phoneNumber,
      body: `Namaste ${workerName}, a new task "${taskName}" has been assigned to you. Please check your dashboard.`
    });
  }

  private async handleEscalation(event: IntegrationEvent): Promise<void> {
    const { managerName, taskName, phoneNumber, reason } = event.payload as any;
    if (!phoneNumber) return;

    await this.whatsappProvider.sendMessage({
      to: phoneNumber,
      body: `ALERT: Task "${taskName}" has been escalated due to: ${reason}. Manager ${managerName} has been notified.`
    });
  }

  private async handleTaskCompleted(event: IntegrationEvent): Promise<void> {
    const { supervisorPhone, supervisorName, taskName, workOrderId, mechanicName } = event.payload as any;
    if (!supervisorPhone) {
      console.log(`[NOTIFICATION] Task "${taskName}" completed by ${mechanicName ?? 'mechanic'} on WO ${workOrderId}. (No phone configured)`);
      return;
    }

    await this.whatsappProvider.sendMessage({
      to: supervisorPhone,
      body: `Hi ${supervisorName}, task "${taskName}" has been completed by ${mechanicName}. Please review work order ${workOrderId}.`
    });

    if (this.pushProvider) {
      // In a real scenario, we would lookup the supervisor's push token from UserEntity
      // For now, we simulate sending to a topic or specific user token.
      const supervisorPushToken = `topic_supervisor_${supervisorName?.replace(/\s+/g, '') || 'default'}`;
      await this.pushProvider.sendToTopic(
        supervisorPushToken, 
        'Task Completed', 
        `Task "${taskName}" completed by ${mechanicName}. Review required.`,
        { workOrderId }
      );
    }
  }

  private async handleWorkOrderCompleted(event: IntegrationEvent): Promise<void> {
    const { supervisorPhone, supervisorName, workOrderId } = event.payload as any;
    console.log(`[NOTIFICATION] Work Order ${workOrderId} has been completed. Supervisor ${supervisorName ?? 'N/A'} notified.`);

    if (!supervisorPhone) return;
    await this.whatsappProvider.sendMessage({
      to: supervisorPhone,
      body: `Hi ${supervisorName}, Work Order ${workOrderId} has been fully completed. Please review and approve.`
    });
  }

  private async handleWorkOrderReopened(event: IntegrationEvent): Promise<void> {
    const { workOrderId, reason, byUserId } = event.payload as any;
    console.log(`[NOTIFICATION] Work Order ${workOrderId} has been REOPENED by ${byUserId}. Reason: ${reason}`);
  }
}
