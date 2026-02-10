import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Job } from '../../generated/prisma/client';

export interface CreateJobData {
  queueName: string;
  jobId: string;
  deduplicationKey?: string;
  payload: string;
}

@Injectable()
export class JobRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateJobData): Promise<Job> {
    return this.prisma.job.create({ data });
  }

  async findById(id: string): Promise<Job | null> {
    return this.prisma.job.findUnique({ where: { id } });
  }

  async findByJobId(jobId: string): Promise<Job | null> {
    return this.prisma.job.findUnique({ where: { jobId } });
  }

  async findByDeduplicationKey(deduplicationKey: string): Promise<Job | null> {
    return this.prisma.job.findFirst({ where: { deduplicationKey } });
  }

  async deleteById(id: string): Promise<void> {
    await this.prisma.job.delete({ where: { id } });
  }

  async updateStatus(id: string, status: string, result?: string, error?: string): Promise<Job> {
    return this.prisma.job.update({
      where: { id },
      data: {
        status,
        result,
        error,
        completedAt: status === 'completed' || status === 'failed' ? new Date() : undefined,
      },
    });
  }

  async incrementAttempts(id: string): Promise<Job> {
    return this.prisma.job.update({
      where: { id },
      data: { attempts: { increment: 1 } },
    });
  }
}
