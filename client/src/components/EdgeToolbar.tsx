import { useState } from "react";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { X } from "lucide-react";

interface EdgeToolbarProps {
  edgeId: string;
  sourceHandle: string;
  targetHandle: string;
  onUpdate: (edgeId: string, sourceHandle: string, targetHandle: string) => void;
  onClose: () => void;
}

export function EdgeToolbar({
  edgeId,
  sourceHandle,
  targetHandle,
  onUpdate,
  onClose,
}: EdgeToolbarProps) {
  const [currentSourceHandle, setCurrentSourceHandle] = useState(sourceHandle);
  const [currentTargetHandle, setCurrentTargetHandle] = useState(targetHandle);

  const handleSourceChange = (value: string) => {
    setCurrentSourceHandle(value);
    onUpdate(edgeId, value, currentTargetHandle);
  };

  const handleTargetChange = (value: string) => {
    setCurrentTargetHandle(value);
    onUpdate(edgeId, currentSourceHandle, value);
  };

  return (
    <div className="absolute top-20 right-4 z-50 bg-white border-2 border-gray-300 rounded-lg shadow-xl p-4 min-w-[280px]">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">Edit Connection Points</h3>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-gray-700 mb-1 block">
            Source Handle
          </label>
          <Select value={currentSourceHandle} onValueChange={handleSourceChange}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="top">Top</SelectItem>
              <SelectItem value="bottom">Bottom</SelectItem>
              <SelectItem value="left-source">Left</SelectItem>
              <SelectItem value="right-source">Right</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-xs font-medium text-gray-700 mb-1 block">
            Target Handle
          </label>
          <Select value={currentTargetHandle} onValueChange={handleTargetChange}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="top">Top</SelectItem>
              <SelectItem value="bottom">Bottom</SelectItem>
              <SelectItem value="left">Left</SelectItem>
              <SelectItem value="right">Right</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="text-xs text-gray-500 text-center mt-1">
          Changes apply instantly
        </div>
      </div>
    </div>
  );
}
