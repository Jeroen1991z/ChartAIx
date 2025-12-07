import { ChatSidebar } from "@/components/ChatSidebar";
import { ChartCanvas } from "@/components/ChartCanvas";
import { DealDataPanel } from "@/components/DealDataPanel";
import { Button } from "@/components/ui/button";
import { useChartStore } from "@/stores/chartStore";
import { useState } from "react";
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";

export default function Chart() {
  const { 
    chartData, 
    updateEntity, 
    deleteEntity, 
    addEntity,
    updateRelationship,
    deleteRelationship,
    addRelationship,
  } = useChartStore();
  
  const [showChatSidebar, setShowChatSidebar] = useState(true);
  const [showDealDataPanel, setShowDealDataPanel] = useState(true);

  const entities = chartData?.entities || [];
  const relationships = chartData?.relationships || [];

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
          {chartData && (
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
      {chartData && showDealDataPanel && (
        <div className="w-[320px] min-w-[300px] max-w-[380px] flex-shrink-0">
          <DealDataPanel
            entities={entities}
            relationships={relationships}
            onUpdateEntity={updateEntity}
            onDeleteEntity={deleteEntity}
            onAddEntity={addEntity}
            onUpdateRelationship={updateRelationship}
            onDeleteRelationship={deleteRelationship}
            onAddRelationship={addRelationship}
          />
        </div>
      )}
    </div>
  );
}
