import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';
import {
  ChatDisplayMode,
  ChatMessage,
  ChatPeriodPreset,
  ChatRequest,
  FinancialCategorySummary,
  FinancialSummary,
  QuickPromptItem,
} from '../../../core/models/chat.model';
import { ChatSessionService } from '../../../core/services/chat-session.service';
import { ChatService } from '../../../core/services/chat.service';
import { getErrorMessage } from '../../../core/utils/error-message.util';
import { AiMascot } from '../../../shared/components/ai-mascot/ai-mascot';
import { ChatMarkdownPipe } from '../../../shared/pipes/chat-markdown.pipe';
import { CurrencyVndPipe } from '../../../shared/pipes/currency-vnd.pipe';

const MAX_MESSAGE_LENGTH = 1000;

@Component({
  selector: 'app-ai-chatbot',
  imports: [ReactiveFormsModule, RouterLink, ChatMarkdownPipe, CurrencyVndPipe, AiMascot],
  templateUrl: './ai-chatbot.html',
  styleUrls: ['./ai-chatbot.css', './ai-chatbot-composer.css', './ai-chatbot-context.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onDocumentKeydown($event)',
  },
})
export class AiChatbot implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly chatService = inject(ChatService);
  private readonly chatSession = inject(ChatSessionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode = input<ChatDisplayMode>('page');
  readonly requestClose = output<void>();
  readonly requestExpand = output<void>();

  private readonly messageListRef = viewChild<ElementRef<HTMLElement>>('messageList');
  private readonly composerTextareaRef = viewChild<ElementRef<HTMLTextAreaElement>>('composerInput');
  private readonly errorBannerRef = viewChild<ElementRef<HTMLElement>>('errorBanner');

  private readonly cancelChat$ = new Subject<void>();
  private readonly cancelSummary$ = new Subject<void>();
  private loadingStepTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly maxMessageLength = MAX_MESSAGE_LENGTH;

  protected readonly periodOptions: ReadonlyArray<{
    value: ChatPeriodPreset;
    label: string;
    shortLabel: string;
  }> = [
    { value: 'THIS_MONTH', label: 'Tháng này', shortLabel: 'Tháng này' },
    { value: 'LAST_MONTH', label: 'Tháng trước', shortLabel: 'Tháng trước' },
    { value: 'LAST_3_MONTHS', label: '3 tháng gần đây', shortLabel: '3 tháng' },
    { value: 'CUSTOM', label: 'Tùy chọn', shortLabel: 'Tùy chọn' },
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

  protected readonly customRangeForm = this.fb.nonNullable.group({
    fromDate: [this.chatSession.customFromDate(), [Validators.required]],
    toDate: [this.chatSession.customToDate(), [Validators.required]],
  });

  protected readonly messages = this.chatSession.messages;
  protected readonly selectedPeriod = this.chatSession.selectedPeriod;

  protected readonly isLoading = signal(false);
  protected readonly loadingStage = signal<'aggregating' | 'analyzing'>('aggregating');
  protected readonly errorMessage = signal('');
  protected readonly customRangeError = signal('');
  protected readonly lastFailedRequest = signal<ChatRequest | null>(null);
  protected readonly copiedMessageId = signal<string | null>(null);
  protected readonly draftLength = signal(0);
  protected readonly showScrollToBottom = signal(false);
  protected readonly isContextExpanded = signal(false);

  protected readonly summary = signal<FinancialSummary | null>(null);
  protected readonly isSummaryLoading = signal(false);
  protected readonly summaryError = signal('');

  protected readonly isWidget = computed(() => this.mode() === 'widget');
  protected readonly hasMessages = computed(() => this.messages().length > 0);
  protected readonly isCustomPeriod = computed(() => this.selectedPeriod() === 'CUSTOM');
  protected readonly activePeriodLabel = computed(() => {
    const preset = this.selectedPeriod();
    if (preset === 'CUSTOM') {
      const from = this.formatDisplayDate(this.chatSession.customFromDate());
      const to = this.formatDisplayDate(this.chatSession.customToDate());
      return from && to ? `${from} – ${to}` : 'Kỳ tùy chọn';
    }
    return this.periodOptions.find((option) => option.value === preset)?.label ?? 'Tháng này';
  });

  protected readonly topExpenseCategories = computed<FinancialCategorySummary[]>(() => {
    const data = this.summary();
    if (!data?.categoryBreakdown?.length) {
      return [];
    }
    return data.categoryBreakdown
      .filter((item) => item.categoryType.toUpperCase() === 'EXPENSE')
      .slice(0, 3);
  });

  protected readonly expenseRatio = computed<number | null>(() => {
    const data = this.summary();
    if (!data || data.totalIncome <= 0) {
      return null;
    }
    return Math.round((data.totalExpense / data.totalIncome) * 100);
  });

  protected readonly summaryIsEmpty = computed(() => {
    const data = this.summary();
    return data !== null && data.transactionCount <= 0;
  });

  protected readonly followUpPrompts = computed<ReadonlyArray<{ label: string; prompt: string }>>(
    () => {
      const topCategory = this.topExpenseCategories()[0];
      if (this.summaryIsEmpty()) {
        return [
          {
            label: 'Tư vấn lập kế hoạch chi tiêu',
            prompt: 'Hiện kỳ này chưa có giao dịch, hãy gợi ý cách lập kế hoạch ngân sách hợp lý.',
          },
          {
            label: 'Kiểm tra tổng số dư các ví',
            prompt: 'Tổng số dư hiện tại các ví của tôi là bao nhiêu?',
          },
        ];
      }

      const items: Array<{ label: string; prompt: string }> = [
        {
          label: 'Gợi ý tiết kiệm thực tế',
          prompt: 'Đề xuất 3 cách cụ thể để giảm chi tiêu dựa trên số liệu kỳ này.',
        },
        {
          label: 'Đánh giá tỷ lệ chi / thu',
          prompt: 'Tỷ lệ chi tiêu trên thu nhập kỳ này của tôi có an toàn không?',
        },
      ];

      if (topCategory) {
        items.unshift({
          label: `Phân tích mục ${topCategory.categoryName}`,
          prompt: `Khoản chi "${topCategory.categoryName}" hiện chiếm bao nhiêu và tôi nên điều chỉnh thế nào?`,
        });
      }

      return items;
    },
  );

  protected readonly canSubmit = computed(
    () => !this.isLoading() && this.draftLength() > 0 && this.draftLength() <= MAX_MESSAGE_LENGTH,
  );

  protected readonly loadingStatusText = computed(() =>
    this.loadingStage() === 'aggregating'
      ? `Bước 1/2: Đang tổng hợp dữ liệu ${this.activePeriodLabel().toLowerCase()}...`
      : 'Bước 2/2: WealthWise AI đang phân tích và soạn phản hồi...',
  );

  constructor() {
    this.chatForm.controls.message.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.draftLength.set(value.trim().length);
      });

    this.destroyRef.onDestroy(() => {
      this.clearLoadingStageTimer();
      this.cancelChat$.next();
      this.cancelChat$.complete();
      this.cancelSummary$.next();
      this.cancelSummary$.complete();
    });
  }

  ngOnInit(): void {
    this.loadFinancialSummary();
    if (this.hasMessages()) {
      this.scrollToBottom();
    }
  }

  protected onSelectPeriod(period: ChatPeriodPreset): void {
    if (this.isLoading()) {
      return;
    }
    this.customRangeError.set('');
    this.chatSession.setPeriod(period);
    if (period !== 'CUSTOM') {
      this.loadFinancialSummary();
    } else {
      this.customRangeForm.setValue({
        fromDate: this.chatSession.customFromDate(),
        toDate: this.chatSession.customToDate(),
      });
    }
  }

  protected onApplyCustomRange(): void {
    if (this.isLoading()) {
      return;
    }
    const { fromDate, toDate } = this.customRangeForm.getRawValue();
    if (!fromDate || !toDate) {
      this.customRangeError.set('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (fromDate > toDate) {
      this.customRangeError.set('Ngày bắt đầu không được sau ngày kết thúc.');
      return;
    }
    this.customRangeError.set('');
    this.chatSession.setCustomDateRange(fromDate, toDate);
    this.loadFinancialSummary();
  }

  protected onToggleContextPanel(): void {
    this.isContextExpanded.update((open) => !open);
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
    if (!rawValue || rawValue.length > MAX_MESSAGE_LENGTH) {
      this.chatForm.controls.message.markAsTouched();
      return;
    }

    this.chatForm.reset({ message: '' });
    this.draftLength.set(0);
    this.resetTextareaHeight();
    this.sendQuestion(rawValue, true);
  }

  protected onTextareaInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement | null;
    if (!textarea) {
      return;
    }
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 136)}px`;
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.isLoading()) {
        this.onCancelRequest();
      } else if (this.errorMessage()) {
        this.onDismissError();
      } else if (this.isWidget()) {
        this.requestClose.emit();
      }
      return;
    }

    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const target = event.target as HTMLElement | null;
      const isEditing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (!isEditing) {
        event.preventDefault();
        this.composerTextareaRef()?.nativeElement.focus();
      }
    }
  }

  protected onCancelRequest(): void {
    if (!this.isLoading()) {
      return;
    }
    this.cancelChat$.next();
    this.clearLoadingStageTimer();
    this.isLoading.set(false);
    this.errorMessage.set('Đã hủy yêu cầu phân tích. Bạn có thể gửi lại bất kỳ lúc nào.');
    this.focusErrorBanner();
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
    this.composerTextareaRef()?.nativeElement.focus();
  }

  protected onClearConversation(): void {
    if (this.isLoading()) {
      return;
    }
    this.chatSession.clearMessages();
    this.errorMessage.set('');
    this.lastFailedRequest.set(null);
    this.copiedMessageId.set(null);
    this.showScrollToBottom.set(false);
    this.composerTextareaRef()?.nativeElement.focus();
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

  protected onThreadScroll(): void {
    const container = this.messageListRef()?.nativeElement;
    if (!container) {
      return;
    }
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    this.showScrollToBottom.set(distanceFromBottom > 120);
  }

  protected onScrollToBottomClick(): void {
    this.scrollToBottom();
  }

  protected loadFinancialSummary(): void {
    const range = this.resolveCurrentRange();
    if (!range) {
      return;
    }
    this.cancelSummary$.next();
    this.summaryError.set('');
    this.isSummaryLoading.set(true);

    this.chatService
      .getFinancialSummary(range.fromDate, range.toDate)
      .pipe(
        takeUntil(this.cancelSummary$),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSummaryLoading.set(false)),
      )
      .subscribe({
        next: (data) => this.summary.set(data),
        error: () => this.summaryError.set('Không tải được bản tóm tắt số liệu kỳ này.'),
      });
  }

  private sendQuestion(question: string, appendUserBubble: boolean): void {
    const range = this.resolveCurrentRange();
    if (!range) {
      return;
    }
    const request: ChatRequest = {
      message: question,
      fromDate: range.fromDate,
      toDate: range.toDate,
    };

    if (appendUserBubble) {
      this.chatSession.appendMessage({
        role: 'user',
        content: question,
        timestamp: this.formatTime(new Date()),
        periodLabel: this.activePeriodLabel(),
      });
      this.scrollToBottom();
    }

    this.executeRequest(request);
  }

  private executeRequest(request: ChatRequest): void {
    this.cancelChat$.next();
    this.errorMessage.set('');
    this.lastFailedRequest.set(request);
    this.isLoading.set(true);
    this.loadingStage.set('aggregating');
    this.clearLoadingStageTimer();
    this.loadingStepTimer = setTimeout(() => {
      if (this.isLoading()) {
        this.loadingStage.set('analyzing');
      }
    }, 900);
    this.scrollToBottom();

    this.chatService
      .sendMessage(request)
      .pipe(
        takeUntil(this.cancelChat$),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.clearLoadingStageTimer();
          this.isLoading.set(false);
          this.scrollToBottom();
        }),
      )
      .subscribe({
        next: (response) => {
          this.lastFailedRequest.set(null);
          this.chatSession.appendMessage({
            role: 'assistant',
            content: response.reply,
            timestamp: this.formatTime(
              response.generatedAt ? new Date(response.generatedAt) : new Date(),
            ),
            periodLabel: this.activePeriodLabel(),
            dataEmpty: response.dataEmpty,
            provider: response.provider,
          });
        },
        error: (error: unknown) => {
          this.lastFailedRequest.set(request);
          this.errorMessage.set(
            getErrorMessage(
              error,
              'Không thể kết nối tới trợ lý AI. Vui lòng kiểm tra mạng và thử lại.',
            ),
          );
          this.focusErrorBanner();
        },
      });
  }

  private resolveCurrentRange(): { fromDate: string; toDate: string } | null {
    const preset = this.selectedPeriod();
    if (preset === 'CUSTOM') {
      const from = this.chatSession.customFromDate();
      const to = this.chatSession.customToDate();
      if (!from || !to || from > to) {
        this.customRangeError.set('Khoảng ngày tùy chọn chưa hợp lệ.');
        return null;
      }
      return {
        fromDate: `${from}T00:00:00`,
        toDate: `${to}T23:59:59`,
      };
    }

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

  private formatDisplayDate(isoDate: string): string {
    if (!isoDate) {
      return '';
    }
    const parts = isoDate.split('-');
    if (parts.length !== 3) {
      return isoDate;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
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

  private clearLoadingStageTimer(): void {
    if (this.loadingStepTimer !== null) {
      clearTimeout(this.loadingStepTimer);
      this.loadingStepTimer = null;
    }
  }

  private resetTextareaHeight(): void {
    const textarea = this.composerTextareaRef()?.nativeElement;
    if (textarea) {
      textarea.style.height = 'auto';
    }
  }

  private focusErrorBanner(): void {
    queueMicrotask(() => {
      this.errorBannerRef()?.nativeElement.focus();
    });
  }

  private scrollToBottom(): void {
    queueMicrotask(() => {
      const container = this.messageListRef()?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
        this.showScrollToBottom.set(false);
      }
    });
  }
}
