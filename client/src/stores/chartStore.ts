import { create } from "zustand";
import type { ChartData } from "@/types/chartTypes";

interface ChartState {
  chartData: ChartData | null;
  isGenerating: boolean;
  setChartData: (data: ChartData | null) => void;
  setIsGenerating: (generating: boolean) => void;
  updateEntity: (entityId: string, updates: Partial<ChartData["entities"][0]>) => void;
  deleteEntity: (entityId: string) => void;
  addEntity: (entity: Omit<ChartData["entities"][0], "id">) => void;
  updateRelationship: (relationshipId: string, updates: Partial<ChartData["relationships"][0]>) => void;
  deleteRelationship: (relationshipId: string) => void;
  addRelationship: (relationship: Omit<ChartData["relationships"][0], "id">) => void;
  updateNodePosition: (entityId: string, x: number, y: number) => void;
  resetLayout: () => void;
}

export const useChartStore = create<ChartState>((set) => ({
  chartData: null,
  isGenerating: false,
  
  setChartData: (data) => set({ chartData: data }),
  setIsGenerating: (generating) => set({ isGenerating: generating }),
  
  updateEntity: (entityId, updates) =>
    set((state) => {
      if (!state.chartData) return state;
      return {
        chartData: {
          ...state.chartData,
          entities: state.chartData.entities.map((e) =>
            e.id === entityId ? { ...e, ...updates } : e
          ),
        },
      };
    }),
    
  deleteEntity: (entityId) =>
    set((state) => {
      if (!state.chartData) return state;
      return {
        chartData: {
          ...state.chartData,
          entities: state.chartData.entities.filter((e) => e.id !== entityId),
          relationships: state.chartData.relationships.filter(
            (r) => r.source !== entityId && r.target !== entityId
          ),
        },
      };
    }),
    
  addEntity: (entity) =>
    set((state) => {
      if (!state.chartData) return state;
      const newEntity = {
        ...entity,
        id: `entity-${Date.now()}`,
      };
      return {
        chartData: {
          ...state.chartData,
          entities: [...state.chartData.entities, newEntity],
        },
      };
    }),
    
  updateRelationship: (relationshipId, updates) =>
    set((state) => {
      if (!state.chartData) return state;
      return {
        chartData: {
          ...state.chartData,
          relationships: state.chartData.relationships.map((r) =>
            r.id === relationshipId ? { ...r, ...updates } : r
          ),
        },
      };
    }),
    
  deleteRelationship: (relationshipId) =>
    set((state) => {
      if (!state.chartData) return state;
      return {
        chartData: {
          ...state.chartData,
          relationships: state.chartData.relationships.filter(
            (r) => r.id !== relationshipId
          ),
        },
      };
    }),
    
  addRelationship: (relationship) =>
    set((state) => {
      if (!state.chartData) return state;
      const newRelationship = {
        ...relationship,
        id: `rel-${Date.now()}`,
      };
      return {
        chartData: {
          ...state.chartData,
          relationships: [...state.chartData.relationships, newRelationship],
        },
      };
    }),
    
  updateNodePosition: (entityId, x, y) =>
    set((state) => {
      if (!state.chartData) return state;
      return {
        chartData: {
          ...state.chartData,
          entities: state.chartData.entities.map((e) =>
            e.id === entityId ? { ...e, x, y } : e
          ),
        },
      };
    }),
    
  resetLayout: () =>
    set((state) => {
      if (!state.chartData) return state;
      return {
        chartData: {
          ...state.chartData,
          entities: state.chartData.entities.map((e) => ({
            ...e,
            x: undefined,
            y: undefined,
          })),
        },
      };
    }),
}));
