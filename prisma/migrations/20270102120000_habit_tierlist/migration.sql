-- AlterTable
-- Personal S-to-F tierlist ranking of all built-in Mind, Heart, Body, Skills,
-- and Close practices (lib/tierlist.ts). Null leaves every habit in Unset.
ALTER TABLE "User" ADD COLUMN "habitTierlist" JSONB;
