-- CreateTable
CREATE TABLE "jobs" (
    "id" TEXT NOT NULL,
    "queue_name" TEXT NOT NULL,
    "job_id" TEXT NOT NULL,
    "deduplication_key" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "payload" TEXT NOT NULL,
    "result" TEXT,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "jobs_job_id_key" ON "jobs"("job_id");
CREATE INDEX "jobs_queue_name_idx" ON "jobs"("queue_name");
CREATE INDEX "jobs_status_idx" ON "jobs"("status");
CREATE INDEX "jobs_deduplication_key_idx" ON "jobs"("deduplication_key");
