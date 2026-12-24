-- CreateEnum
CREATE TYPE "TicketEventType" AS ENUM ('claimed', 'released', 'closed', 'reopened', 'added', 'removed', 'renamed', 'moved', 'priority', 'deleted');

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

-- CreateIndex
CREATE INDEX "TicketEvent_ticketId_createdAt_idx" ON "TicketEvent"("ticketId", "createdAt");

-- CreateIndex
CREATE INDEX "ArchivedMember_memberId_idx" ON "ArchivedMember"("memberId");

-- AddForeignKey
ALTER TABLE "TicketEvent" ADD CONSTRAINT "TicketEvent_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "GuildTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

