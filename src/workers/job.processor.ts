import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JobRepository } from '../jobs/job.repository';

@Injectable()
@Processor('email', { concurrency: 5 })
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private jobRepo: JobRepository) {
    super();
  }

  async process(job: Job): Promise<any> {
    this.logger.log(`Processing email job ${job.id}`);
    
    // Find database record
    const dbJob = await this.jobRepo.findByJobId(job.id!);
    if (dbJob) {
      await this.jobRepo.incrementAttempts(dbJob.id);
    }

    // Mock email sending
    const { to, subject } = job.data;
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const result = { sent: true, to, subject, timestamp: new Date() };
    
    if (dbJob) {
      await this.jobRepo.updateStatus(dbJob.id, 'completed', JSON.stringify(result));
    }

    this.logger.log(`Email sent to ${to}`);
    return result;
  }

  async onFailed(job: Job, error: Error): Promise<void> {
    this.logger.error(`Email job ${job.id} failed: ${error.message}`);
    
    const dbJob = await this.jobRepo.findByJobId(job.id!);
    if (dbJob) {
      await this.jobRepo.updateStatus(dbJob.id, 'failed', undefined, error.message);
    }
  }
}

@Injectable()
@Processor('file-processing', { concurrency: 3 })
export class FileProcessor extends WorkerHost {
  private readonly logger = new Logger(FileProcessor.name);

  constructor(private jobRepo: JobRepository) {
    super();
  }

  async process(job: Job): Promise<any> {
    this.logger.log(`Processing file job ${job.id}`);
    
    const dbJob = await this.jobRepo.findByJobId(job.id!);
    if (dbJob) {
      await this.jobRepo.incrementAttempts(dbJob.id);
    }

    // Mock file processing
    const { fileId, action } = job.data;
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const result = { processed: true, fileId, action, timestamp: new Date() };
    
    if (dbJob) {
      await this.jobRepo.updateStatus(dbJob.id, 'completed', JSON.stringify(result));
    }

    this.logger.log(`File ${fileId} processed: ${action}`);
    return result;
  }

  async onFailed(job: Job, error: Error): Promise<void> {
    this.logger.error(`File job ${job.id} failed: ${error.message}`);
    
    const dbJob = await this.jobRepo.findByJobId(job.id!);
    if (dbJob) {
      await this.jobRepo.updateStatus(dbJob.id, 'failed', undefined, error.message);
    }
  }
}

@Injectable()
@Processor('audit-log', { concurrency: 10 })
export class AuditProcessor extends WorkerHost {
  private readonly logger = new Logger(AuditProcessor.name);

  constructor(private jobRepo: JobRepository) {
    super();
  }

  async process(job: Job): Promise<any> {
    this.logger.log(`Processing audit log ${job.id}`);
    
    const dbJob = await this.jobRepo.findByJobId(job.id!);
    if (dbJob) {
      await this.jobRepo.incrementAttempts(dbJob.id);
    }

    // Mock audit log enrichment
    const { event, userId } = job.data;
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const result = { logged: true, event, userId, enriched: true, timestamp: new Date() };
    
    if (dbJob) {
      await this.jobRepo.updateStatus(dbJob.id, 'completed', JSON.stringify(result));
    }

    this.logger.log(`Audit log enriched for user ${userId}`);
    return result;
  }

  async onFailed(job: Job, error: Error): Promise<void> {
    this.logger.error(`Audit job ${job.id} failed: ${error.message}`);
    
    const dbJob = await this.jobRepo.findByJobId(job.id!);
    if (dbJob) {
      await this.jobRepo.updateStatus(dbJob.id, 'failed', undefined, error.message);
    }
  }
}
