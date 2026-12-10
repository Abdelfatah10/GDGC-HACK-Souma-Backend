/*
  Warnings:

  - The values [logout] on the enum `ActionType` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `memberId` on the `EmailJob` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[name]` on the table `Badge` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ActionType_new" AS ENUM ('create', 'update', 'delete', 'accept', 'ban', 'unban', 'activate', 'deactivate', 'register', 'login', 'verifyEmail', 'resendVerificationEmail', 'forgotPassword', 'resetPassword', 'changePassword', 'sent', 'failed', 'bulkAction');
ALTER TABLE "Log" ALTER COLUMN "action" TYPE "ActionType_new" USING ("action"::text::"ActionType_new");
ALTER TYPE "ActionType" RENAME TO "ActionType_old";
ALTER TYPE "ActionType_new" RENAME TO "ActionType";
DROP TYPE "public"."ActionType_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "Announcement" DROP CONSTRAINT "Announcement_departmentId_fkey";

-- DropForeignKey
ALTER TABLE "Announcement" DROP CONSTRAINT "Announcement_memberId_fkey";

-- DropForeignKey
ALTER TABLE "EmailJob" DROP CONSTRAINT "EmailJob_memberId_fkey";

-- DropIndex
DROP INDEX "Log_action_idx";

-- DropIndex
DROP INDEX "Log_userId_idx";

-- AlterTable
ALTER TABLE "EmailJob" DROP COLUMN "memberId",
ADD COLUMN     "userId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Badge_name_key" ON "Badge"("name");

-- CreateIndex
CREATE INDEX "Log_userId_createdAt_idx" ON "Log"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Log_resourceType_createdAt_idx" ON "Log"("resourceType", "createdAt");

-- CreateIndex
CREATE INDEX "Log_action_createdAt_idx" ON "Log"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
