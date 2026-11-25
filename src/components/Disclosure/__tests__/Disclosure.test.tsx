import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DisclosurePanel, DisclosureToggle } from '../Disclosure';

describe('DisclosurePanel', () => {
  // ADR 0001: 折起只改可见性, 内容照样在文档里
  it('折起时内容仍挂载, 只是不可见', () => {
    render(
      <DisclosurePanel open={false}>
        <span>卡身</span>
      </DisclosurePanel>,
    );

    const body = screen.getByText('卡身');
    expect(body.parentElement?.style.display).toBe('none');
  });
});

describe('DisclosureToggle', () => {
  it('报出开合状态, 回车与点击都能翻', () => {
    const onToggle = vi.fn();
    render(
      <DisclosureToggle open={false} onToggle={onToggle} label="这一桶">
        桶头
      </DisclosureToggle>,
    );

    const toggle = screen.getByRole('button');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('title')).toBe('展开这一桶');

    fireEvent.click(toggle);
    fireEvent.keyDown(toggle, { key: 'Enter' });
    expect(onToggle).toHaveBeenCalledTimes(2);
  });
});
