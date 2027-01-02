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

const scrollsAlone = (pane: HTMLElement) => pane.scrollHeight > pane.clientHeight;

const isWithin = (element: Element, top: number, bottom: number) => {
  const rect = element.getBoundingClientRect();
  return rect.bottom > top && rect.top < bottom;
};

const isShown = (element: Element, pane: HTMLElement) => {
  const { top, bottom } = pane.getBoundingClientRect();
  return isWithin(element, top, bottom);
};

function bringInto(pane: HTMLElement, element: Element) {
  const space = (pane.clientHeight - element.getBoundingClientRect().height) / 2;
  pane.scrollTop += element.getBoundingClientRect().top - pane.getBoundingClientRect().top - Math.max(0, space);
}

// #202, *The view*
export function FollowOpenedEntry({ entryId, passageIds }: { entryId: string; passageIds: string[] }) {
  const passages = passageIds.join(" ");
  useEffect(() => {
    const entry = document.getElementById(entryId);
    const pickedInConversation = window.location.hash === `#${entryId}`;
    if (pickedInConversation && entry !== null && !isWithin(entry, 0, window.innerHeight))
      entry.scrollIntoView({ block: "start" });
    const pane = document.getElementById(PANE);
    if (pane === null || !scrollsAlone(pane)) return;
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
    if (scrollsAlone(pane)) bringInto(pane, passage);
    else passage.scrollIntoView({ block: "center" });
  };
  return (
    <a href={`#${passageId}`} onClick={show} className={className}>
      {children}
    </a>
  );
}
