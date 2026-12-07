/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import React, { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PencilIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_STYLES, GK_STYLES, STYLE_ICONS, isGkPosition, stylesFromApi } from "./bioConstants";

const styleIconSrc = (id: string): string => {
  const icon = STYLE_ICONS[id];
  return typeof icon === "string" ? icon : icon?.src || "";
};

const MAX_STYLES = 4;

interface PlayerStylesSectionProps {
  playerData: any;
  handleUpdate: (field: string, value: any) => void;
  canEditBio: boolean;
}

export const PlayerStylesSection = ({
  playerData,
  handleUpdate,
  canEditBio,
}: PlayerStylesSectionProps) => {
  const isGK = isGkPosition(playerData?.position);
  const ACTIVE_STYLES = isGK ? GK_STYLES : ALL_STYLES;
  const savedStyles: string[] = stylesFromApi(playerData?.selectedStyleIds);

  // Selections are kept as a local draft while the dialog is open and saved
  // once with "Save" — ticking a box never calls the API by itself.
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>(savedStyles);

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft(savedStyles);
    setOpen(next);
  };

  const toggleStyle = (id: string) => {
    setDraft((prev) =>
      prev.includes(id)
        ? prev.filter((styleId) => styleId !== id)
        : prev.length < MAX_STYLES
          ? [...prev, id]
          : prev
    );
  };

  const isDraftChanged =
    draft.length !== savedStyles.length || draft.some((id, i) => id !== savedStyles[i]);

  const handleSave = () => {
    if (isDraftChanged) handleUpdate("selectedStyleIds", draft);
    setOpen(false);
  };

  const ALL_KNOWN_STYLES = [...ALL_STYLES, ...GK_STYLES];
  const orderedSelectedStyles = (playerData?.selectedStyleIds || [])
    .map((item: any) => {
      if (!item) return null;
      if (typeof item === "object" && item.id) {
        const found = ALL_KNOWN_STYLES.find((s: any) => s.id === item.id);
        return found || { id: item.id, label: item.label || item.name || item.id };
      }
      const str = String(item).trim();
      const normalizedId = str.toLowerCase().replace(/[\s·]+/g, "-");
      const found = ALL_KNOWN_STYLES.find(
        (s: any) =>
          s.id === str ||
          s.id === normalizedId ||
          s.label.toLowerCase() === str.toLowerCase()
      );
      return found || { id: normalizedId, label: str };
    })
    .filter((s: any): s is { id: string; label: string } => Boolean(s && s.id));

  return (
    <div className="w-full space-y-4 sm:space-y-6 min-w-0 px-2 sm:px-0">
      <div className="text-center w-full min-w-0">
        <div className="flex items-center justify-center gap-2 sm:gap-4 mb-4 sm:mb-6 w-full min-w-0">
          <h3 className="text-xl sm:text-2xl font-bold font-heading truncate">
            {isGK ? "Goalkeeper Style" : "Player Style"}
          </h3>
          {canEditBio && (
            <Dialog open={open} onOpenChange={handleOpenChange}>
              <DialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 sm:h-7 sm:w-7 text-primary hover:bg-primary/10 shrink-0 cursor-pointer"
                >
                  <PencilIcon className="size-3 sm:size-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-cardBg border-border text-foreground w-[95vw] sm:w-125 max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Select {isGK ? "Goalkeeper" : "Player"} Styles (Max {MAX_STYLES})</DialogTitle>
                  <DialogDescription>
                    {draft.length}/{MAX_STYLES} selected
                  </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 py-4">
                  {ACTIVE_STYLES.map((style) => {
                    const checked = draft.includes(style.id);
                    const disabled = !checked && draft.length >= MAX_STYLES;
                    const iconSrc = styleIconSrc(style.id);
                    return (
                      <div key={style.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`style-${style.id}`}
                          checked={checked}
                          onCheckedChange={() => toggleStyle(style.id)}
                          disabled={disabled}
                          className="border-muted-foreground"
                        />
                        <Label
                          htmlFor={`style-${style.id}`}
                          className={cn(
                            "flex items-center gap-2 text-xs sm:text-sm font-medium leading-none cursor-pointer",
                            disabled && "cursor-not-allowed opacity-50"
                          )}
                        >
                          {iconSrc && (
                            <Image src={iconSrc} alt="" width={64} height={64} className="size-8 object-contain shrink-0" />
                          )}
                          {style.label}
                        </Label>
                      </div>
                    );
                  })}
                </div>
                <DialogFooter className="gap-2">
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSave} disabled={!isDraftChanged}>
                    Save
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-2 gap-4 w-full min-w-0">
          {orderedSelectedStyles.map((style: any) => {
            if (!style || !style.id) return null;
            const badgeSrc = styleIconSrc(style.id);
            return (
              <div
                key={style.id}
                className="space-y-2 sm:space-y-4 w-full min-w-0"
              >
                <div className="flex justify-center">
                  {badgeSrc ? (
                    <Image
                      src={badgeSrc}
                      className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-md"
                      alt={style.label}
                      width={200}
                      height={200}
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.srcset = "";
                        target.src = "/placeholder_img.jpg";
                      }}
                    />
                  ) : (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 bg-[#1a2a6c] border-2 border-[#2a3a8c] rotate-45 flex items-center justify-center">
                      <span className="-rotate-45 text-white font-bold text-[8px] sm:text-[9px] text-center px-1 leading-tight">
                        {style.label}
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-xs sm:text-base md:text-lg font-heading truncate w-full px-1">
                  {style.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
