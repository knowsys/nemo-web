import { Dispatch, SetStateAction, useCallback, useState } from "react";

/**
 * Like `useState`, but the state lasts beyond the page, in the local storage of the browser
 *
 * Only a value that the state is set to is stored, so that visitors who never change it
 * follow the `initial` value, also when a later version changes it. A stored value that `isValid`
 * rejects, such as one of an earlier version, is replaced by `initial`.
 */
export function useStoredState<T>(
  key: string,
  initial: T,
  isValid: (value: unknown) => value is T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) {
        const parsed: unknown = JSON.parse(stored);
        if (isValid(parsed)) {
          return parsed;
        }
      }
    } catch (error) {
      console.warn(`[useStoredState] Cannot read ${key}`, error);
    }
    return initial;
  });

  const setStoredValue = useCallback(
    (action: SetStateAction<T>) =>
      setValue((previous) => {
        const next =
          typeof action === "function"
            ? (action as (previous: T) => T)(previous)
            : action;
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch (error) {
          console.warn(`[useStoredState] Cannot store ${key}`, error);
        }
        return next;
      }),
    [key],
  );

  return [value, setStoredValue];
}
