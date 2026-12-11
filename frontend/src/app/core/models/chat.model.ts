export type ChatPeriodPreset = 'THIS_MONTH' | 'LAST_MONTH' | 'LAST_3_MONTHS';

export interface ChatRequest {
  message: string;
  fromDate?: string;
  toDate?: string;
}

export interface ChatResponse {
  reply: string;
  fromDate: string;
  toDate: string;
  dataEmpty: boolean;
  provider: string;
  generatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  periodLabel?: string;
  dataEmpty?: boolean;
  provider?: string;
}

export interface QuickPromptItem {
  id: string;
  icon: string;
  label: string;
  description: string;
  prompt: string;
}
