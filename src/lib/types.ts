export interface GuildDTO {
  id: string;
  name: string;
  icon: string | null;
}

export interface BotDTO {
  id: string;
  name: string;
  avatar: string | null;
}

export interface CategoryDTO {
  id: number;
  bot: string;
  name: string;
}

export type Priority = 'low' | 'medium' | 'high' | 'none';

export interface TicketListItem {
  id: string;
  bot: string;
  name: string;
  customName: string | null;
  number: number;
  open: boolean;
  deleted: boolean;
  priority: Priority;
  categoryId: number | null;
  createdAt: string;
  createdById: string;
  claimedById: string | null;
}

export interface FormAnswer {
  id: number;
  question: string;
  questionStyle: string;
  answer?: string | null;
  selectedOptions?: string[];
  labels?: string[];
}

export type TicketEventType =
  | 'claimed'
  | 'released'
  | 'closed'
  | 'reopened'
  | 'added'
  | 'removed'
  | 'renamed'
  | 'moved'
  | 'priority'
  | 'deleted';

export interface TicketEventDTO {
  id: number;
  type: TicketEventType;
  userId: string | null;
  detail: string | null;
  createdAt: string;
}

export interface TicketDTO extends TicketListItem {
  events: TicketEventDTO[];
  guildId: string;
  claimedAt: string | null;
  closedById: string | null;
  closedAt: string | null;
  closeReason: string | null;
  topic: string | null;
  firstResponseAt: string | null;
  formAnswers: FormAnswer[];
  addedMembers: string[];
  updatedAt: string;
}

export interface MemberDTO {
  id: string;
  username: string;
  displayName: string;
  bot: boolean;
  avatar: string | null;
  color: string | null;
  roles: string[];
  createdAt: string;
}

export interface RoleDTO {
  id: string;
  name: string;
  color: string | null;
}

export interface AttachmentDTO {
  id: string;
  name: string;
  contentType: string | null;
  size: number | null;
  width: number | null;
  height: number | null;
  url: string;
  saved: boolean;
  description: string | null;
  duration: number | null;
  waveform: string | null;
}

export interface ReactionDTO {
  emoji: string;
  name: string | null;
  animated: boolean;
  users: string[];
}

export interface StickerDTO {
  id: string;
  name: string;
  format: number;
}

export interface PollDTO {
  question: string;
  answers: {
    id: number;
    text: string;
    emoji: { id: string | null; name: string | null; animated: boolean } | null;
    votes: number;
  }[];
  multiselect: boolean;
  expiresAt: string | null;
  finalized: boolean;
}

interface InteractionDTO {
  userId: string;
  type: number | null;
  name: string | null;
}

export interface MessageDTO {
  id: string;
  authorId: string;
  content: string;
  history: string[];
  attachments: AttachmentDTO[];
  embeds: unknown[];
  components: unknown[];
  reactions: ReactionDTO[];
  reference: string | null;
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  forward: boolean;
  type: number;
  flags: number;
  stickers: StickerDTO[];
  poll: PollDTO | null;
  interaction: InteractionDTO | null;
  createdAt: string;
  updatedAt: string;
}
