"use client";
import React from "react";
import { IconChevronDown, IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MatchInfoFormProps {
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
  onBack: () => void;
  onContinue: () => void;
}

const MatchInfoForm = ({ formData, setFormData, onBack, onContinue }: MatchInfoFormProps) => {
  const handleChange = (field: string, val: unknown) => {
    setFormData({ ...formData, [field]: val });
  };

  const autoResult =
    formData.ownTeam && formData.opponentTeam
      ? `${formData.ownTeam} ${formData.homeScore ?? 0} X ${formData.awayScore ?? 0} ${formData.opponentTeam}`.toUpperCase()
      : "";

  const getMissing = () => {
    const missing: string[] = [];
    if (!formData.weather) missing.push("Weather");
    const temp = parseFloat(String(formData.temperature ?? ""));
    if (isNaN(temp)) missing.push("Temperature");
    return missing;
  };
  const missing = getMissing();

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white uppercase tracking-tighter italic font-orbitron">
          Match Information
        </h1>
        <p className="text-gray-500 text-sm italic">
          Enter scores and conditions now that the match is complete
        </p>
      </div>

      <div className="p-8 rounded-3xl border border-white/10 bg-[#0D0D0D] space-y-8 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#00FF62]/10 border border-[#00FF62] flex items-center justify-center">
            <IconCheck size={18} className="text-[#00FF62]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white uppercase italic tracking-tight font-orbitron">
            Post-Match Details
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Scores */}
          <div className="space-y-2 md:col-span-2">
            <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              Scores (Home / Away):
            </Label>
            <div className="grid grid-cols-2 gap-4">
              <div className="relative">
                <Input
                  type="number"
                  className="bg-[#161616] border-white/10 text-white h-12 font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                  value={formData.homeScore ?? 0}
                  placeholder="Home"
                  onChange={(e) => handleChange("homeScore", parseInt(e.target.value, 10) || 0)}
                />
                <span className="absolute right-4 top-3.5 text-gray-500 text-[10px] font-bold uppercase font-orbitron">
                  Home
                </span>
              </div>
              <div className="relative">
                <Input
                  type="number"
                  className="bg-[#161616] border-white/10 text-white h-12 font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                  value={formData.awayScore ?? 0}
                  placeholder="Away"
                  onChange={(e) => handleChange("awayScore", parseInt(e.target.value, 10) || 0)}
                />
                <span className="absolute right-4 top-3.5 text-gray-500 text-[10px] font-bold uppercase font-orbitron">
                  Away
                </span>
              </div>
            </div>
          </div>

          {/* Weather */}
          <div className="space-y-2">
            <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              Weather:
            </Label>
            <div className="relative">
              <select
                className="w-full bg-[#161616] border border-white/10 text-white h-12 rounded-lg px-4 pr-10 uppercase font-bold appearance-none focus:outline-none focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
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
              <IconChevronDown className="absolute right-4 top-3.5 text-gray-500 pointer-events-none" size={18} />
            </div>
          </div>

          {/* Temperature */}
          <div className="space-y-2">
            <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              Temperature:
            </Label>
            <div className="relative">
              <Input
                type="number"
                inputMode="numeric"
                className="bg-[#161616] border-white/10 text-white h-12 pr-10 font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
                value={formData.temperature ?? ""}
                placeholder="e.g. 18"
                onChange={(e) => handleChange("temperature", e.target.value)}
              />
              <span className="absolute right-4 top-3.5 text-gray-500 text-xs font-bold font-orbitron">°C</span>
            </div>
          </div>

          {/* Match Result */}
          <div className="space-y-2 md:col-span-2">
            <Label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">
              Match Result (optional):
            </Label>
            <Input
              className="bg-[#161616] border-white/10 text-white h-12 uppercase font-bold focus:border-[#00FF62] focus:ring-1 focus:ring-[#00FF62]"
              value={formData.matchResult || ""}
              placeholder={autoResult || "e.g. MY TEAM 2 X 1 OPPONENT"}
              onChange={(e) => handleChange("matchResult", e.target.value)}
            />
            <p className="text-[10px] text-gray-500">
              Leave empty to auto-generate from teams and score above.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 pt-8">
        <Button
          variant="outline"
          className="flex-1 h-14 rounded-xl border-white/10 bg-transparent text-white font-black uppercase tracking-widest hover:bg-white/10 transition-all italic font-orbitron min-w-0"
          onClick={onBack}
        >
          Back
        </Button>
        <Button
          className="flex-1 h-14 rounded-xl bg-[#00FF62] hover:bg-[#00D150] text-black font-black uppercase tracking-widest transition-all shadow-[0_0_20px_rgba(0,255,98,0.2)] italic font-orbitron disabled:opacity-50 disabled:cursor-not-allowed min-w-0"
          onClick={onContinue}
          disabled={missing.length > 0}
        >
          Continue
        </Button>
      </div>
      {missing.length > 0 && (
        <p className="text-xs text-destructive text-right -mt-4">
          Please fill in: {missing.join(", ")}
        </p>
      )}
    </div>
  );
};

export default MatchInfoForm;
