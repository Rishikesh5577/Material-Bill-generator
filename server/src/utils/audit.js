import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({ entityType, entityId, projectId = null, action, summary, req, metadata = {} }) {
  try {
    await AuditLog.create({
      entityType,
      entityId,
      projectId,
      action,
      summary,
      actorName: req?.user?.name || 'Owner',
      metadata,
    });
  } catch {
    // Non-blocking audit logging
  }
}
