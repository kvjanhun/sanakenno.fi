import { describe, expect, it } from 'vitest';
import { mergeDisplaySettings, type DisplaySettings } from '../../packages/shared/src/index.js';
import { PlayerPreferencesSchema } from '../../packages/shared/src/schemas/domain.js';

const T1 = '2026-01-01T00:00:00.000Z';
const T2 = '2026-02-01T00:00:00.000Z';

describe('mergeDisplaySettings', () => {
  it('picks the latest choice of each setting on its own', () => {
    const a: DisplaySettings = {
      controlLayout: { value: 'side', chosenAt: T2 },
      colorIcons: { value: true, chosenAt: T1 },
      leftHanded: { value: false, chosenAt: T2 },
    };
    const b: DisplaySettings = {
      controlLayout: { value: 'word', chosenAt: T1 },
      colorIcons: { value: false, chosenAt: T2 },
      rankBar: { value: true, chosenAt: T1 },
      leftHanded: { value: true, chosenAt: T1 },
    };
    const merged = { ...b, controlLayout: a.controlLayout, leftHanded: a.leftHanded };
    expect(mergeDisplaySettings(a, b)).toEqual(merged);
    expect(mergeDisplaySettings(b, a)).toEqual(merged);
  });

  it('lets the incoming choice win a tie and a missing one replace nothing', () => {
    const side: DisplaySettings = { controlLayout: { value: 'side', chosenAt: T1 } };
    const word: DisplaySettings = { controlLayout: { value: 'word', chosenAt: T1 } };
    expect(mergeDisplaySettings(side, word)).toEqual(word);
    expect(mergeDisplaySettings(side, undefined)).toEqual(side);
    expect(mergeDisplaySettings(null, {})).toEqual({});
  });
});

describe('PlayerPreferencesSchema display', () => {
  it('drops only the choices it does not know', () => {
    const { display } = PlayerPreferencesSchema.parse({
      display: {
        controlLayout: { value: 'left', chosenAt: T1 },
        colorIcons: { value: false, chosenAt: 'yesterday' },
        rankBar: { value: true, chosenAt: T1 },
      },
      updated_at: T1,
    });
    expect(mergeDisplaySettings(display, null)).toEqual({ rankBar: { value: true, chosenAt: T1 } });
    expect(PlayerPreferencesSchema.parse({ display: 'x', updated_at: T1 }).display).toBeUndefined();
  });
});
