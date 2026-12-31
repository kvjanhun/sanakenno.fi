import { create } from 'zustand';
import type { AdminSuggestionResponse } from '@sanakenno/shared';

export interface SuggestionItem {
  suggestion: AdminSuggestionResponse;
  /** The center that the admin has chosen. Starts as the suggested one. */
  center: string;
}

export interface SuggestionSession {
  items: SuggestionItem[];
  /** Equals `items.length` while the next suggestion is not loaded. */
  index: number;
  rejectedKeys: string[];
}

interface SuggestionState extends SuggestionSession {
  append: (suggestion: AdminSuggestionResponse) => void;
  goTo: (index: number) => void;
  selectCenter: (center: string) => void;
  /** Take a game that went into the rotation, and its other centers, off the list. */
  removeAdded: (item: SuggestionItem) => void;
  /** `center` is `*` for the whole set. */
  removeRejected: (item: SuggestionItem, center: string) => void;
  /** After a rejection is deleted in "Hylätyt", the server decides about the set again. */
  forgetRejected: (lettersKey: string) => void;
  /** Bring a rejected suggestion back, and keep what was loaded after it. */
  restore: (before: SuggestionSession) => void;
}

const suggestionKey = (suggestion: AdminSuggestionResponse, center: string) =>
  `${suggestion.letters_key}:${center}`;
const itemKey = (item: SuggestionItem) => suggestionKey(item.suggestion, item.suggestion.center);

function without(
  { items, index }: SuggestionSession,
  drop: (item: SuggestionItem) => boolean,
): Pick<SuggestionSession, 'items' | 'index'> {
  return {
    items: items.filter((item) => !drop(item)),
    index: items.slice(0, index).filter((item) => !drop(item)).length,
  };
}

/** The suggestions of this page load. A store, so that they stay when another tab is opened. */
export const useSuggestionStore = create<SuggestionState>((set) => ({
  items: [],
  index: 0,
  rejectedKeys: [],

  append: (suggestion) =>
    set(({ items }) => {
      const key = suggestionKey(suggestion, suggestion.center);
      const existing = items.findIndex((item) => itemKey(item) === key);
      if (existing >= 0) return { index: existing };
      return {
        items: [...items, { suggestion, center: suggestion.center }],
        index: items.length,
      };
    }),

  goTo: (index) => set({ index }),

  selectCenter: (center) =>
    set(({ items, index }) => ({
      items: items.map((item, i) => (i === index ? { ...item, center } : item)),
    })),

  removeAdded: ({ suggestion }) =>
    set((state) =>
      without(state, (item) => item.suggestion.letters_key === suggestion.letters_key),
    ),

  removeRejected: (rejected, center) =>
    set((state) => {
      const { suggestion } = rejected;
      // The suggested center too: otherwise the server would suggest the same game again
      const keys =
        center === '*'
          ? [suggestionKey(suggestion, '*')]
          : [suggestionKey(suggestion, center), itemKey(rejected)];
      return {
        ...without(state, (item) =>
          center === '*'
            ? item.suggestion.letters_key === suggestion.letters_key
            : itemKey(item) === itemKey(rejected),
        ),
        rejectedKeys: [...new Set([...state.rejectedKeys, ...keys])],
      };
    }),

  forgetRejected: (lettersKey) =>
    set(({ rejectedKeys }) => ({
      rejectedKeys: rejectedKeys.filter((key) => !key.startsWith(`${lettersKey}:`)),
    })),

  restore: (before) =>
    set(({ items }) => {
      const known = new Set(before.items.map(itemKey));
      return {
        items: [...before.items, ...items.filter((item) => !known.has(itemKey(item)))],
        index: before.index,
        rejectedKeys: before.rejectedKeys,
      };
    }),
}));

/** What the server must not suggest again: everything seen, and what was rejected. */
export function declinedKeys({ items, rejectedKeys }: SuggestionSession): string[] {
  return [...new Set([...items.map(itemKey), ...rejectedKeys])];
}
