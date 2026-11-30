/*
  Warnings:

  - Added the required column `authorId` to the `Lead` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "authorId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Search" ADD COLUMN     "judgedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sentToAiCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "unreadableCount" INTEGER NOT NULL DEFAULT 0;
