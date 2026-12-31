import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminStatus } from '../../packages/admin/src/AdminPrimitives.js';

describe('AdminStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it('closes a success message after three seconds, even if the page renders meanwhile', () => {
    const onDismiss = vi.fn();
    const { rerender } = render(
      <AdminStatus variant="success" message="Valmis" onDismiss={() => onDismiss('first')} />,
    );
    pass(2000);
    rerender(
      <AdminStatus variant="success" message="Valmis" onDismiss={() => onDismiss('latest')} />,
    );
    pass(999);
    expect(onDismiss).not.toHaveBeenCalled();
    pass(1);
    expect(onDismiss.mock.calls).toEqual([['latest']]);
  });

  it('gives a new message its own three seconds', () => {
    const onDismiss = vi.fn();
    const { rerender } = render(
      <AdminStatus variant="success" message="Yksi" onDismiss={onDismiss} />,
    );
    pass(2000);
    rerender(<AdminStatus variant="success" message="Kaksi" onDismiss={onDismiss} />);
    pass(2999);
    expect(onDismiss).not.toHaveBeenCalled();
    pass(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it.each(['error', 'warning'] as const)('leaves a message of type %s on screen', (variant) => {
    const onDismiss = vi.fn();
    render(<AdminStatus variant={variant} message="Huomio" onDismiss={onDismiss} />);
    pass(60_000);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
