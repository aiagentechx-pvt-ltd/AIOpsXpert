import { ExceptionFilter, Catch, ArgumentsHost, BadRequestException, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { BaseResponse } from '@aiopsxpert/api-contracts';
import { answerToBodyParserError } from '../common/http/body-parser-error';
import { hasUnreadableBody } from '../common/http/json-body';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(caught: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<any>();
    // A body can hold a secret, so nothing of it may reach the answer or the log.
    const exception = hasUnreadableBody(request) ? new BadRequestException('The request body is not valid JSON') : caught;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';
    let errorCode = 'INTERNAL_ERROR';
    let intlCode = 'ERROR_INTERNAL';
    let details = undefined;

    // Comes first, because these errors are not HttpExceptions and have no name of their own.
    const bodyParserAnswer = answerToBodyParserError(exception);

    if (bodyParserAnswer) {
      ({ status, errorCode, intlCode, message } = bodyParserAnswer);
    }
    // 1. Handle NestJS HttpExceptions (built-in)
    else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse() as any;
      message = res.message || exception.message;

      // Map common NestJS statuses to our codes
      if (status === HttpStatus.NOT_FOUND) {
        errorCode = 'NOT_FOUND';
        intlCode = 'ERROR_NOT_FOUND';
      } else if (status === HttpStatus.BAD_REQUEST) {
        errorCode = 'VALIDATION_ERROR';
        intlCode = 'ERROR_VALIDATION';
        details = res.message ? { fields: res.message } : undefined;
      } else if (status === HttpStatus.UNAUTHORIZED) {
        errorCode = 'UNAUTHORIZED';
        intlCode = 'ERROR_UNAUTHORIZED';
      } else if (status === HttpStatus.FORBIDDEN) {
        errorCode = 'FORBIDDEN';
        intlCode = 'ERROR_FORBIDDEN';
      }
    }
    // 2. Handle Custom Domain Errors (Mapping from ERROR_HANDLING.md)
    else if (exception.name === 'VersionConflictError') {
      status = HttpStatus.CONFLICT;
      errorCode = 'VERSION_CONFLICT';
      intlCode = 'ERROR_VERSION_CONFLICT';
      message = exception.message;
    } else if (exception.name === 'PayoutConflictError') {
      status = HttpStatus.CONFLICT;
      errorCode = 'PAYOUT_CONFLICT';
      intlCode = 'ERROR_PAYOUT_CONFLICT';
      message = exception.message;
    } else if (exception.name === 'InsufficientStockError') {
      status = HttpStatus.CONFLICT;
      errorCode = 'INSUFFICIENT_STOCK';
      intlCode = 'ERROR_INSUFFICIENT_STOCK';
      message = exception.message;
    } else if (
      exception.name === 'InvalidTransitionError' ||
      exception.name === 'InvalidStatusError' ||
      exception.name === 'IncidentTransitionError'
    ) {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'INVALID_TRANSITION';
      intlCode = 'ERROR_INVALID_TRANSITION';
      message = exception.message;
    } else if (exception.name === 'GeofenceViolationError') {
      status = HttpStatus.FORBIDDEN;
      errorCode = 'GEOFENCE_VIOLATION';
      intlCode = 'ERROR_GEOFENCE_VIOLATION';
      message = exception.message;
    } else if (exception.name === 'GpsAccuracyError') {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'GPS_ACCURACY_LOW';
      intlCode = 'ERROR_GPS_ACCURACY_LOW';
      message = exception.message;
    } else if (exception.name === 'MissingBreakdownReasonError') {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'MISSING_BREAKDOWN_REASON';
      intlCode = 'ERROR_MISSING_BREAKDOWN_REASON';
      message = exception.message;
    } else if (exception.name === 'MissingCompletionPhotoError') {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'MISSING_COMPLETION_PHOTO';
      intlCode = 'ERROR_MISSING_COMPLETION_PHOTO';
      message = exception.message;
    } else if (exception.name === 'NoEligibleWorkerError' || exception.name === 'ValidationError') {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'VALIDATION_ERROR';
      intlCode = 'ERROR_VALIDATION';
      message = exception.message;
    } else if (exception.name === 'EntityNotFoundError') {
      status = HttpStatus.NOT_FOUND;
      errorCode = 'NOT_FOUND';
      intlCode = 'ERROR_NOT_FOUND';
      message = exception.message;
    } else if (exception.name === 'CapabilityDisabledError') {
      // Hide as 404 (not 403) so the menu can't probe for hidden features.
      status = HttpStatus.NOT_FOUND;
      errorCode = 'CAPABILITY_DISABLED';
      intlCode = 'ERROR_CAPABILITY_DISABLED';
      message = 'Resource not available';
      details = { capability: exception.capability };
    } else if (exception.name === 'CalibrationToleranceExceededError') {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'CALIBRATION_TOLERANCE_EXCEEDED';
      intlCode = 'ERROR_CALIBRATION_TOLERANCE';
      message = exception.message;
    } else if (exception.name === 'CalibrationMissingFieldError') {
      status = HttpStatus.BAD_REQUEST;
      errorCode = 'CALIBRATION_MISSING_FIELD';
      intlCode = 'ERROR_CALIBRATION_MISSING_FIELD';
      message = exception.message;
    } else if (exception.name === 'CalibrationNotEnabledError') {
      status = HttpStatus.FORBIDDEN;
      errorCode = 'CALIBRATION_NOT_ENABLED';
      intlCode = 'ERROR_CALIBRATION_NOT_ENABLED';
      message = exception.message;
    } else if (exception.name === 'GatewayError') {
      status = HttpStatus.BAD_GATEWAY;
      errorCode = 'GATEWAY_ERROR';
      intlCode = 'ERROR_GATEWAY';
      message = exception.message;
      details = exception.gatewayResponse;
    } else if (exception.name === 'AiCredentialNotFoundError') {
      status = HttpStatus.NOT_FOUND;
      errorCode = 'AI_CREDENTIAL_NOT_FOUND';
      intlCode = 'ERROR_AI_CREDENTIAL_NOT_FOUND';
      message = exception.message;
    } else if (exception.name === 'AiCredentialUnreadableError') {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      errorCode = 'AI_CREDENTIAL_UNREADABLE';
      intlCode = 'ERROR_AI_CREDENTIAL_UNREADABLE';
      message = exception.message;
    } else if (exception.name === 'AiProviderNotAvailableError') {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      errorCode = 'AI_PROVIDER_NOT_AVAILABLE';
      intlCode = 'ERROR_AI_PROVIDER_NOT_AVAILABLE';
      message = exception.message;
    } else if (exception.name === 'AiAllProvidersExhaustedError') {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      errorCode = 'AI_PROVIDERS_EXHAUSTED';
      intlCode = 'ERROR_AI_PROVIDERS_EXHAUSTED';
      message = exception.message;
    } else if (exception.name === 'AiRoutingNotConfiguredError') {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      errorCode = 'AI_ROUTING_NOT_CONFIGURED';
      intlCode = 'ERROR_AI_ROUTING_NOT_CONFIGURED';
      // The message of the error names the tenant, so it goes to the log only.
      message = 'AI is not set up for this feature. An admin can choose a provider in Settings, AI.';
    } else if (exception.name === 'AiAirGappedError') {
      status = HttpStatus.FORBIDDEN;
      errorCode = 'AI_AIR_GAPPED';
      intlCode = 'ERROR_AI_AIR_GAPPED';
      message = 'Outbound AI calls are disabled for this tenant (air-gapped mode)';
    } else if (exception.name === 'SsrfBlockedError') {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      errorCode = 'SSRF_BLOCKED';
      intlCode = 'ERROR_SSRF_BLOCKED';
      message = 'The provided endpoint URL is not permitted';
    } else if (exception.name === 'PlanLimitExceededError') {
      status = HttpStatus.PAYMENT_REQUIRED;
      errorCode = 'PLAN_LIMIT_EXCEEDED';
      intlCode = 'ERROR_PLAN_LIMIT_EXCEEDED';
      message = exception.message;
    } else if (exception.name === 'MigrationRollbackExpiredError' || exception.name === 'MigrationRollbackNotFoundError') {
      status = HttpStatus.GONE;
      errorCode = exception.code ?? 'MIGRATION_ROLLBACK_GONE';
      intlCode =
        exception.name === 'MigrationRollbackExpiredError'
          ? 'ERROR_MIGRATION_ROLLBACK_EXPIRED'
          : 'ERROR_MIGRATION_ROLLBACK_NOT_FOUND';
      message = exception.message;
    } else if (exception.name === 'UnauthorizedError') {
      status = HttpStatus.UNAUTHORIZED;
      errorCode = 'UNAUTHORIZED';
      intlCode = 'ERROR_UNAUTHORIZED';
      message = exception.message;
    }

    // 3. Log the error (structured JSON logic simplified here)
    this.logger.error({
      message: `${request.method} ${request.url} - ${errorCode}: ${message}`,
      errorCode,
      intlCode,
      status,
      stack: exception.stack,
      tenantId: request.tenantContext?.tenantId,
      userId: request.tenantContext?.userId,
      requestId: request.tenantContext?.requestId,
    });

    // 4. Return standard BaseResponse
    const errorResponse: BaseResponse = {
      success: false,
      data: null,
      error: {
        code: errorCode,
        message: message, // Default to English message
        details: details,
      },
      intlCode: intlCode,
    };

    response.status(status).json(errorResponse);
  }
}
