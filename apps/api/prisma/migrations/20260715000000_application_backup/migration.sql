-- AlterEnum ApplicationStatus
ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'CONFIRMED_BACKUP';

-- AlterEnum NotificationType
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'EVENT_BACKUP_CONFIRMED';
