import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { JobController } from './job.controller';
import { JobService } from './job.service';
import { JobRepository } from './job.repository';
import { EmailProcessor, FileProcessor, AuditProcessor } from '../workers/job.processor';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: 'email' },
      { name: 'file-processing' },
      { name: 'audit-log' },
    ),
  ],
  controllers: [JobController],
  providers: [
    JobService,
    JobRepository,
    EmailProcessor,
    FileProcessor,
    AuditProcessor,
  ],
})
export class JobModule {}
