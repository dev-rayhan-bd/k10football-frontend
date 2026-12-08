import { useState } from "react";
import Image from "next/image";
import { Plus, Trash2 } from "lucide-react";
import CMSField from "@/components/shared/CMSField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import trophyIcon from "@/assets/cvs/id/trofeeIcon.png";
import { useCoach } from "@/hooks/useCoach";

const CURRENT_YEAR = new Date().getFullYear();

/** Entries are stored as "YEAR - TOURNAMENT" strings (see coachSlice cupHistory). */
const splitCup = (cup: string) => {
  const parts = cup.split(" - ");
  return { year: parts[0], title: parts.slice(1).join(" - ") };
};

export const CoachCupHistory = ({
  canEdit,
  wrapperClassName = "",
}: {
  canEdit: boolean;
  wrapperClassName?: string;
}) => {
  const { coachData, handleUpdate } = useCoach();
  const cups: string[] = coachData.cupHistory || [];

  const [newYear, setNewYear] = useState(String(CURRENT_YEAR));
  const [newTitle, setNewTitle] = useState("");

  const save = (next: string[]) => handleUpdate("cupHistory", next);

  const yearNum = Number(newYear);
  // The backend stores the year as a number and requires a tournament name.
  const yearValid = Number.isInteger(yearNum) && yearNum >= 1900 && yearNum <= CURRENT_YEAR + 1;
  const canAdd = yearValid && newTitle.trim().length > 0;

  const addCup = () => {
    if (!canAdd) return;
    save([...cups, `${yearNum} - ${newTitle.trim()}`]);
    setNewTitle("");
    setNewYear(String(CURRENT_YEAR));
  };

  return (
    <div className={`p-6 ${wrapperClassName}`}>
      <h2 className="text-lg text-center font-heading font-normal mb-4">
        CUP PLAYED
      </h2>
      {cups.length === 0 && !canEdit && (
        <p className="text-center text-sm text-muted-foreground">No cups added.</p>
      )}
      {cups.length > 0 && (
        <div className="space-y-6 border-l-2 border-green-600 pl-4 mt-6">
          {cups.map((cup: string, index: number) => {
            const { year, title } = splitCup(cup);

            return (
              <div key={`${cup}-${index}`} className="flex gap-4 items-center">
                <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                  <Image
                    src={trophyIcon}
                    alt="Achievement"
                    width={36}
                    height={36}
                    className="object-contain drop-shadow-md"
                  />
                </div>
                <div className="flex flex-col gap-0.5 w-full min-w-0">
                  <CMSField
                    value={year}
                    onUpdate={(val) => {
                      const y = parseInt(String(val), 10);
                      if (!Number.isInteger(y)) return;
                      save(cups.map((c, i) => (i === index ? `${y} - ${title}` : c)));
                    }}
                    canEdit={canEdit}
                    isNumeric
                    className="text-xs font-black text-primary/80 tracking-widest leading-relaxed uppercase"
                    inputClassName="text-xs font-black py-0.5 uppercase"
                  />
                  <CMSField
                    value={title}
                    onUpdate={(val) => {
                      const t = String(val).trim();
                      if (!t) return;
                      save(cups.map((c, i) => (i === index ? `${year} - ${t}` : c)));
                    }}
                    canEdit={canEdit}
                    type="textarea"
                    className="text-sm md:text-base text-gray-400 leading-relaxed tracking-tight uppercase"
                    inputClassName="text-base font-black min-h-[40px] py-1 uppercase"
                  />
                </div>
                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 text-destructive hover:bg-destructive/10"
                    onClick={() => save(cups.filter((_, i) => i !== index))}
                    aria-label={`Remove ${title}`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {canEdit && (
        <form
          className="flex flex-col gap-2 pt-6"
          onSubmit={(e) => {
            e.preventDefault();
            addCup();
          }}
        >
          <div className="flex gap-2">
            <Input
              type="number"
              inputMode="numeric"
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
              min={1900}
              max={CURRENT_YEAR + 1}
              aria-label="Year"
              className="w-24 shrink-0"
            />
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tournament / cup name"
              aria-label="Tournament"
              className="flex-1 min-w-0"
            />
          </div>
          {!yearValid && (
            <p className="text-xs text-destructive">Enter a year between 1900 and {CURRENT_YEAR + 1}.</p>
          )}
          <Button type="submit" variant="outline" size="sm" disabled={!canAdd}>
            <Plus className="size-4" /> Add Cup
          </Button>
        </form>
      )}
    </div>
  );
};
