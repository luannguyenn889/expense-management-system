import { SecurityContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { ChatMarkdownPipe } from './chat-markdown.pipe';

describe('ChatMarkdownPipe', () => {
  const render = (input: string): string => {
    const pipe = TestBed.runInInjectionContext(() => new ChatMarkdownPipe());
    const sanitizer = TestBed.inject(DomSanitizer);
    return sanitizer.sanitize(SecurityContext.HTML, pipe.transform(input)) ?? '';
  };

  it('should render headings, bold text, bullet lists, and highlight VND currency safely', () => {
    const html = render(
      '### Tổng quan\n- **Ăn uống**: 3.500.000 đ (70%)\n- Di chuyển: 500.000 đ\n1. Cắt giảm chi tiêu phụ',
    );

    expect(html).toContain('<h4 class="md-heading">Tổng quan</h4>');
    expect(html).toContain('<strong>Ăn uống</strong>');
    expect(html).toContain('<span class="md-money">3.500.000 đ</span>');
    expect(html).toContain('<ul class="md-list">');
    expect(html).toContain('<ol class="md-list md-list-ordered">');
  });

  it('should escape raw HTML tags to prevent XSS', () => {
    const html = render('<script>alert("xss")</script> **An toàn**');

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<strong>An toàn</strong>');
  });

  it('should return empty string for null or undefined input', () => {
    const pipe = TestBed.runInInjectionContext(() => new ChatMarkdownPipe());

    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform('')).toBe('');
  });

  it('should render inline code and separate paragraphs cleanly', () => {
    const html = render('Đoạn 1 với `EXPENSE`\n\nĐoạn 2 tiếp theo');

    expect(html).toContain('<code class="md-code">EXPENSE</code>');
    expect(html).toContain('<p class="md-paragraph">Đoạn 1 với <code class="md-code">EXPENSE</code></p>');
    expect(html).toContain('<p class="md-paragraph">Đoạn 2 tiếp theo</p>');
  });

  it('should highlight VND and ₫ currency formats with md-money class', () => {
    const html = render('Thu: 12.500.000 VND và Chi: 1.250.000₫');

    expect(html).toContain('<span class="md-money">12.500.000 VND</span>');
    expect(html).toContain('<span class="md-money">1.250.000₫</span>');
  });

  it('should keep ordered list numbering intact and repair bold text split across a newline', () => {
    const html = render(
      '1. **Ă\nn sáng:** 200.000 đ (chiếm 66,67%)\n2. **Mua sắm gia dụng:** 100.000 đ (chiếm 33,33%)',
    );

    const olMatches = html.match(/<ol class="md-list md-list-ordered">/g) ?? [];
    expect(olMatches.length).toBe(1);
    expect(html).toContain('<strong>Ăn sáng:</strong>');
    expect(html).toContain('<strong>Mua sắm gia dụng:</strong>');
    expect(html).not.toContain('**');
  });

  it('should merge soft-wrapped continuation lines inside bullet list items', () => {
    const html = render('- **Tổng chi:**\n300.000 đ trong kỳ');

    expect(html).toContain('<ul class="md-list"><li><strong>Tổng chi:</strong> <span class="md-money">300.000 đ</span> trong kỳ</li></ul>');
  });
});
