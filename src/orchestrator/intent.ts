// =============================================================
// FILE: orchestrator/intent.ts
// Purpose: Deterministic intent router (QA | ACTION | MIXED)
// =============================================================

export type Intent = "QA" | "ACTION" | "MIXED";

export type ScreenSummary = {
  key_roles?: string[]; // e.g., ["button","search box","textbox"]
};

const ACTION_VERBS = /\b(open|click|double click|right click|press|type|paste|search|go to|navigate|scroll|submit|login|sign in|download|install|close|drag|drop)\b/i;
const QA_WORDS = /\b(who|what|when|where|why|how many|how much|define|explain|price|weather|stock|sunset)\b/i;
const TARGET_NOUNS = /\b(button|tab|link|icon|menu|field|textbox|address bar|search bar)\b/i;
const URL_OR_APP = /(https?:\/\/|\.com|youtube|amazon|chrome|edge|settings|explorer|vs code)/i;

export function classifyIntent(userText: string, screen: ScreenSummary = {}): Intent {
  const t = userText.toLowerCase();
  const hasActionVerb = ACTION_VERBS.test(t);
  const hasQAWord = QA_WORDS.test(t);
  const hasTargetNoun = TARGET_NOUNS.test(t);
  const hasURLorApp = URL_OR_APP.test(t);
  const screenHasActionable = !!screen.key_roles?.some((r) => /button|link|search|input|textbox/i.test(r));

  const actionScore = (hasActionVerb ? 2 : 0) + (hasTargetNoun ? 1 : 0) + (hasURLorApp ? 1 : 0) + (screenHasActionable ? 1 : 0);
  const qaScore = hasQAWord ? 2 : 0;

  if (actionScore > 0 && qaScore > 0) return "MIXED";
  if (actionScore > 0) return "ACTION";
  if (qaScore > 0) return "QA";
  if (screenHasActionable && /\b(ok|do it|go|next)\b/i.test(t)) return "ACTION";
  return "QA";
}

