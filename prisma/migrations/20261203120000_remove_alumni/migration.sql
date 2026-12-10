
-- Convert existing alumni accounts to inactive before removing the enum value.
UPDATE "User"
SET "status" = 'inactive'
WHERE "status"::text = 'alumni';

-- Remove the old default before changing the enum type.
ALTER TABLE "User"
ALTER COLUMN "status" DROP DEFAULT;

-- Create the new enum without alumni.
CREATE TYPE "UserStatus_new" AS ENUM ('active', 'inactive', 'banned');

-- Convert the column to the new enum.
ALTER TABLE "User"
ALTER COLUMN "status" TYPE "UserStatus_new"
USING ("status"::text::"UserStatus_new");

-- Remove the old enum and rename the new one.
DROP TYPE "UserStatus";
ALTER TYPE "UserStatus_new" RENAME TO "UserStatus";

-- Restore the default value.
ALTER TABLE "User"
ALTER COLUMN "status" SET DEFAULT 'active';
