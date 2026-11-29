-- CreateEnum
CREATE TYPE "LifeEvent" AS ENUM ('new_baby', 'new_home', 'loss_of_parent', 'new_business', 'other');

-- CreateEnum
CREATE TYPE "Level" AS ENUM ('normal', 'sensitive', 'do_not_contact');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('new', 'approved', 'contacted', 'dismissed');

-- CreateEnum
CREATE TYPE "SearchStatus" AS ENUM ('running', 'done', 'failed');

-- CreateTable
CREATE TABLE "Search" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "keywords" TEXT[],
    "lifeEvent" "LifeEvent",
    "sinceDays" INTEGER NOT NULL,
    "status" "SearchStatus" NOT NULL DEFAULT 'running',
    "fetchedCount" INTEGER NOT NULL DEFAULT 0,
    "filteredCount" INTEGER NOT NULL DEFAULT 0,
    "leadCount" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Search_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "searchId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "postUri" TEXT NOT NULL,
    "postUrl" TEXT NOT NULL,
    "authorHandle" TEXT NOT NULL,
    "authorName" TEXT,
    "text" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "lifeEvent" "LifeEvent" NOT NULL,
    "score" INTEGER NOT NULL,
    "level" "Level" NOT NULL,
    "reason" TEXT NOT NULL,
    "suggestedMessage" TEXT,
    "finalMessage" TEXT,
    "status" "LeadStatus" NOT NULL DEFAULT 'new',
    "reviewedBy" UUID,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lead_searchId_idx" ON "Lead"("searchId");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_platform_postUri_key" ON "Lead"("platform", "postUri");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_searchId_fkey" FOREIGN KEY ("searchId") REFERENCES "Search"("id") ON DELETE CASCADE ON UPDATE CASCADE;
