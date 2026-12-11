import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ChatResponse } from '../../../core/models/chat.model';
import { ChatService } from '../../../core/services/chat.service';
import { AiChatbot } from './ai-chatbot';

describe('AiChatbot', () => {
  const createMockResponse = (overrides?: Partial<ChatResponse>): ChatResponse => ({
    reply: 'Tổng chi tiêu tháng này là 3.500.000 đ, cao nhất là Ăn uống (2.000.000 đ).',
    fromDate: '2026-12-01T00:00:00',
    toDate: '2026-12-31T23:59:59',
    dataEmpty: false,
    provider: 'gemini:gemini-flash-lite-latest',
    generatedAt: '2026-12-11T18:50:00',
    ...overrides,
  });

  it('should render welcome view and quick prompts initially', async () => {
    const chatService = { sendMessage: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('WealthWise AI');
    expect(element.querySelectorAll('.quick-prompt-card').length).toBe(4);
    expect(chatService.sendMessage).not.toHaveBeenCalled();
  });

  it('should send question when clicking a quick prompt and render assistant reply', async () => {
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(of(createMockResponse())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const firstQuickPrompt = fixture.nativeElement.querySelector(
      '.quick-prompt-card',
    ) as HTMLButtonElement;
    firstQuickPrompt.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(chatService.sendMessage).toHaveBeenCalledOnce();
    const sentPayload = chatService.sendMessage.mock.calls[0][0];
    expect(sentPayload.message).toContain('tóm tắt tình hình thu chi');
    expect(sentPayload.fromDate).toBeTruthy();
    expect(sentPayload.toDate).toBeTruthy();

    const bubbles = fixture.nativeElement.querySelectorAll('.message-bubble');
    expect(bubbles.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('3.500.000 đ');
  });

  it('should show loading indicator while waiting for AI response', async () => {
    const responseSubject = new Subject<ChatResponse>();
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(responseSubject.asObservable()),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const textarea = fixture.nativeElement.querySelector(
      '#chat-message-input',
    ) as HTMLTextAreaElement;
    textarea.value = 'Chi tiêu tuần này thế nào?';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('.composer-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-bubble')).not.toBeNull();
    expect(
      (fixture.nativeElement.querySelector('.send-button') as HTMLButtonElement).disabled,
    ).toBe(true);

    responseSubject.next(createMockResponse({ dataEmpty: true, reply: 'Chưa có giao dịch.' }));
    responseSubject.complete();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.loading-bubble')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Chưa có giao dịch trong kỳ');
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
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    const firstQuickPrompt = fixture.nativeElement.querySelector(
      '.quick-prompt-card',
    ) as HTMLButtonElement;
    firstQuickPrompt.click();
    fixture.detectChanges();

    const errorBanner = fixture.nativeElement.querySelector('.chat-error-banner') as HTMLElement;
    expect(errorBanner).not.toBeNull();
    expect(errorBanner.textContent).toContain('Trợ lý AI bị timeout');
    expect(fixture.nativeElement.querySelectorAll('.message-row-user').length).toBe(1);

    const retryButton = fixture.nativeElement.querySelector('.retry-button') as HTMLButtonElement;
    retryButton.click();
    fixture.detectChanges();

    expect(chatService.sendMessage).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('.chat-error-banner')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.message-row-user').length).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('.message-row-assistant').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Phản hồi thành công sau retry.');
  });

  it('should clear conversation when clicking reset button', async () => {
    const chatService = {
      sendMessage: vi.fn().mockReturnValue(of(createMockResponse())),
    };
    await TestBed.configureTestingModule({
      imports: [AiChatbot],
      providers: [{ provide: ChatService, useValue: chatService }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiChatbot);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.quick-prompt-card') as HTMLButtonElement).click();
    fixture.detectChanges();

    const resetButton = fixture.nativeElement.querySelector('.reset-button') as HTMLButtonElement;
    expect(resetButton).not.toBeNull();
    resetButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.chat-welcome')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.message-bubble').length).toBe(0);
  });
});
