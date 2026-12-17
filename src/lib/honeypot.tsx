"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Spam protection for the lead forms.
 *
 * 1. Honeypot: an input real people never see. Bots that fill every field
 *    fill this one too, and the submission is dropped.
 * 2. Time trap: we send how long the page was open before submitting. Bots
 *    post instantly; the Apps Script drops anything faster than a human could
 *    type a name and phone number, or anything missing these fields (a bot
 *    posting straight to the script URL).
 *
 * A caught bot still sees the normal success screen, so it gets no signal to
 * try harder, but nothing is saved and no Meta "Lead" is counted.
 */
export function useHoneypot() {
  const ref = useRef<HTMLInputElement>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  return {
    ref,
    isBot: () => Boolean(ref.current?.value),
    payload: () => ({
      hp: ref.current?.value ?? "",
      hp_ms: startedAt.current ? Date.now() - startedAt.current : 0,
    }),
  };
}

export function HoneypotField({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <div
      aria-hidden="true"
      style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}
    >
      <label htmlFor="hp_check">Leave this field empty</label>
      <input ref={inputRef} id="hp_check" name="hp_check" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
    </div>
  );
}
