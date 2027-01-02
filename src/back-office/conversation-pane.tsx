"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";

const PANE = "the-conversation-beside";

// #203
export function ConversationPane({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      id={PANE}
      aria-label={label}
      className="space-y-4 p-1 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto"
    >
      {children}
    </section>
  );
}

const isBeside = (pane: HTMLElement) => getComputedStyle(pane).position === "sticky";

const touchesWindow = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
};

const seenPartOf = (pane: HTMLElement) => {
  const { top, bottom } = pane.getBoundingClientRect();
  return { top: Math.max(top, 0), bottom: Math.min(bottom, window.innerHeight) };
};

const isShown = (passage: Element, pane: HTMLElement) => {
  const seen = seenPartOf(pane);
  const { top, bottom, height } = passage.getBoundingClientRect();
  return Math.min(bottom, seen.bottom) - Math.max(top, seen.top) >= Math.min(height, pane.clientHeight) - 1;
};

function bringInto(pane: HTMLElement, passage: Element) {
  const seen = seenPartOf(pane);
  const { top, height } = passage.getBoundingClientRect();
  pane.scrollTop += top - seen.top - Math.max(0, (seen.bottom - seen.top - height) / 2);
  if (!isShown(passage, pane)) passage.scrollIntoView({ block: "nearest" });
}

// #202, *The view*
export function FollowOpenedEntry({ entryId, passageIds }: { entryId: string; passageIds: string[] }) {
  const passages = passageIds.join(" ");
  useEffect(() => {
    const entry = document.getElementById(entryId);
    const pickedInConversation = window.location.hash === `#${entryId}`;
    if (pickedInConversation && entry !== null && !touchesWindow(entry)) entry.scrollIntoView({ block: "start" });
    const pane = document.getElementById(PANE);
    if (pane === null || !isBeside(pane)) return;
    const quoted = passages.split(" ").flatMap((id) => document.getElementById(id) ?? []);
    const [first] = quoted;
    const shown = (pickedInConversation ? quoted : quoted.slice(0, 1)).some((passage) => isShown(passage, pane));
    if (first !== undefined && !shown) bringInto(pane, first);
  }, [entryId, passages]);
  return null;
}

// #202, *The view*
export function ToPassage({
  passageId,
  className,
  children,
}: {
  passageId: string;
  className: string;
  children: ReactNode;
}) {
  const show = (event: MouseEvent) => {
    const pane = document.getElementById(PANE);
    const passage = document.getElementById(passageId);
    if (pane === null || passage === null) return;
    event.preventDefault();
    if (isBeside(pane)) bringInto(pane, passage);
    else passage.scrollIntoView({ block: "center" });
  };
  return (
    <a href={`#${passageId}`} onClick={show} className={className}>
      {children}
    </a>
  );
}
