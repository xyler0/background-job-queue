import { Controller, Post, Get, Body, Param, ValidationPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JobService } from './job.service';
import { EnqueueJobDto, JobStatusDto } from './dto/job.dto';

@ApiTags('jobs')
@Controller('jobs')
export class JobController {
  constructor(private jobService: JobService) {}

  @Post('enqueue')
  @ApiOperation({ summary: 'Enqueue a background job' })
  @ApiResponse({ status: 201, description: 'Job enqueued', type: JobStatusDto })
  @ApiResponse({ status: 409, description: 'Duplicate job' })
  async enqueue(@Body(ValidationPipe) dto: EnqueueJobDto): Promise<JobStatusDto> {
    return this.jobService.enqueueJob(dto);
  }

  @Get(':id/status')
  @ApiOperation({ summary: 'Get job status' })
  @ApiResponse({ status: 200, description: 'Job status', type: JobStatusDto })
  @ApiResponse({ status: 404, description: 'Job not found' })
  async getStatus(@Param('id') id: string): Promise<JobStatusDto> {
    return this.jobService.getJobStatus(id);
  }
}
