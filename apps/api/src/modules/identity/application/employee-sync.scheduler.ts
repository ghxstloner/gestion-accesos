import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { EmployeeSyncService } from './employee-sync.service';

const JOB_NAME = 'identity.flow_employee_sync';

/**
 * Registers the Flow (HR) employee sync when FLOW_SYNC_ENABLED=true.
 *
 * Nightly at 03:30 by default; FLOW_SYNC_CRON accepts any cron expression
 * (e.g. `0 *\/4 * * *` every 4 hours). Each run is a full pass because the
 * Flow API has no "updated since" filter.
 */
@Injectable()
export class EmployeeSyncScheduler implements OnModuleInit {
  private readonly logger = new Logger(EmployeeSyncScheduler.name);

  constructor(
    private readonly registry: SchedulerRegistry,
    private readonly syncService: EmployeeSyncService,
  ) {}

  onModuleInit(): void {
    if (!this.syncService.isScheduleEnabled()) return;
    if (!this.syncService.isConfigured()) {
      this.logger.warn(
        'FLOW_SYNC_ENABLED=true but FLOW_API_BASE_URL / FLOW_API_TOKEN are missing; employee sync job not scheduled',
      );
      return;
    }
    const cron = this.syncService.cron();
    let job: CronJob;
    try {
      job = CronJob.from({
        cronTime: cron,
        onTick: () => void this.runSafe(),
        start: false,
      });
    } catch (err) {
      this.logger.error(
        `Invalid FLOW_SYNC_CRON "${cron}": ${(err as Error).message}`,
      );
      return;
    }
    this.registry.addCronJob(JOB_NAME, job);
    job.start();
    this.logger.log(`Flow employee sync scheduled (${cron})`);
  }

  private async runSafe(): Promise<void> {
    try {
      await this.syncService.sync({ trigger: 'scheduled' });
    } catch (err) {
      this.logger.error(`Flow employee sync failed: ${(err as Error).message}`);
    }
  }
}
