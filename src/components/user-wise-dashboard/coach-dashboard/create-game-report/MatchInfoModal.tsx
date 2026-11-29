"use client";
import React from "react";
import { IconChevronDown } from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MatchInfoModalProps {
  open: boolean;
  formData: {
    homeScore?: number;
    awayScore?: number;
    weather?: string;
    temperature?: string | number;
    matchResult?: string;
    ownTeam?: string;
    opponentTeam?: string;
    [key: string]: unknown;
  };
  setFormData: (data: Record<string, unknown>) => void;
  onConfirm: () => void;
}

const MatchInfoModal = ({ open, formData, setFormData, onConfirm }: MatchInfoModalProps) => {
  const handleChange = (field: string, val: unknown) => {
    setFormData({ ...formData, [field]: val });
  };

  const autoResult =
    formData.ownTeam && formData.opponentTeam
      ? `${formData.ownTeam} ${formData.homeScore ?? 0} X ${formData.awayScore ?? 0} ${formData.opponentTeam}`.toUpperCase()
      : "";

  const isValid = Boolean(formData.weather) && !isNaN(parseFloat(String(formData.temperature ?? "")));

  return (
    <Dialog open={open}>
      <DialogContent
        className="bg-[#0D0D0D] border border-white/10 text-white max-w-lg w-full rounded-2xl p-0 overflow-hidden"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <div className="p-6 space-y-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-white uppercase italic tracking-tight font-orbitron">
              Match Information
            </DialogTitle>
            <DialogDescription className="text-gray-500 text-sm">
              Payment confirmed! Enter the final match details before filling statistics.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {/* Scores */}
            <div className="space-y-2">
              <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                Scores (Home / Away):
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <Input
                    type="number"
                    className="bg-[#161616] border-white/10 text-white h-11 font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                    value={formData.homeScore ?? 0}
                    onChange={(e) => handleChange("homeScore", parseInt(e.target.value, 10) || 0)}
                  />
                  <span className="absolute right-3 top-3 text-gray-500 text-[10px] font-bold uppercase font-orbitron">
                    Home
                  </span>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    className="bg-[#161616] border-white/10 text-white h-11 font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                    value={formData.awayScore ?? 0}
                    onChange={(e) => handleChange("awayScore", parseInt(e.target.value, 10) || 0)}
                  />
                  <span className="absolute right-3 top-3 text-gray-500 text-[10px] font-bold uppercase font-orbitron">
                    Away
                  </span>
                </div>
              </div>
            </div>

            {/* Weather & Temperature */}
            <div className="space-y-2">
              <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                Weather / Temperature: <span className="text-destructive">*</span>
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <select
                    className="w-full bg-[#161616] border border-white/10 text-white h-11 rounded-lg px-3 pr-9 uppercase font-bold appearance-none focus:outline-none focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                    value={formData.weather || ""}
                    onChange={(e) => handleChange("weather", e.target.value)}
                  >
                    <option value="" disabled>Select</option>
                    <option value="SUNNY">SUNNY</option>
                    <option value="CLOUDY">CLOUDY</option>
                    <option value="RAINY">RAINY</option>
                    <option value="WINDY">WINDY</option>
                    <option value="SNOWY">SNOWY</option>
                  </select>
                  <IconChevronDown className="absolute right-3 top-3 text-gray-500 pointer-events-none" size={16} />
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    inputMode="numeric"
                    className="bg-[#161616] border-white/10 text-white h-11 pr-9 font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                    value={formData.temperature ?? ""}
                    placeholder="e.g. 18"
                    onChange={(e) => handleChange("temperature", e.target.value)}
                  />
                  <span className="absolute right-3 top-3 text-gray-500 text-xs font-bold font-orbitron">°C</span>
                </div>
              </div>
            </div>

            {/* Match Result */}
            <div className="space-y-2">
              <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
                Match Result (optional):
              </Label>
              <Input
                className="bg-[#161616] border-white/10 text-white h-11 uppercase font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                value={formData.matchResult || ""}
                placeholder={autoResult || "e.g. MY TEAM 2 X 1 OPPONENT"}
                onChange={(e) => handleChange("matchResult", e.target.value)}
              />
              <p className="text-[10px] text-gray-500">
                Leave empty to auto-generate from teams and score above.
              </p>
            </div>
          </div>

          <Button
            className="w-full h-12 rounded-xl bg-[#00FF62] hover:bg-[#00D150] text-black font-black uppercase tracking-widest transition-all shadow-[0_0_20px_rgba(0,255,98,0.2)] italic font-orbitron disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={onConfirm}
            disabled={!isValid}
          >
            Confirm & Fill Statistics
          </Button>
          {!isValid && (
            <p className="text-xs text-destructive text-center -mt-3">
              Please select weather and enter temperature.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MatchInfoModal;
