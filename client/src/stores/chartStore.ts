import { create } from "zustand";
import type { ChartData } from "../../../shared/chartTypes";

interface ChartState {
  currentChartId: number | null;
  chartData: ChartData | null;
  isGenerating: boolean;
  setCurrentChartId: (id: number | null) => void;
  setChartData: (data: ChartData | null) => void;
  setIsGenerating: (generating: boolean) => void;
}

export const useChartStore = create<ChartState>((set) => ({
  currentChartId: null,
  chartData: null,
  isGenerating: false,
  setCurrentChartId: (id) => set({ currentChartId: id }),
  setChartData: (data) => set({ chartData: data }),
  setIsGenerating: (generating) => set({ isGenerating: generating }),
}));
