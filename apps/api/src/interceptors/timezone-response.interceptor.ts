import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';


dayjs.extend(utc);

@Injectable()
export class TimezoneResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map(data => this.transformDatesToUtcIso(data))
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
      // Avoid traversing specialized objects like Buffers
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
