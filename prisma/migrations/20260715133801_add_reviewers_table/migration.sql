/*
  Warnings:

  - You are about to drop the column `reviewer_user_ids` on the `approval_requests` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "approval_requests" DROP COLUMN "reviewer_user_ids";

-- CreateTable
CREATE TABLE "approval_reviewers" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_reviewers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "approval_reviewers_request_id_idx" ON "approval_reviewers"("request_id");

-- CreateIndex
CREATE INDEX "approval_reviewers_user_id_idx" ON "approval_reviewers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "approval_reviewers_request_id_user_id_key" ON "approval_reviewers"("request_id", "user_id");

-- AddForeignKey
ALTER TABLE "approval_reviewers" ADD CONSTRAINT "approval_reviewers_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "approval_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
