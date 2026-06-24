import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseResponse } from '@aiopsxpert/api-contracts';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';


dayjs.extend(utc);

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, BaseResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<BaseResponse<T>> {
    return next.handle().pipe(
      map(data => {
        // First, recursively convert any Date objects to strict UTC ISO 8601 strings
        const transformedData = this.transformDatesToUtcIso(data);

        // Second, wrap the response in the standard BaseResponse contract
        return {
          success: true,
          data: transformedData,
          intlCode: 'SUCCESS_OK' // Default success code, can be overridden by specific logic if needed
        };
      })
    );
  }

  /**
   * Recursively traverses the payload and ensures all Date objects are strictly 
   * formatted as UTC ISO 8601 strings (ending with 'Z').
   * This guarantees international clients receive unambiguous timestamps.
   */
  private transformDatesToUtcIso(data: any): any {
    if (data === null || data === undefined) {
      return data;
    }

    if (data instanceof Date) {
      return dayjs(data).utc().format(); // returns format like '2026-05-01T11:00:00Z'
    }

    if (Array.isArray(data)) {
      return data.map(item => this.transformDatesToUtcIso(item));
    }

    if (typeof data === 'object') {
      if (Buffer.isBuffer(data)) {
        return data;
      }

      const result: any = {};
      for (const key of Object.keys(data)) {
        result[key] = this.transformDatesToUtcIso(data[key]);
      }
      return result;
    }

    return data;
  }
}
