/*
  Warnings:

  - The values [reject] on the enum `ActionType` will be removed. If these variants are still used in the database, this will fail.
  - Made the column `description` on table `Badge` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `activity` to the `PointHistory` table without a default value. This is not possible if the table is not empty.
  - Added the required column `category` to the `PointHistory` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "ActionType_new" AS ENUM ('create', 'update', 'delete', 'accept', 'ban', 'unban', 'activate', 'deactivate', 'register', 'login', 'logout', 'verifyEmail', 'resendVerificationEmail', 'forgotPassword', 'resetPassword', 'changePassword', 'sent', 'failed', 'bulkAction');
ALTER TABLE "Log" ALTER COLUMN "action" TYPE "ActionType_new" USING ("action"::text::"ActionType_new");
ALTER TYPE "ActionType" RENAME TO "ActionType_old";
ALTER TYPE "ActionType_new" RENAME TO "ActionType";
DROP TYPE "public"."ActionType_old";
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ResourceType" ADD VALUE 'memberSkill';
ALTER TYPE "ResourceType" ADD VALUE 'memberBadge';
ALTER TYPE "ResourceType" ADD VALUE 'announcementRead';
ALTER TYPE "ResourceType" ADD VALUE 'notification';
ALTER TYPE "ResourceType" ADD VALUE 'emailJob';

-- AlterTable
ALTER TABLE "Badge" ALTER COLUMN "description" SET NOT NULL;

-- AlterTable
ALTER TABLE "PointHistory" ADD COLUMN     "activity" TEXT NOT NULL,
ADD COLUMN     "category" TEXT NOT NULL;
