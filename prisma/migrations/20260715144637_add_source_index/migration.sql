-- CreateIndex
CREATE INDEX "approval_requests_workspace_id_source_type_source_id_idx" ON "approval_requests"("workspace_id", "source_type", "source_id");
