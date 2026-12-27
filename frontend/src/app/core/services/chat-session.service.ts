import { Injectable, signal } from '@angular/core';
import { ChatMessage, ChatPeriodPreset } from '../models/chat.model';

const CHAT_SESSION_STORAGE_KEY = 'wealthwise_ai_chat_session_v1';

interface PersistedChatSession {
  messages: ChatMessage[];
  selectedPeriod: ChatPeriodPreset;
  customFromDate: string;
  customToDate: string;
}

@Injectable({ providedIn: 'root' })
export class ChatSessionService {
  private readonly defaultRange = this.createDefaultCustomRange();

  readonly messages = signal<ChatMessage[]>([]);
  readonly selectedPeriod = signal<ChatPeriodPreset>('THIS_MONTH');
  readonly customFromDate = signal<string>(this.defaultRange.from);
  readonly customToDate = signal<string>(this.defaultRange.to);
  readonly isWidgetOpen = signal<boolean>(false);

  private messageCounter = 0;

  constructor() {
    this.restoreSession();
  }

  openWidget(): void {
    this.isWidgetOpen.set(true);
  }

  closeWidget(): void {
    this.isWidgetOpen.set(false);
  }

  toggleWidget(): void {
    this.isWidgetOpen.update((open) => !open);
  }

  appendMessage(message: Omit<ChatMessage, 'id'>): ChatMessage {
    const created: ChatMessage = {
      ...message,
      id: this.nextId(message.role),
    };
    this.messages.update((current) => [...current, created]);
    this.persistSession();
    return created;
  }

  setPeriod(period: ChatPeriodPreset): void {
    this.selectedPeriod.set(period);
    this.persistSession();
  }

  setCustomDateRange(fromDate: string, toDate: string): void {
    this.customFromDate.set(fromDate);
    this.customToDate.set(toDate);
    this.persistSession();
  }

  clearMessages(): void {
    this.messages.set([]);
    this.persistSession();
  }

  clearSession(): void {
    this.messages.set([]);
    this.selectedPeriod.set('THIS_MONTH');
    const defaults = this.createDefaultCustomRange();
    this.customFromDate.set(defaults.from);
    this.customToDate.set(defaults.to);
    this.isWidgetOpen.set(false);
    this.removePersistedSession();
  }

  private nextId(prefix: string): string {
    this.messageCounter += 1;
    return `${prefix}-${Date.now()}-${this.messageCounter}`;
  }

  private restoreSession(): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      const raw = sessionStorage.getItem(CHAT_SESSION_STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<PersistedChatSession>;
      if (Array.isArray(parsed.messages)) {
        this.messages.set(parsed.messages);
        this.messageCounter = parsed.messages.length;
      }
      if (
        parsed.selectedPeriod === 'THIS_MONTH' ||
        parsed.selectedPeriod === 'LAST_MONTH' ||
        parsed.selectedPeriod === 'LAST_3_MONTHS' ||
        parsed.selectedPeriod === 'CUSTOM'
      ) {
        this.selectedPeriod.set(parsed.selectedPeriod);
      }
      if (typeof parsed.customFromDate === 'string' && parsed.customFromDate) {
        this.customFromDate.set(parsed.customFromDate);
      }
      if (typeof parsed.customToDate === 'string' && parsed.customToDate) {
        this.customToDate.set(parsed.customToDate);
      }
    } catch {
      this.removePersistedSession();
    }
  }

  private persistSession(): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      const payload: PersistedChatSession = {
        messages: this.messages().slice(-40),
        selectedPeriod: this.selectedPeriod(),
        customFromDate: this.customFromDate(),
        customToDate: this.customToDate(),
      };
      sessionStorage.setItem(CHAT_SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Bỏ qua lỗi quota hoặc private mode của trình duyệt
    }
  }

  private removePersistedSession(): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      sessionStorage.removeItem(CHAT_SESSION_STORAGE_KEY);
    } catch {
      // Bỏ qua
    }
  }

  private createDefaultCustomRange(): { from: string; to: string } {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const pad = (value: number) => String(value).padStart(2, '0');
    const formatDate = (date: Date) =>
      `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return {
      from: formatDate(start),
      to: formatDate(now),
    };
  }
}
