import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChatSessionService } from './chat-session.service';

describe('ChatSessionService', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.resetTestingModule();
  });

  it('should initialize with default THIS_MONTH period and empty messages', () => {
    const service = TestBed.inject(ChatSessionService);

    expect(service.messages()).toEqual([]);
    expect(service.selectedPeriod()).toBe('THIS_MONTH');
    expect(service.isWidgetOpen()).toBe(false);
  });

  it('should append messages and persist to sessionStorage', () => {
    const service = TestBed.inject(ChatSessionService);

    const created = service.appendMessage({
      role: 'user',
      content: 'Tóm tắt chi tiêu tháng này',
      timestamp: '19:00',
      periodLabel: 'Tháng này',
    });

    expect(created.id).toContain('user-');
    expect(service.messages().length).toBe(1);
    const saved = sessionStorage.getItem('wealthwise_ai_chat_session_v1');
    expect(saved).toContain('Tóm tắt chi tiêu tháng này');
  });

  it('should restore persisted messages and period on initialization', () => {
    sessionStorage.setItem(
      'wealthwise_ai_chat_session_v1',
      JSON.stringify({
        messages: [
          { id: 'user-1', role: 'user', content: 'Câu hỏi cũ', timestamp: '18:00' },
        ],
        selectedPeriod: 'LAST_MONTH',
        customFromDate: '2026-11-01',
        customToDate: '2026-11-30',
      }),
    );

    const service = TestBed.inject(ChatSessionService);

    expect(service.messages().length).toBe(1);
    expect(service.messages()[0].content).toBe('Câu hỏi cũ');
    expect(service.selectedPeriod()).toBe('LAST_MONTH');
    expect(service.customFromDate()).toBe('2026-11-01');
    expect(service.customToDate()).toBe('2026-11-30');
  });

  it('should keep at most 40 latest messages when persisting to sessionStorage', () => {
    const service = TestBed.inject(ChatSessionService);

    for (let i = 1; i <= 45; i += 1) {
      service.appendMessage({
        role: 'user',
        content: `Tin nhắn ${i}`,
        timestamp: '19:00',
      });
    }

    const parsed = JSON.parse(sessionStorage.getItem('wealthwise_ai_chat_session_v1') ?? '{}');
    expect(parsed.messages.length).toBe(40);
    expect(parsed.messages[0].content).toBe('Tin nhắn 6');
    expect(parsed.messages[39].content).toBe('Tin nhắn 45');
  });

  it('should open, close, and toggle floating widget state', () => {
    const service = TestBed.inject(ChatSessionService);

    service.openWidget();
    expect(service.isWidgetOpen()).toBe(true);

    service.toggleWidget();
    expect(service.isWidgetOpen()).toBe(false);

    service.toggleWidget();
    expect(service.isWidgetOpen()).toBe(true);

    service.closeWidget();
    expect(service.isWidgetOpen()).toBe(false);
  });

  it('should clear session state and remove sessionStorage on logout', () => {
    const service = TestBed.inject(ChatSessionService);
    service.setPeriod('LAST_3_MONTHS');
    service.openWidget();
    service.appendMessage({ role: 'user', content: 'Dữ liệu user A', timestamp: '19:05' });

    service.clearSession();

    expect(service.messages()).toEqual([]);
    expect(service.selectedPeriod()).toBe('THIS_MONTH');
    expect(service.isWidgetOpen()).toBe(false);
    expect(sessionStorage.getItem('wealthwise_ai_chat_session_v1')).toBeNull();
  });
});
