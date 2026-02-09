import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsObject } from 'class-validator';

export class EnqueueJobDto {
  @ApiProperty({ description: 'Name of the queue', example: 'email' })
  @IsString()
  @IsNotEmpty()
  queueName!: string;

  @ApiProperty({ description: 'Job payload', example: { to: 'user@example.com', subject: 'Welcome' } })
  @IsObject()
  @IsNotEmpty()
  payload!: Record<string, any>;

  @ApiProperty({ description: 'Deduplication key for idempotency', required: false })
  @IsString()
  @IsOptional()
  deduplicationKey?: string;
}

export class JobStatusDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  queueName!: string;

  @ApiProperty()
  jobId!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  attempts!: number;

  @ApiProperty({ required: false })
  result?: string;

  @ApiProperty({ required: false })
  error?: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ required: false })
  completedAt?: Date;
}
