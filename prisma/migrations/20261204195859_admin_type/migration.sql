-- CreateEnum
CREATE TYPE "AdminType" AS ENUM ('department', 'hr');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "adminType" "AdminType";
