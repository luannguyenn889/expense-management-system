import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ChatSessionService } from '../../../core/services/chat-session.service';
import { AiMascot } from '../../../shared/components/ai-mascot/ai-mascot';
import { AiChatbot } from '../ai-chatbot/ai-chatbot';

@Component({
  selector: 'app-ai-chat-widget',
  imports: [AiChatbot, AiMascot],
  templateUrl: './ai-chat-widget.html',
  styleUrl: './ai-chat-widget.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiChatWidget {
  private readonly router = inject(Router);
  private readonly chatSession = inject(ChatSessionService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly currentUrl = signal(this.router.url);

  protected readonly isOpen = this.chatSession.isWidgetOpen;
  protected readonly messageCount = computed(() => this.chatSession.messages().length);
  protected readonly isOnAssistantPage = computed(() =>
    this.currentUrl().startsWith('/assistant'),
  );

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects);
        if (event.urlAfterRedirects.startsWith('/assistant')) {
          this.chatSession.closeWidget();
        }
      });
  }

  protected onToggle(): void {
    this.chatSession.toggleWidget();
  }

  protected onClose(): void {
    this.chatSession.closeWidget();
  }

  protected onExpandToPage(): void {
    this.chatSession.closeWidget();
    void this.router.navigateByUrl('/assistant');
  }
}
