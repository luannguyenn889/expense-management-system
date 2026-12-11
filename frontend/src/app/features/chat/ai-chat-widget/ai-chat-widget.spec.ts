import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatSessionService } from '../../../core/services/chat-session.service';
import { ChatService } from '../../../core/services/chat.service';
import { AiChatWidget } from './ai-chat-widget';

describe('AiChatWidget', () => {
  beforeEach(() => {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  });

  it('should render floating "Hỏi trợ lý AI" pill button and toggle drawer', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi.fn().mockReturnValue(
        of({
          userId: 1,
          fromDate: null,
          toDate: null,
          totalIncome: 0,
          totalExpense: 0,
          netBalance: 0,
          totalWalletBalance: 0,
          transactionCount: 0,
          categoryBreakdown: [],
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [AiChatWidget],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatWidget);
    fixture.detectChanges();

    const fabButton = fixture.nativeElement.querySelector('.ai-fab-pill') as HTMLButtonElement;
    expect(fabButton).not.toBeNull();
    expect(fabButton.textContent).toContain('Hỏi trợ lý AI');
    expect(fixture.nativeElement.querySelector('.ai-widget-panel')).toBeNull();

    fabButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ai-widget-panel')).not.toBeNull();
    expect(fabButton.getAttribute('aria-expanded')).toBe('true');

    const closeButton = fixture.nativeElement.querySelector(
      '.widget-header-actions button[aria-label="Đóng trợ lý AI"]',
    ) as HTMLButtonElement;
    closeButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ai-widget-panel')).toBeNull();
  });

  it('should expand widget to /assistant route when clicking expand button', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi.fn().mockReturnValue(
        of({
          userId: 1,
          fromDate: null,
          toDate: null,
          totalIncome: 0,
          totalExpense: 0,
          netBalance: 0,
          totalWalletBalance: 0,
          transactionCount: 0,
          categoryBreakdown: [],
        }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [AiChatWidget],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const session = TestBed.inject(ChatSessionService);
    session.openWidget();

    const fixture = TestBed.createComponent(AiChatWidget);
    fixture.detectChanges();

    const expandButton = fixture.nativeElement.querySelector(
      'button[aria-label="Mở toàn màn hình"]',
    ) as HTMLButtonElement;
    expandButton.click();
    fixture.detectChanges();

    expect(session.isWidgetOpen()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith('/assistant');
  });

  it('should show message count badge on floating pill when closed with active messages', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi.fn().mockReturnValue(of(null)),
    };

    await TestBed.configureTestingModule({
      imports: [AiChatWidget],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const session = TestBed.inject(ChatSessionService);
    session.appendMessage({ role: 'user', content: 'Xin chào', timestamp: '19:00' });
    session.appendMessage({ role: 'assistant', content: 'Chào bạn!', timestamp: '19:00' });

    const fixture = TestBed.createComponent(AiChatWidget);
    fixture.detectChanges();

    const badge = fixture.nativeElement.querySelector('.ai-fab-badge') as HTMLElement;
    expect(badge).not.toBeNull();
    expect(badge.textContent?.trim()).toBe('2');
  });
});
