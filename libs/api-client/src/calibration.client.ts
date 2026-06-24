import { BaseApiClient } from './base.client';
import { 
  CalibrationSchedule, 
  CalibrationRecord, 
  CalibrationCertificate,
  CalibrationDashboard
} from '@aiopsxpert/domain';
import { 
  CreateCalibrationScheduleDto, 
  UpdateCalibrationScheduleDto, 
  RecordCalibrationDto, 
  IssueCertificateDto 
} from '@aiopsxpert/api-contracts';

export class CalibrationClient extends BaseApiClient {
  constructor(baseUrl: string) {
    super(baseUrl);
  }

  // --- Schedules ---

  async listSchedules(params?: { assetId?: string; status?: string }): Promise<CalibrationSchedule[]> {
    return this.get<CalibrationSchedule[]>('/calibration/schedules', { params });
  }

  async getSchedule(id: string): Promise<CalibrationSchedule> {
    return this.get<CalibrationSchedule>(`/calibration/schedules/${id}`);
  }

  async createSchedule(dto: CreateCalibrationScheduleDto): Promise<CalibrationSchedule> {
    return this.post<CalibrationSchedule>('/calibration/schedules', dto);
  }

  async updateSchedule(id: string, dto: UpdateCalibrationScheduleDto): Promise<CalibrationSchedule> {
    return this.patch<CalibrationSchedule>(`/calibration/schedules/${id}`, dto);
  }

  async deleteSchedule(id: string): Promise<void> {
    return this.delete<void>(`/calibration/schedules/${id}`);
  }

  // --- Records ---

  async listRecords(params?: { assetId?: string; scheduleId?: string }): Promise<CalibrationRecord[]> {
    return this.get<CalibrationRecord[]>('/calibration/records', { params });
  }

  async recordCalibration(dto: RecordCalibrationDto): Promise<CalibrationRecord> {
    return this.post<CalibrationRecord>('/calibration/records', dto);
  }

  // --- Certificates ---

  async listCertificates(params?: { assetId?: string }): Promise<CalibrationCertificate[]> {
    return this.get<CalibrationCertificate[]>('/calibration/certificates', { params });
  }

  async issueCertificate(dto: IssueCertificateDto): Promise<CalibrationCertificate> {
    return this.post<CalibrationCertificate>('/calibration/certificates', dto);
  }

  async getCertificate(id: string): Promise<CalibrationCertificate> {
    return this.get<CalibrationCertificate>(`/calibration/certificates/${id}`);
  }

  async downloadCertificatePdf(id: string): Promise<Blob> {
    return this.getBlob(`/calibration/certificates/${id}/pdf`);
  }

  // --- Dashboard ---

  async getDashboard(): Promise<CalibrationDashboard> {
    return this.get<CalibrationDashboard>('/calibration/dashboard');
  }
}
