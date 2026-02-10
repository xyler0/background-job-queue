import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { JobRepository } from './job.repository';
import { EnqueueJobDto, JobStatusDto } from './dto/job.dto';

@Injectable()
export class JobService {
  constructor(
    @InjectQueue('email') private emailQueue: Queue,
    @InjectQueue('file-processing') private fileQueue: Queue,
    @InjectQueue('audit-log') private auditQueue: Queue,
    private jobRepo: JobRepository,
  ) {}

  async enqueueJob(dto: EnqueueJobDto): Promise<JobStatusDto> {
    // Check for duplicate
    if (dto.deduplicationKey) {
      const existing = await this.jobRepo.findByDeduplicationKey(dto.deduplicationKey);
      if (existing) {
        throw new ConflictException('Job with this deduplication key already exists');
      }
    }

    // Select queue
    const queue = this.getQueue(dto.queueName);

    const jobId = randomUUID();

    // Track in database before enqueuing to avoid worker race
    const dbJob = await this.jobRepo.create({
      queueName: dto.queueName,
      jobId,
      deduplicationKey: dto.deduplicationKey,
      payload: JSON.stringify(dto.payload),
    });

    try {
      await queue.add(dto.queueName, dto.payload, {
        jobId,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: false,
        removeOnFail: false,
      });
    } catch (error) {
      await this.jobRepo.deleteById(dbJob.id);
      throw error;
    }

    return this.mapToDto(dbJob);
  }

  async getJobStatus(id: string): Promise<JobStatusDto> {
    const job = await this.jobRepo.findById(id);
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    return this.mapToDto(job);
  }

  private getQueue(queueName: string): Queue {
    switch (queueName) {
      case 'email':
        return this.emailQueue;
      case 'file-processing':
        return this.fileQueue;
      case 'audit-log':
        return this.auditQueue;
      default:
        throw new Error(`Unknown queue: ${queueName}`);
    }
  }

  private mapToDto(job: any): JobStatusDto {
    return {
      id: job.id,
      queueName: job.queueName,
      jobId: job.jobId,
      status: job.status,
      attempts: job.attempts,
      result: job.result,
      error: job.error,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
    };
  }
}
