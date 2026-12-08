/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import CMSField from "@/components/shared/CMSField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCoach } from "@/hooks/useCoach";
import { LANGUAGE_LEVELS, languageLevelLabel } from "./constants";

export const CoachLanguages = ({ canEdit }: { canEdit: boolean }) => {
  const { coachData, handleUpdate } = useCoach();
  const languages: any[] = coachData.languages || [];

  const [newName, setNewName] = useState("");
  const [newLevel, setNewLevel] = useState<string>("Fluent");

  const save = (next: any[]) => handleUpdate("languages", next);

  const updateAt = (idx: number, patch: Record<string, string>) =>
    save(languages.map((lang, i) => (i === idx ? { ...lang, ...patch } : lang)));

  const removeAt = (idx: number) => save(languages.filter((_, i) => i !== idx));

  const trimmedName = newName.trim();
  const isDuplicate = languages.some(
    (lang) => String(lang.name || "").trim().toLowerCase() === trimmedName.toLowerCase()
  );

  const addLanguage = () => {
    if (!trimmedName || isDuplicate) return;
    save([...languages, { name: trimmedName, level: newLevel }]);
    setNewName("");
    setNewLevel("Fluent");
  };

  return (
    <div className="p-6 order-1 xl:order-2">
      <h2 className="text-lg text-center font-heading font-normal mb-4">
        Languages
      </h2>
      <div className="flex flex-col gap-2 text-sm">
        {languages.length === 0 && !canEdit && (
          <p className="text-center text-muted-foreground">No languages added.</p>
        )}
        {languages.map((lang: any, idx: number) => (
          <div
            key={`${lang.name}-${idx}`}
            className="flex justify-between items-center border-b pb-2 gap-2 w-full overflow-hidden"
          >
            <CMSField
              value={lang.name}
              onUpdate={(val) => {
                const name = String(val).trim();
                if (name) updateAt(idx, { name });
              }}
              canEdit={canEdit}
              className="w-1/2"
            />
            <CMSField
              value={languageLevelLabel(lang.level)}
              onUpdate={(val) => updateAt(idx, { level: String(val) })}
              canEdit={canEdit}
              type="select"
              options={[...LANGUAGE_LEVELS]}
              className="flex-1 justify-end"
              inputClassName="text-right"
            />
            {canEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 text-destructive hover:bg-destructive/10"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${lang.name}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        ))}

        {canEdit && (
          <form
            className="flex flex-col gap-2 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              addLanguage();
            }}
          >
            <div className="flex gap-2">
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Add a language"
                aria-label="New language"
                className="flex-1 min-w-0"
              />
              <Select value={newLevel} onValueChange={setNewLevel}>
                <SelectTrigger className="w-32 shrink-0" aria-label="Level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGE_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isDuplicate && trimmedName && (
              <p className="text-xs text-destructive">{trimmedName} is already in the list.</p>
            )}
            <Button type="submit" variant="outline" size="sm" disabled={!trimmedName || isDuplicate}>
              <Plus className="size-4" /> Add Language
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
