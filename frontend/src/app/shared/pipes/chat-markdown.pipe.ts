import { inject, Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

@Pipe({
  name: 'chatMarkdown',
  pure: true,
})
export class ChatMarkdownPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(value: string | null | undefined): SafeHtml {
    if (!value) {
      return '';
    }
    const html = this.renderSafeHtml(value);
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  private renderSafeHtml(raw: string): string {
    const escaped = this.escapeHtml(raw.replace(/\r\n/g, '\n'));
    const lines = escaped.split('\n');
    const blocks: string[] = [];

    let listType: 'ul' | 'ol' | null = null;
    let listItems: string[] = [];

    const flushList = () => {
      if (listType && listItems.length > 0) {
        const cls = listType === 'ol' ? 'md-list md-list-ordered' : 'md-list';
        blocks.push(`<${listType} class="${cls}">${listItems.join('')}</${listType}>`);
      }
      listType = null;
      listItems = [];
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushList();
        continue;
      }

      const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
      if (headingMatch) {
        flushList();
        blocks.push(`<h4 class="md-heading">${this.formatInline(headingMatch[1])}</h4>`);
        continue;
      }

      const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        if (listType !== 'ul') {
          flushList();
          listType = 'ul';
        }
        listItems.push(`<li>${this.formatInline(bulletMatch[1])}</li>`);
        continue;
      }

      const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
      if (orderedMatch) {
        if (listType !== 'ol') {
          flushList();
          listType = 'ol';
        }
        listItems.push(`<li>${this.formatInline(orderedMatch[1])}</li>`);
        continue;
      }

      flushList();
      blocks.push(`<p class="md-paragraph">${this.formatInline(trimmed)}</p>`);
    }

    flushList();
    return blocks.join('');
  }

  private formatInline(text: string): string {
    return text
      .replace(/`([^`]+)`/g, '<code class="md-code">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(
        /(\d{1,3}(?:\.\d{3})+(?:,\d+)?\s?(?:đ|₫|VND))/gi,
        '<span class="md-money">$1</span>',
      );
  }

  private escapeHtml(input: string): string {
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
