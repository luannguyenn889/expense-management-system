import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, filter, of } from 'rxjs';
import { Category } from '../../core/models/category.model';
import { AuthService } from '../../core/services/auth.service';
import { BudgetAlertStateService } from '../../core/services/budget-alert-state.service';
import { CategoryService } from '../../core/services/category.service';
import { ChatSessionService } from '../../core/services/chat-session.service';
import { AiChatWidget } from '../../features/chat/ai-chat-widget/ai-chat-widget';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, AiChatWidget],
  templateUrl: './app-shell.html',
  styleUrls: ['./app-shell.css', './app-shell-alerts.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShell implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly chatSession = inject(ChatSessionService);
  private readonly budgetAlertState = inject(BudgetAlertStateService);
  private readonly categoryService = inject(CategoryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly profile = this.authService.profile;
  protected readonly alerts = this.budgetAlertState.alerts;
  protected readonly alertCount = this.budgetAlertState.alertCount;
  protected readonly isAlertsOpen = signal(false);
  protected readonly categoryNames = signal<Map<number, string>>(new Map());

  protected readonly enrichedAlerts = computed(() => {
    const names = this.categoryNames();
    return this.alerts().map((item) => ({
      ...item,
      categoryName: item.categoryName || names.get(item.categoryId) || `Danh mục #${item.categoryId}`,
    }));
  });

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.isAlertsOpen.set(false);
        this.budgetAlertState.refreshAlerts();
      });
  }

  ngOnInit(): void {
    this.budgetAlertState.refreshAlerts();
    this.categoryService
      .getCategories('EXPENSE')
      .pipe(
        catchError(() => of([] as Category[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((categories) => {
        const map = new Map<number, string>();
        for (const cat of categories ?? []) {
          map.set(cat.categoryId, cat.categoryName);
        }
        this.categoryNames.set(map);
      });
  }

  protected onToggleAlerts(): void {
    this.isAlertsOpen.update((open) => !open);
  }

  protected onCloseAlerts(): void {
    this.isAlertsOpen.set(false);
  }

  protected onLogout(): void {
    this.budgetAlertState.clearAlerts();
    this.chatSession.clearSession();
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }
}
