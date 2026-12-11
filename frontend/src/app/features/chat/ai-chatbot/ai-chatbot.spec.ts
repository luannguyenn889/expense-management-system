import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatResponse, FinancialSummary } from '../../../core/models/chat.model';
import { ChatSessionService } from '../../../core/services/chat-session.service';
import { ChatService } from '../../../core/services/chat.service';
import { AiChatbot } from './ai-chatbot';

describe('AiChatbot', () => {
  const createMockSummary = (overrides?: Partial<FinancialSummary>): FinancialSummary => ({
    userId: 1,
    fromDate: '2026-12-01T00:00:00',
    toDate: '2026-12-31T23:59:59',
    totalIncome: 20000000,
    totalExpense: 5000000,
    netBalance: 15000000,
    totalWalletBalance: 35000000,
    transactionCount: 6,
    categoryBreakdown: [
      {
        categoryId: 1,
        categoryName: 'Ăn uống',
        categoryType: 'EXPENSE',
        totalAmount: 3500000,
        percentage: 70,
        transactionCount: 4,
      },
    ],
    ...overrides,
  });

  const createMockResponse = (overrides?: Partial<ChatResponse>): ChatResponse => ({
    reply: '### Tổng quan\n- **Ăn uống**: 3.500.000 đ (70%)',
    fromDate: '2026-12-01T00:00:00',
    toDate: '2026-12-31T23:59:59',
    dataEmpty: false,
    provider: 'gemini:gemini-flash-lite-latest',
    generatedAt: '2026-12-11T18:50:00',
    ...overrides,
  });

  beforeEach(() => {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  });

  it('should render welcome view and load financial context summary panel', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(chatService.getFinancialSummary).toHaveBeenCalledOnce();
    expect(element.textContent).toContain('WealthWise AI');
    expect(element.textContent).toContain('20.000.000');
    expect(element.textContent).toContain('Ăn uống');
    expect(element.querySelectorAll('.quick-prompt-card').length).toBe(4);
  });

  it('should send quick prompt and render formatted markdown reply', async () => {
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(of(createMockResponse())),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const firstQuickPrompt = fixture.nativeElement.querySelector(
      '.quick-prompt-card',
    ) as HTMLButtonElement;
    firstQuickPrompt.click();
    fixture.detectChanges();

    expect(chatService.sendMessage).toHaveBeenCalledOnce();
    const markdownHtml = fixture.nativeElement.querySelector('.message-markdown')?.innerHTML ?? '';
    expect(markdownHtml).toContain('<strong>Ăn uống</strong>');
    expect(markdownHtml).toContain('md-money');
  });

  it('should show loading skeleton and cancel request when clicking Stop', async () => {
    const responseSubject = new Subject<ChatResponse>();
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(responseSubject.asObservable()),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const textarea = fixture.nativeElement.querySelector(
      '#chat-message-input',
    ) as HTMLTextAreaElement;
    textarea.value = 'Chi tiêu tuần này thế nào?';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.composer-form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-skeleton')).not.toBeNull();
    const stopButton = fixture.nativeElement.querySelector('.stop-button') as HTMLButtonElement;
    expect(stopButton).not.toBeNull();

    stopButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-skeleton')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Đã hủy yêu cầu phân tích');
  });

  it('should show error banner and allow retry without duplicating user bubble', async () => {
    const chatService = {
      sendMessage: vi
        .fn()
        .mockReturnValueOnce(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 504,
                error: { code: 504, message: 'Trợ lý AI bị timeout' },
              }),
          ),
        )
        .mockReturnValueOnce(of(createMockResponse({ reply: 'Phản hồi thành công sau retry.' }))),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.quick-prompt-card') as HTMLButtonElement).click();
    fixture.detectChanges();

    const errorBanner = fixture.nativeElement.querySelector('.chat-error-banner') as HTMLElement;
    expect(errorBanner).not.toBeNull();
    expect(errorBanner.textContent).toContain('Trợ lý AI bị timeout');
    expect(fixture.nativeElement.querySelectorAll('.message-row-user').length).toBe(1);

    (fixture.nativeElement.querySelector('.retry-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(chatService.sendMessage).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('.chat-error-banner')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.message-row-user').length).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('.message-row-assistant').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Phản hồi thành công sau retry.');
  });

  it('should validate custom date range and reload summary when applied', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const periodChips = fixture.nativeElement.querySelectorAll(
      '.period-chip',
    ) as NodeListOf<HTMLButtonElement>;
    periodChips[3].click();
    fixture.detectChanges();

    const dateInputs = fixture.nativeElement.querySelectorAll(
      '.custom-range-bar input[type="date"]',
    ) as NodeListOf<HTMLInputElement>;
    dateInputs[0].value = '2026-12-20';
    dateInputs[0].dispatchEvent(new Event('input'));
    dateInputs[1].value = '2026-12-01';
    dateInputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.custom-range-bar') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Ngày bắt đầu không được sau ngày kết thúc',
    );
    expect(chatService.getFinancialSummary).toHaveBeenCalledTimes(1);

    dateInputs[0].value = '2026-11-01';
    dateInputs[0].dispatchEvent(new Event('input'));
    dateInputs[1].value = '2026-11-30';
    dateInputs[1].dispatchEvent(new Event('input'));
    (fixture.nativeElement.querySelector('.custom-range-bar') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(chatService.getFinancialSummary).toHaveBeenCalledTimes(2);
    expect(chatService.getFinancialSummary).toHaveBeenLastCalledWith(
      '2026-11-01T00:00:00',
      '2026-11-30T23:59:59',
    );
  });

  it('should clear conversation and reset session messages', async () => {
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(of(createMockResponse())),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const session = TestBed.inject(ChatSessionService);
    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.quick-prompt-card') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(session.messages().length).toBe(2);

    (fixture.nativeElement.querySelector('.reset-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(session.messages().length).toBe(0);
    expect(fixture.nativeElement.querySelector('.chat-welcome')).not.toBeNull();
  });

  it('should submit message on Enter key and allow newline on Shift+Enter', async () => {
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(of(createMockResponse())),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const textarea = fixture.nativeElement.querySelector(
      '#chat-message-input',
    ) as HTMLTextAreaElement;
    textarea.value = 'Kiểm tra chi tiêu';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }));
    fixture.detectChanges();
    expect(chatService.sendMessage).not.toHaveBeenCalled();

    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false }));
    fixture.detectChanges();
    expect(chatService.sendMessage).toHaveBeenCalledOnce();
  });

  it('should show validation error and disable submit when message exceeds 1000 characters', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi.fn().mockReturnValue(of(createMockSummary())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const textarea = fixture.nativeElement.querySelector(
      '#chat-message-input',
    ) as HTMLTextAreaElement;
    textarea.value = 'a'.repeat(1005);
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const sendButton = fixture.nativeElement.querySelector('.send-button') as HTMLButtonElement;
    expect(sendButton.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('không được vượt quá 1000 ký tự');
  });

  it('should render empty context guidance and switch to LAST_MONTH when action button clicked', async () => {
    const chatService = {
      sendMessage: vi.fn(),
      getFinancialSummary: vi
        .fn()
        .mockReturnValue(
          of(
            createMockSummary({
              totalIncome: 0,
              totalExpense: 0,
              netBalance: 0,
              transactionCount: 0,
              categoryBreakdown: [],
            }),
          ),
        ),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [provideRouter([]), { provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const session = TestBed.inject(ChatSessionService);
    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Chưa có giao dịch chi tiêu nào');
    const switchBtn = fixture.nativeElement.querySelector(
      '.context-action-btn',
    ) as HTMLButtonElement;
    switchBtn.click();
    fixture.detectChanges();

    expect(session.selectedPeriod()).toBe('LAST_MONTH');
    expect(chatService.getFinancialSummary).toHaveBeenCalledTimes(2);
  });
});
