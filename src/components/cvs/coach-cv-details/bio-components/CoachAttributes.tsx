"use client";

import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { useCoach } from "@/hooks/useCoach";
import type { ICoachCardStats } from "@/types/coach.type";

/** Labels for the coach attributes, stored as the coach card stats. */
const ATTRIBUTES: { key: keyof ICoachCardStats; label: string }[] = [
  { key: "att", label: "Attacking" },
  { key: "def", label: "Defending" },
  { key: "exp", label: "Experience" },
  { key: "tac", label: "Tactics" },
  { key: "imp", label: "Impact" },
  { key: "lea", label: "Leadership" },
];

const MAX_VALUE = 99;

export const CoachAttributes = ({
  canEdit,
  wrapperClassName = "",
}: {
  canEdit: boolean;
  wrapperClassName?: string;
}) => {
  const { coachData, handleUpdate } = useCoach();
  const stats = coachData.cardStats;
  // Value of the slider being dragged; saved once on release, not on every move.
  const [dragging, setDragging] = useState<{ key: keyof ICoachCardStats; value: number } | null>(null);

  const valueOf = (key: keyof ICoachCardStats) =>
    dragging?.key === key ? dragging.value : Math.min(MAX_VALUE, Math.max(0, stats?.[key] ?? 0));

  const save = (key: keyof ICoachCardStats, value: number) => {
    setDragging(null);
    if (value === (stats?.[key] ?? 0)) return;
    handleUpdate("cardStats", { ...stats, [key]: value });
  };

  return (
    <div className={`p-6 ${wrapperClassName}`}>
      <h2 className="text-lg text-center font-heading font-normal mb-4">Coach Attributes</h2>
      <div className="flex flex-col gap-4 text-sm">
        {ATTRIBUTES.map(({ key, label }) => {
          const value = valueOf(key);
          return (
            <div key={key} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="uppercase text-muted-foreground">{label}</span>
                <span className="font-heading text-primary tabular-nums">{value}</span>
              </div>
              <Slider
                value={[value]}
                min={0}
                max={MAX_VALUE}
                step={1}
                disabled={!canEdit}
                aria-label={label}
                onValueChange={([v]) => setDragging({ key, value: v })}
                onValueCommit={([v]) => save(key, v)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
