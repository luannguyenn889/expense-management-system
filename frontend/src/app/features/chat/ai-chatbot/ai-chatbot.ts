import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  ChatMessage,
  ChatPeriodPreset,
  ChatRequest,
  QuickPromptItem,
} from '../../../core/models/chat.model';
import { ChatService } from '../../../core/services/chat.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';

const MAX_MESSAGE_LENGTH = 1000;

@Component({
  selector: 'app-ai-chatbot',
  imports: [ReactiveFormsModule],
  templateUrl: './ai-chatbot.html',
  styleUrls: ['./ai-chatbot.css', './ai-chatbot-composer.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiChatbot {
  private readonly fb = inject(FormBuilder);
  private readonly chatService = inject(ChatService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly messageListRef = viewChild<ElementRef<HTMLElement>>('messageList');
  private messageCounter = 0;

  protected readonly maxMessageLength = MAX_MESSAGE_LENGTH;

  protected readonly periodOptions: ReadonlyArray<{ value: ChatPeriodPreset; label: string }> = [
    { value: 'THIS_MONTH', label: 'Tháng này' },
    { value: 'LAST_MONTH', label: 'Tháng trước' },
    { value: 'LAST_3_MONTHS', label: '3 tháng gần đây' },
  ];

  protected readonly quickPrompts: ReadonlyArray<QuickPromptItem> = [
    {
      id: 'summary',
      icon: 'analytics',
      label: 'Tóm tắt thu chi trong kỳ',
      description: 'Tổng thu, tổng chi, số dư ròng và tình trạng ví hiện tại',
      prompt: 'Hãy tóm tắt tình hình thu chi và số dư ròng của tôi trong kỳ này.',
    },
    {
      id: 'top-expense',
      icon: 'pie_chart',
      label: 'Danh mục chi tiêu cao nhất',
      description: 'Xem các khoản chiếm tỷ trọng lớn nhất trong ngân sách',
      prompt: 'Danh mục nào tôi đang chi tiêu nhiều nhất và chiếm bao nhiêu phần trăm?',
    },
    {
      id: 'ratio',
      icon: 'monitoring',
      label: 'Đánh giá tỷ lệ chi / thu',
      description: 'Kiểm tra sức khỏe dòng tiền dựa trên thu nhập thực tế',
      prompt: 'Đánh giá tỷ lệ chi tiêu trên thu nhập của tôi hiện tại có hợp lý không?',
    },
    {
      id: 'saving-tips',
      icon: 'savings',
      label: 'Gợi ý tối ưu chi tiêu',
      description: 'Đề xuất cắt giảm thực tế dựa trên các khoản chi gần đây',
      prompt: 'Dựa trên dữ liệu chi tiêu hiện tại, tôi nên tối ưu khoản nào để tiết kiệm hơn?',
    },
  ];

  protected readonly chatForm = this.fb.nonNullable.group({
    message: ['', [Validators.required, Validators.maxLength(MAX_MESSAGE_LENGTH)]],
  });

  protected readonly messages = signal<ChatMessage[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly selectedPeriod = signal<ChatPeriodPreset>('THIS_MONTH');
  protected readonly lastFailedRequest = signal<ChatRequest | null>(null);
  protected readonly copiedMessageId = signal<string | null>(null);
  protected readonly draftLength = signal(0);

  protected readonly hasMessages = computed(() => this.messages().length > 0);
  protected readonly activePeriodLabel = computed(
    () =>
      this.periodOptions.find((option) => option.value === this.selectedPeriod())?.label ??
      'Tháng này',
  );
  protected readonly canSubmit = computed(
    () => !this.isLoading() && this.draftLength() > 0 && this.draftLength() <= MAX_MESSAGE_LENGTH,
  );

  constructor() {
    this.chatForm.controls.message.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.draftLength.set(value.trim().length);
      });
  }

  protected onSelectPeriod(period: ChatPeriodPreset): void {
    if (this.isLoading()) {
      return;
    }
    this.selectedPeriod.set(period);
  }

  protected onQuickPromptClick(promptText: string): void {
    if (this.isLoading()) {
      return;
    }
    this.sendQuestion(promptText, true);
  }

  protected onSubmit(): void {
    if (this.isLoading()) {
      return;
    }
    const rawValue = this.chatForm.controls.message.value.trim();
    if (!rawValue) {
      this.chatForm.controls.message.markAsTouched();
      return;
    }
    if (rawValue.length > MAX_MESSAGE_LENGTH) {
      this.chatForm.controls.message.markAsTouched();
      return;
    }

    this.chatForm.reset({ message: '' });
    this.draftLength.set(0);
    this.sendQuestion(rawValue, true);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  protected onRetry(): void {
    const failedRequest = this.lastFailedRequest();
    if (!failedRequest || this.isLoading()) {
      return;
    }
    this.executeRequest(failedRequest);
  }

  protected onDismissError(): void {
    this.errorMessage.set('');
  }

  protected onClearConversation(): void {
    if (this.isLoading()) {
      return;
    }
    this.messages.set([]);
    this.errorMessage.set('');
    this.lastFailedRequest.set(null);
    this.copiedMessageId.set(null);
  }

  protected onCopyReply(message: ChatMessage): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(message.content).catch(() => undefined);
    }
    this.copiedMessageId.set(message.id);
    setTimeout(() => {
      if (this.copiedMessageId() === message.id) {
        this.copiedMessageId.set(null);
      }
    }, 2000);
  }

  private sendQuestion(question: string, appendUserBubble: boolean): void {
    const range = this.buildPeriodRange(this.selectedPeriod());
    const request: ChatRequest = {
      message: question,
      fromDate: range.fromDate,
      toDate: range.toDate,
    };

    if (appendUserBubble) {
      this.messages.update((current) => [
        ...current,
        {
          id: this.nextId('user'),
          role: 'user',
          content: question,
          timestamp: this.formatTime(new Date()),
          periodLabel: this.activePeriodLabel(),
        },
      ]);
      this.scrollToBottom();
    }

    this.executeRequest(request);
  }

  private executeRequest(request: ChatRequest): void {
    this.errorMessage.set('');
    this.isLoading.set(true);
    this.scrollToBottom();

    this.chatService
      .sendMessage(request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading.set(false);
          this.scrollToBottom();
        }),
      )
      .subscribe({
        next: (response) => {
          this.lastFailedRequest.set(null);
          this.messages.update((current) => [
            ...current,
            {
              id: this.nextId('assistant'),
              role: 'assistant',
              content: response.reply,
              timestamp: this.formatTime(
                response.generatedAt ? new Date(response.generatedAt) : new Date(),
              ),
              periodLabel: this.activePeriodLabel(),
              dataEmpty: response.dataEmpty,
              provider: response.provider,
            },
          ]);
        },
        error: (error: unknown) => {
          this.lastFailedRequest.set(request);
          this.errorMessage.set(
            getErrorMessage(
              error,
              'Không thể kết nối tới trợ lý AI. Vui lòng kiểm tra mạng và thử lại.',
            ),
          );
        },
      });
  }

  private buildPeriodRange(preset: ChatPeriodPreset): { fromDate: string; toDate: string } {
    const now = new Date();
    let start: Date;
    let end: Date;

    if (preset === 'LAST_MONTH') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    } else if (preset === 'LAST_3_MONTHS') {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    } else {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    }

    return {
      fromDate: this.toLocalIsoDateTime(start),
      toDate: this.toLocalIsoDateTime(end),
    };
  }

  private toLocalIsoDateTime(date: Date): string {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  private formatTime(date: Date): string {
    if (Number.isNaN(date.getTime())) {
      return '';
    }
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  private nextId(prefix: string): string {
    this.messageCounter += 1;
    return `${prefix}-${this.messageCounter}`;
  }

  private scrollToBottom(): void {
    queueMicrotask(() => {
      const container = this.messageListRef()?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    });
  }
}
