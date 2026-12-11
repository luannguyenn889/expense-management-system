import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ChatSessionService } from '../../core/services/chat-session.service';
import { AiChatWidget } from '../../features/chat/ai-chat-widget/ai-chat-widget';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, AiChatWidget],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShell {
  private readonly authService = inject(AuthService);
  private readonly chatSession = inject(ChatSessionService);
  private readonly router = inject(Router);

  protected readonly profile = this.authService.profile;

  protected onLogout(): void {
    this.chatSession.clearSession();
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }
}