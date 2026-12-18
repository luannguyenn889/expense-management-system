import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AiMascot } from './ai-mascot';

describe('AiMascot', () => {
  it('should render default md idle mascot with aria-hidden', async () => {
    await TestBed.configureTestingModule({
      imports: [AiMascot],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiMascot);
    fixture.detectChanges();

    const shell = fixture.nativeElement.querySelector('.mascot-shell') as HTMLElement;
    const svg = fixture.nativeElement.querySelector('svg.mascot-svg') as SVGElement;
    expect(shell.getAttribute('aria-hidden')).toBe('true');
    expect(shell.classList.contains('mascot-md')).toBe(true);
    expect(shell.classList.contains('mascot-idle')).toBe(true);
    expect(svg.getAttribute('width')).toBe('38');
    expect(svg.getAttribute('height')).toBe('38');
  });

  it('should apply sm and lg sizes and render mood-specific eyes', async () => {
    await TestBed.configureTestingModule({
      imports: [AiMascot],
    }).compileComponents();

    const fixture = TestBed.createComponent(AiMascot);
    fixture.componentRef.setInput('size', 'lg');
    fixture.componentRef.setInput('mood', 'happy');
    fixture.detectChanges();

    let shell = fixture.nativeElement.querySelector('.mascot-shell') as HTMLElement;
    let svg = fixture.nativeElement.querySelector('svg.mascot-svg') as SVGElement;
    expect(shell.classList.contains('mascot-lg')).toBe(true);
    expect(shell.classList.contains('mascot-happy')).toBe(true);
    expect(svg.getAttribute('width')).toBe('64');

    fixture.componentRef.setInput('size', 'sm');
    fixture.componentRef.setInput('mood', 'thinking');
    fixture.detectChanges();

    shell = fixture.nativeElement.querySelector('.mascot-shell') as HTMLElement;
    svg = fixture.nativeElement.querySelector('svg.mascot-svg') as SVGElement;
    expect(shell.classList.contains('mascot-sm')).toBe(true);
    expect(shell.classList.contains('mascot-thinking')).toBe(true);
    expect(svg.getAttribute('width')).toBe('28');
    expect(fixture.nativeElement.querySelector('.mascot-thinking-dots')).not.toBeNull();
  });
});
