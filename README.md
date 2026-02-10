# Background Jobs Queue

Move non-critical work off the request path using BullMQ.

## Setup

```bash
docker-compose up -d
npm install
npm run prisma:generate
npm run prisma:migrate
npm run start:dev
```

## Why Async Jobs

### The Problem

Synchronous request handling blocks users:

```
User → POST /upload → [resize image] → [send email] → [update analytics] → Response
                      ↑ 2s          ↑ 1s            ↑ 0.5s
                      Total: 3.5 seconds waiting
```

### The Solution

Background jobs return fast, work happens later:

```
User → POST /upload → [enqueue jobs] → Response (50ms)
                      ↓
                      Queue → Worker → [resize] [email] [analytics]
```

## Queue vs Sync Tradeoff

### Use Queues When

✅ Work can happen later (emails, thumbnails, analytics)
✅ Failures shouldn't block user response
✅ Processing is slow (>100ms)
✅ Work can be retried safely
✅ Horizontal scaling needed

### Stay Synchronous When

❌ User needs immediate result (validation, calculation)
❌ Work is very fast (<10ms)
❌ Failures must be reported instantly
❌ Data must be consistent immediately

## Queue Model

### Named Queues

```typescript
'email'           // High volume, fast processing
'file-processing' // Low volume, slow processing
'audit-log'       // Very high volume, fastest processing
```

Each queue has independent:
- Concurrency limits
- Retry policies
- Priority settings

### Job Payloads

```typescript
{
  queueName: 'email',
  payload: {
    to: 'user@example.com',
    subject: 'Welcome',
    template: 'welcome'
  },
  deduplicationKey: 'email-welcome-user123' // Optional
}
```

## Idempotency

### Deduplication Keys

Prevents duplicate work when requests are retried:

```typescript
// First request
enqueue({ 
  queueName: 'email',
  payload: { to: 'user@example.com' },
  deduplicationKey: 'signup-email-user123'
});
// → Job enqueued

// Duplicate request (network retry)
enqueue({ 
  queueName: 'email',
  payload: { to: 'user@example.com' },
  deduplicationKey: 'signup-email-user123'
});
// → 409 Conflict (job already exists)
```

## Worker Scaling

### Concurrency Limits

```typescript
@Processor('email', { concurrency: 5 })        // 5 parallel jobs
@Processor('file-processing', { concurrency: 3 }) // 3 parallel jobs
@Processor('audit-log', { concurrency: 10 })   // 10 parallel jobs
```

### Horizontal Scaling

Run multiple worker processes:

```bash
# Terminal 1
npm run start:dev

# Terminal 2
npm run start:worker

# Terminal 3
npm run start:worker
```

All workers share same Redis queue. Scale by adding more processes.

## Failure Handling

### Automatic Retries

```typescript
{
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000  // 1s, 2s, 4s
  }
}
```

### Job Timeout

Long-running jobs automatically fail after timeout to prevent stuck workers.

### Failure Tracking

```typescript
{
  status: 'failed',
  error: 'SMTP connection refused',
  attempts: 3
}
```

## API Endpoints

### Enqueue Job

```bash
POST /jobs/enqueue
{
  "queueName": "email",
  "payload": {
    "to": "user@example.com",
    "subject": "Welcome"
  },
  "deduplicationKey": "optional-unique-key"
}
```

Response:
```json
{
  "id": "cm4abc123",
  "jobId": "1",
  "queueName": "email",
  "status": "pending",
  "attempts": 0,
  "createdAt": "2026-02-10T12:00:00Z"
}
```

### Check Status

```bash
GET /jobs/:id/status
```

Response:
```json
{
  "id": "cm4abc123",
  "jobId": "1",
  "status": "completed",
  "attempts": 1,
  "result": "{\"sent\":true}",
  "completedAt": "2026-02-10T12:00:01Z"
}
```

## Swagger Documentation

API documentation available at: `http://localhost:3000/api`

## Testing

```bash
npm test
```

Verifies:
- Job enqueued successfully
- Worker processes job
- Deduplication prevents duplicates
- Job status tracked correctly

## Failure Cases

### Redis Down

**Symptom**: Cannot enqueue jobs
**Impact**: New jobs rejected
**Solution**: Requests fail fast, Redis must be restored

### Worker Crashes

**Symptom**: Jobs stuck in processing
**Impact**: Jobs eventually timeout and retry
**Solution**: Restart worker, jobs resume

### Database Down

**Symptom**: Cannot track job status
**Impact**: Jobs still process but status not recorded
**Solution**: BullMQ continues working, DB tracking resumes when available

## Production Considerations

### Monitoring

Watch these metrics:
- Queue depth (jobs waiting)
- Processing rate (jobs/second)
- Failure rate
- Average processing time

### Alerts

Set up alerts for:
- Queue depth > 1000
- Failure rate > 10%
- No jobs processed in 5 minutes
- Worker memory > 80%

### Scaling Strategy

1. **Vertical**: Increase concurrency per queue
2. **Horizontal**: Add more worker processes
3. **Split**: Create specialized queues for heavy jobs

## Anti-Patterns

❌ **Don't** enqueue jobs that must succeed before response
❌ **Don't** use queues for sub-10ms work (overhead not worth it)
❌ **Don't** forget deduplication keys for idempotent operations
❌ **Don't** set infinite retries (use DLQ instead - see Week 9 Repo 2)
❌ **Don't** make jobs depend on each other (use workflow engine instead)

## Use Cases

### Email Sending (Mock)

```typescript
{ to: 'user@example.com', subject: 'Welcome', template: 'welcome' }
```

Processing time: ~1s
Concurrency: 5
Retries: 3

### File Post-Processing (Mock)

```typescript
{ fileId: 'file-123', action: 'thumbnail' }
```

Processing time: ~2s
Concurrency: 3
Retries: 3

### Audit Log Enrichment (Mock)

```typescript
{ event: 'user_login', userId: 'user-123' }
```

Processing time: ~500ms
Concurrency: 10
Retries: 3
