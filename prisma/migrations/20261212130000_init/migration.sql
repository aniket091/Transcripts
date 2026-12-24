-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TicketEventType" AS ENUM ('claimed', 'released', 'closed', 'reopened', 'added', 'removed', 'renamed', 'moved', 'priority', 'deleted');

-- CreateEnum
CREATE TYPE "TicketPriority" AS ENUM ('low', 'medium', 'high', 'none');

-- CreateTable
CREATE TABLE "GuildTicketCat" (
    "id" SERIAL NOT NULL,
    "bot" VARCHAR(32) NOT NULL,
    "sourceId" INTEGER NOT NULL,
    "guildId" VARCHAR(32) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "supportRoles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuildTicketCat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatQuestion" (
    "id" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "options" JSONB[] DEFAULT ARRAY[]::JSONB[],

    CONSTRAINT "CatQuestion_pkey" PRIMARY KEY ("categoryId","id")
);

-- CreateTable
CREATE TABLE "GuildTicket" (
    "id" TEXT NOT NULL,
    "bot" VARCHAR(32) NOT NULL,
    "guildId" VARCHAR(32) NOT NULL,
    "categoryId" INTEGER,
    "number" INTEGER NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "customName" VARCHAR(100),
    "staffThreadId" VARCHAR(32),
    "open" BOOLEAN NOT NULL DEFAULT true,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "priority" "TicketPriority" NOT NULL DEFAULT 'none',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdById" VARCHAR(32) NOT NULL,
    "claimedById" VARCHAR(32),
    "closedById" VARCHAR(32),
    "firstResponseAt" TIMESTAMP(3),
    "lastResponseAt" TIMESTAMP(3),
    "ticketTopic" TEXT,
    "closeReason" TEXT,
    "formAnswers" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addedMembers" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "GuildTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TicketEvent" (
    "id" SERIAL NOT NULL,
    "ticketId" TEXT NOT NULL,
    "type" "TicketEventType" NOT NULL,
    "userId" VARCHAR(32),
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArchivedMessage" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "authorId" VARCHAR(32) NOT NULL,
    "edited" BOOLEAN NOT NULL DEFAULT false,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "forward" BOOLEAN NOT NULL DEFAULT false,
    "flags" INTEGER NOT NULL DEFAULT 0,
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "attachments" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "reactions" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "embeds" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "components" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "type" INTEGER NOT NULL DEFAULT 0,
    "stickers" JSONB[] DEFAULT ARRAY[]::JSONB[],
    "poll" JSONB,
    "interaction" JSONB,
    "threadId" VARCHAR(32),
    "isNote" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArchivedMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArchivedMember" (
    "memberId" VARCHAR(32) NOT NULL,
    "ticketId" TEXT NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "displayName" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bot" BOOLEAN NOT NULL DEFAULT false,
    "avatar" TEXT,
    "roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hoistRoleId" TEXT,

    CONSTRAINT "ArchivedMember_pkey" PRIMARY KEY ("ticketId","memberId")
);

-- CreateTable
CREATE TABLE "ArchivedRole" (
    "roleId" VARCHAR(32) NOT NULL,
    "ticketId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "hexColor" VARCHAR(7) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ArchivedRole_pkey" PRIMARY KEY ("ticketId","roleId")
);

-- CreateIndex
CREATE INDEX "GuildTicketCat_guildId_idx" ON "GuildTicketCat"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "GuildTicketCat_bot_sourceId_key" ON "GuildTicketCat"("bot", "sourceId");

-- CreateIndex
CREATE INDEX "GuildTicket_guildId_createdAt_idx" ON "GuildTicket"("guildId", "createdAt");

-- CreateIndex
CREATE INDEX "GuildTicket_bot_idx" ON "GuildTicket"("bot");

-- CreateIndex
CREATE INDEX "TicketEvent_ticketId_createdAt_idx" ON "TicketEvent"("ticketId", "createdAt");

-- CreateIndex
CREATE INDEX "ArchivedMessage_ticketId_createdAt_idx" ON "ArchivedMessage"("ticketId", "createdAt");

-- CreateIndex
CREATE INDEX "ArchivedMessage_ticketId_updatedAt_idx" ON "ArchivedMessage"("ticketId", "updatedAt");

-- CreateIndex
CREATE INDEX "ArchivedMember_memberId_idx" ON "ArchivedMember"("memberId");

-- AddForeignKey
ALTER TABLE "CatQuestion" ADD CONSTRAINT "CatQuestion_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "GuildTicketCat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuildTicket" ADD CONSTRAINT "GuildTicket_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "GuildTicketCat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketEvent" ADD CONSTRAINT "TicketEvent_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "GuildTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchivedMessage" ADD CONSTRAINT "ArchivedMessage_ticketId_authorId_fkey" FOREIGN KEY ("ticketId", "authorId") REFERENCES "ArchivedMember"("ticketId", "memberId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchivedMessage" ADD CONSTRAINT "ArchivedMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "GuildTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchivedMember" ADD CONSTRAINT "ArchivedMember_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "GuildTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchivedMember" ADD CONSTRAINT "ArchivedMember_ticketId_hoistRoleId_fkey" FOREIGN KEY ("ticketId", "hoistRoleId") REFERENCES "ArchivedRole"("ticketId", "roleId") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchivedRole" ADD CONSTRAINT "ArchivedRole_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "GuildTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

