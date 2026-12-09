import type { DangerLevel } from "~/types/intune";

export interface DangerLevelStyle {
  label: string;
  rank: string;
  glyph: string;
  text: string;
  dot: string;
  rule: string;
  bar: string;
  badge: string;
  card: string;
  cardSelected: string;
  checkbox: string;
}

/**
 * Single source of truth for risk-tier visual presentation across category
 * cards, severity section headers, and the deletion preview table.
 */
export const DANGER_LEVEL_STYLES: Record<DangerLevel, DangerLevelStyle> = {
  low: {
    label: "Low",
    rank: "P1",
    glyph: "●",
    text: "text-[var(--low-green)]",
    dot: "bg-[var(--low-green)] shadow-[0_0_8px_var(--low-green-glow)]",
    rule: "bg-[var(--low-green)]/20",
    bar: "bg-[#4ade80]",
    badge: "badge badge-low",
    card: "card-category card-category-low",
    cardSelected: "card-category card-category-low selected",
    checkbox: "checkbox-terminal",
  },
  medium: {
    label: "Medium",
    rank: "P2",
    glyph: "■",
    text: "text-[var(--medium-amber)]",
    dot: "bg-[var(--medium-amber)] shadow-[0_0_8px_var(--medium-amber-glow)]",
    rule: "bg-[var(--medium-amber)]/20",
    bar: "bg-[#facc15]",
    badge: "badge badge-medium",
    card: "card-category card-category-medium",
    cardSelected: "card-category card-category-medium selected",
    checkbox: "checkbox-terminal checkbox-warning",
  },
  high: {
    label: "High",
    rank: "P3",
    glyph: "▲",
    text: "text-[var(--high-orange)]",
    dot: "bg-[var(--high-orange)] shadow-[0_0_8px_var(--high-orange-glow)]",
    rule: "bg-[var(--high-orange)]/20",
    bar: "bg-[#fb923c]",
    badge: "badge badge-high",
    card: "card-category card-category-high",
    cardSelected: "card-category card-category-high selected",
    checkbox: "checkbox-terminal checkbox-orange",
  },
  critical: {
    label: "Critical",
    rank: "P4",
    glyph: "◆",
    text: "text-[var(--critical-red)]",
    dot: "bg-[var(--critical-red)] shadow-[0_0_8px_var(--critical-red-glow)]",
    rule: "bg-[var(--critical-red)]/20",
    bar: "bg-[#f87171]",
    badge: "badge badge-critical",
    card: "card-category card-category-critical",
    cardSelected: "card-category card-category-critical selected",
    checkbox: "checkbox-terminal checkbox-danger",
  },
};
