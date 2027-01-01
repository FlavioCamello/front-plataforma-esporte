export interface EventAssistantMessage {
  role: 'user' | 'assistant';
  content: string;
  createdAtUtc: string;
}

export interface EventAssistantQuota {
  dayUsed: number;
  dayLimit: number;
  monthUsed: number;
  monthLimit: number;
}

export interface EventAssistantSession {
  id: string;
  eventId: string | null;
  canWrite: boolean;
  readOnlyReason: string | null;
  messages: EventAssistantMessage[];
  quota: EventAssistantQuota;
}

export interface EventAssistantTurn {
  session: EventAssistantSession;
  reply: string;
  eventChanged: boolean;
  eventId: string | null;
}

export interface EventAssistantTranscript {
  text: string;
}
