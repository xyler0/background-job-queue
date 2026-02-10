import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Background Jobs (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }));
    
    prisma = moduleFixture.get<PrismaService>(PrismaService);

    await app.init();
  });

  afterAll(async () => {
    await prisma.job.deleteMany({});
    await app.close();
  });

  beforeEach(async () => {
  if (expect.getState().currentTestName?.includes('Worker')) return;
  await prisma.job.deleteMany({});
});


  describe('POST /jobs/enqueue', () => {
    it('should enqueue email job', async () => {
      const res = await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send({
          queueName: 'email',
          payload: {
            to: 'test@example.com',
            subject: 'Test Email',
          },
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('jobId');
      expect(res.body.queueName).toBe('email');
      expect(res.body.status).toBe('pending');
    });

    it('should enqueue file processing job', async () => {
      const res = await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send({
          queueName: 'file-processing',
          payload: {
            fileId: 'file-123',
            action: 'thumbnail',
          },
        })
        .expect(201);

      expect(res.body.queueName).toBe('file-processing');
    });

    it('should enqueue audit log job', async () => {
      const res = await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send({
          queueName: 'audit-log',
          payload: {
            event: 'user_login',
            userId: 'user-123',
          },
        })
        .expect(201);

      expect(res.body.queueName).toBe('audit-log');
    });

    it('should prevent duplicate jobs with same deduplication key', async () => {
      const payload = {
        queueName: 'email',
        payload: { to: 'test@example.com' },
        deduplicationKey: 'unique-key-123',
      };

      await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send(payload)
        .expect(201);

      await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send(payload)
        .expect(409);
    });

    it('should reject invalid queue name', async () => {
      await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send({
          queueName: '',
          payload: {},
        })
        .expect(400);
    });
  });

  describe('GET /jobs/:id/status', () => {
    it('should return job status', async () => {
      const enqueueRes = await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send({
          queueName: 'email',
          payload: { to: 'test@example.com' },
        });

      const jobId = enqueueRes.body.id;

      const statusRes = await request(app.getHttpServer())
        .get(`/jobs/${jobId}/status`)
        .expect(200);

      expect(statusRes.body.id).toBe(jobId);
      expect(statusRes.body).toHaveProperty('status');
      expect(statusRes.body).toHaveProperty('attempts');
    });

    it('should return 404 for non-existent job', async () => {
      await request(app.getHttpServer())
        .get('/jobs/non-existent-id/status')
        .expect(404);
    });
  });

  describe('Worker Processing', () => {
    it('should track job attempts', async () => {
      const res = await request(app.getHttpServer())
        .post('/jobs/enqueue')
        .send({
          queueName: 'email',
          payload: { to: 'test@example.com' },
        });

      const jobId = res.body.id;

      // Wait for worker to process
      await new Promise(resolve => setTimeout(resolve, 2000));

      const job = await prisma.job.findUnique({ where: { id: jobId } });
      expect(job?.attempts).toBeGreaterThan(0);
    });
  });
});
