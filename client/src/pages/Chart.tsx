import { ChatSidebar } from "@/components/ChatSidebar";
import { ChartCanvas } from "@/components/ChartCanvas";
import { DealDataPanel } from "@/components/DealDataPanel";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useChartStore } from "@/stores/chartStore";
import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";

export default function Chart() {
  const { currentChartId, setChartData } = useChartStore();
  const [showChatSidebar, setShowChatSidebar] = useState(true);
  const [showDealDataPanel, setShowDealDataPanel] = useState(true);
  
  // All hooks must be called unconditionally at the top level
  const utils = trpc.useUtils();
  const { data: chartData } = trpc.chart.get.useQuery(
    { chartId: currentChartId! },
    { enabled: !!currentChartId }
  );

  const updateEntityMutation = trpc.chart.updateEntity.useMutation({
    onSuccess: () => {
      utils.chart.get.invalidate({ chartId: currentChartId! });
    },
  });
  const deleteEntityMutation = trpc.chart.deleteEntity.useMutation({
    onSuccess: () => {
      utils.chart.get.invalidate({ chartId: currentChartId! });
    },
  });
  const addEntityMutation = trpc.chart.addEntity.useMutation({
    onSuccess: () => {
      utils.chart.get.invalidate({ chartId: currentChartId! });
    },
  });
  const updateRelationshipMutation = trpc.chart.updateRelationship.useMutation({
    onSuccess: () => {
      utils.chart.get.invalidate({ chartId: currentChartId! });
    },
  });
  const deleteRelationshipMutation = trpc.chart.deleteRelationship.useMutation({
    onSuccess: () => {
      utils.chart.get.invalidate({ chartId: currentChartId! });
    },
  });
  const addRelationshipMutation = trpc.chart.addRelationship.useMutation({
    onSuccess: () => {
      utils.chart.get.invalidate({ chartId: currentChartId! });
    },
  });

  const entities = chartData?.chart?.data?.entities || [];
  const relationships = chartData?.chart?.data?.relationships || [];

  // Sync query data to Zustand store so ChartCanvas can react to changes
  useEffect(() => {
    if (chartData?.chart?.data) {
      setChartData(chartData.chart.data);
    }
  }, [chartData, setChartData]);

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Chat Sidebar - collapsible */}
      {showChatSidebar && (
        <div className="w-[300px] min-w-[280px] max-w-[350px] flex-shrink-0">
          <ChatSidebar />
        </div>
      )}

      {/* Chart Canvas - flexible width */}
      <div className="flex-1 relative">
        {/* Toggle buttons */}
        <div className="absolute top-4 left-4 z-10 flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowChatSidebar(!showChatSidebar)}
            className="bg-white shadow-md"
            title={showChatSidebar ? "Hide Chat" : "Show Chat"}
          >
            {showChatSidebar ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </Button>
          {currentChartId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDealDataPanel(!showDealDataPanel)}
              className="bg-white shadow-md"
              title={showDealDataPanel ? "Hide Data Panel" : "Show Data Panel"}
            >
              {showDealDataPanel ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </Button>
          )}
        </div>
        <ChartCanvas />
      </div>

      {/* Deal Data Panel - collapsible */}
      {currentChartId && showDealDataPanel && (
        <div className="w-[320px] min-w-[300px] max-w-[380px] flex-shrink-0">
          <DealDataPanel
            entities={entities}
            relationships={relationships}
            onUpdateEntity={(entityId, updates) => {
              if (!currentChartId) return;
              updateEntityMutation.mutate({ chartId: currentChartId, entityId, updates });
            }}
            onDeleteEntity={(entityId) => {
              if (!currentChartId) return;
              deleteEntityMutation.mutate({ chartId: currentChartId, entityId });
            }}
            onAddEntity={(entity) => {
              if (!currentChartId) return;
              addEntityMutation.mutate({ chartId: currentChartId, entity });
            }}
            onUpdateRelationship={(relationshipId, updates) => {
              if (!currentChartId) return;
              updateRelationshipMutation.mutate({ chartId: currentChartId, relationshipId, updates });
            }}
            onDeleteRelationship={(relationshipId) => {
              if (!currentChartId) return;
              deleteRelationshipMutation.mutate({ chartId: currentChartId, relationshipId });
            }}
            onAddRelationship={(relationship) => {
              if (!currentChartId) return;
              addRelationshipMutation.mutate({ chartId: currentChartId, relationship });
            }}
          />
        </div>
      )}
    </div>
  );
}
