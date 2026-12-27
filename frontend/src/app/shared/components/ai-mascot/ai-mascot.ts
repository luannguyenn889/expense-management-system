import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AiMascotSize = 'sm' | 'md' | 'lg';
export type AiMascotMood = 'idle' | 'thinking' | 'happy';

let nextMascotInstanceId = 0;

@Component({
  selector: 'app-ai-mascot',
  templateUrl: './ai-mascot.html',
  styleUrl: './ai-mascot.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiMascot {
  readonly size = input<AiMascotSize>('md');
  readonly mood = input<AiMascotMood>('idle');

  private readonly instanceIndex = ++nextMascotInstanceId;

  protected readonly bodyGradId = `wisy-body-grad-${this.instanceIndex}`;
  protected readonly coinGradId = `wisy-coin-grad-${this.instanceIndex}`;
  protected readonly visorGlowId = `wisy-visor-glow-${this.instanceIndex}`;

  protected readonly pixelSize = computed(() => {
    const current = this.size();
    if (current === 'sm') {
      return 28;
    }
    if (current === 'lg') {
      return 64;
    }
    return 38;
  });
}
