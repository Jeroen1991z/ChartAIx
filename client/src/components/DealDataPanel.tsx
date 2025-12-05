import { useState } from "react";
import type { Entity, Relationship } from "../../../shared/chartTypes";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Pencil, Trash2, Plus } from "lucide-react";

interface DealDataPanelProps {
  entities: Entity[];
  relationships: Relationship[];
  onUpdateEntity: (entityId: string, updates: Partial<Entity>) => void;
  onDeleteEntity: (entityId: string) => void;
  onAddEntity: (entity: Omit<Entity, "id">) => void;
  onUpdateRelationship: (relationshipId: string, updates: Partial<Relationship>) => void;
  onDeleteRelationship: (relationshipId: string) => void;
  onAddRelationship: (relationship: Omit<Relationship, "id">) => void;
}

export function DealDataPanel({
  entities,
  relationships,
  onUpdateEntity,
  onDeleteEntity,
  onAddEntity,
  onUpdateRelationship,
  onDeleteRelationship,
  onAddRelationship,
}: DealDataPanelProps) {
  const [editingEntity, setEditingEntity] = useState<string | null>(null);
  const [editingRelationship, setEditingRelationship] = useState<string | null>(null);
  const [newEntity, setNewEntity] = useState<Partial<Entity>>({});
  const [newRelationship, setNewRelationship] = useState<Partial<Relationship>>({});
  const [showAddEntity, setShowAddEntity] = useState(false);
  const [showAddRelationship, setShowAddRelationship] = useState(false);

  const handleSaveEntity = (entityId: string, updates: Partial<Entity>) => {
    onUpdateEntity(entityId, updates);
    setEditingEntity(null);
  };

  const handleAddEntity = () => {
    if (newEntity.name && newEntity.type) {
      onAddEntity({
        name: newEntity.name,
        type: newEntity.type as Entity["type"],
        jurisdiction: newEntity.jurisdiction || "",
        role: newEntity.role,
      });
      setNewEntity({});
      setShowAddEntity(false);
    }
  };

  const handleSaveRelationship = (relationshipId: string, updates: Partial<Relationship>) => {
    onUpdateRelationship(relationshipId, updates);
    setEditingRelationship(null);
  };

  const handleAddRelationship = () => {
    if (newRelationship.source && newRelationship.target && newRelationship.type) {
      const relType = newRelationship.type as Relationship["type"];
      onAddRelationship({
        source: newRelationship.source,
        target: newRelationship.target,
        type: relType,
        style: relType === "Equity" ? "Solid" : relType === "Debt" ? "Dotted" : "Dashed",
        percentage: newRelationship.percentage,
        label: newRelationship.label,
      });
      setNewRelationship({});
      setShowAddRelationship(false);
    }
  };

  return (
    <div className="w-full border-l border-gray-200 bg-white overflow-y-auto h-full">
      <div className="p-4">
        <h2 className="text-lg font-bold mb-4">Deal Data</h2>
        
        <Tabs defaultValue="entities" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="entities">Entities</TabsTrigger>
            <TabsTrigger value="relationships">Relationships</TabsTrigger>
          </TabsList>

          <TabsContent value="entities" className="space-y-4">
            <Button
              onClick={() => setShowAddEntity(!showAddEntity)}
              className="w-full"
              variant="outline"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Entity
            </Button>

            {showAddEntity && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">New Entity</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label>Name</Label>
                    <Input
                      value={newEntity.name || ""}
                      onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                      placeholder="Entity name"
                    />
                  </div>
                  <div>
                    <Label>Type</Label>
                    <Select
                      value={newEntity.type}
                      onValueChange={(value) => setNewEntity({ ...newEntity, type: value as Entity["type"] })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Corporation">Corporation</SelectItem>
                        <SelectItem value="LLC">LLC</SelectItem>
                        <SelectItem value="Partnership">Partnership</SelectItem>
                        <SelectItem value="LP">LP</SelectItem>
                        <SelectItem value="LLP">LLP</SelectItem>
                        <SelectItem value="Individual">Individual</SelectItem>
                        <SelectItem value="Trust">Trust</SelectItem>
                        <SelectItem value="Fund">Fund</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Jurisdiction</Label>
                    <Input
                      value={newEntity.jurisdiction || ""}
                      onChange={(e) => setNewEntity({ ...newEntity, jurisdiction: e.target.value })}
                      placeholder="e.g., Delaware, UK"
                    />
                  </div>
                  <div>
                    <Label>Role (optional)</Label>
                    <Input
                      value={newEntity.role || ""}
                      onChange={(e) => setNewEntity({ ...newEntity, role: e.target.value })}
                      placeholder="e.g., Topco, Bidco"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleAddEntity} size="sm" className="flex-1">
                      Save
                    </Button>
                    <Button
                      onClick={() => {
                        setShowAddEntity(false);
                        setNewEntity({});
                      }}
                      size="sm"
                      variant="outline"
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="space-y-2">
              {entities.map((entity) => (
                <EntityCard
                  key={entity.id}
                  entity={entity}
                  isEditing={editingEntity === entity.id}
                  onEdit={() => setEditingEntity(entity.id)}
                  onSave={(updates) => handleSaveEntity(entity.id, updates)}
                  onCancel={() => setEditingEntity(null)}
                  onDelete={() => onDeleteEntity(entity.id)}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="relationships" className="space-y-4">
            <Button
              onClick={() => setShowAddRelationship(!showAddRelationship)}
              className="w-full"
              variant="outline"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Relationship
            </Button>

            {showAddRelationship && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">New Relationship</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label>Source Entity</Label>
                    <Select
                      value={newRelationship.source}
                      onValueChange={(value) => setNewRelationship({ ...newRelationship, source: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select source" />
                      </SelectTrigger>
                      <SelectContent>
                        {entities.map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            {e.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Target Entity</Label>
                    <Select
                      value={newRelationship.target}
                      onValueChange={(value) => setNewRelationship({ ...newRelationship, target: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select target" />
                      </SelectTrigger>
                      <SelectContent>
                        {entities.map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            {e.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Type</Label>
                    <Select
                      value={newRelationship.type}
                      onValueChange={(value) => setNewRelationship({ ...newRelationship, type: value as Relationship["type"] })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Equity">Equity</SelectItem>
                        <SelectItem value="Debt">Debt</SelectItem>
                        <SelectItem value="Control">Control</SelectItem>
                        <SelectItem value="Contractual">Contractual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Percentage (optional)</Label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={newRelationship.percentage || ""}
                      onChange={(e) => setNewRelationship({ ...newRelationship, percentage: parseFloat(e.target.value) })}
                      placeholder="e.g., 65"
                    />
                  </div>
                  <div>
                    <Label>Label (optional)</Label>
                    <Input
                      value={newRelationship.label || ""}
                      onChange={(e) => setNewRelationship({ ...newRelationship, label: e.target.value })}
                      placeholder="e.g., £60m PIK Notes"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleAddRelationship} size="sm" className="flex-1">
                      Save
                    </Button>
                    <Button
                      onClick={() => {
                        setShowAddRelationship(false);
                        setNewRelationship({});
                      }}
                      size="sm"
                      variant="outline"
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="space-y-2">
              {relationships.map((relationship) => (
                <RelationshipCard
                  key={relationship.id}
                  relationship={relationship}
                  entities={entities}
                  isEditing={editingRelationship === relationship.id}
                  onEdit={() => setEditingRelationship(relationship.id)}
                  onSave={(updates) => handleSaveRelationship(relationship.id, updates)}
                  onCancel={() => setEditingRelationship(null)}
                  onDelete={() => onDeleteRelationship(relationship.id)}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

interface EntityCardProps {
  entity: Entity;
  isEditing: boolean;
  onEdit: () => void;
  onSave: (updates: Partial<Entity>) => void;
  onCancel: () => void;
  onDelete: () => void;
}

function EntityCard({ entity, isEditing, onEdit, onSave, onCancel, onDelete }: EntityCardProps) {
  const [editData, setEditData] = useState(entity);

  if (isEditing) {
    return (
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div>
            <Label>Name</Label>
            <Input
              value={editData.name}
              onChange={(e) => setEditData({ ...editData, name: e.target.value })}
            />
          </div>
          <div>
            <Label>Type</Label>
            <Select
              value={editData.type}
              onValueChange={(value) => setEditData({ ...editData, type: value as Entity["type"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Corporation">Corporation</SelectItem>
                <SelectItem value="LLC">LLC</SelectItem>
                <SelectItem value="Partnership">Partnership</SelectItem>
                <SelectItem value="LP">LP</SelectItem>
                <SelectItem value="LLP">LLP</SelectItem>
                <SelectItem value="Individual">Individual</SelectItem>
                <SelectItem value="Trust">Trust</SelectItem>
                <SelectItem value="Fund">Fund</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Jurisdiction</Label>
            <Input
              value={editData.jurisdiction || ""}
              onChange={(e) => setEditData({ ...editData, jurisdiction: e.target.value })}
            />
          </div>
          <div>
            <Label>Role</Label>
            <Input
              value={editData.role || ""}
              onChange={(e) => setEditData({ ...editData, role: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={() => onSave(editData)} size="sm" className="flex-1">
              Save
            </Button>
            <Button onClick={onCancel} size="sm" variant="outline" className="flex-1">
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="font-semibold text-sm">{entity.name}</div>
            <div className="text-xs text-gray-600 mt-1">
              {entity.type}
              {entity.jurisdiction && ` • ${entity.jurisdiction}`}
            </div>
            {entity.role && (
              <div className="text-xs text-gray-500 italic mt-1">({entity.role})</div>
            )}
          </div>
          <div className="flex gap-1">
            <Button onClick={onEdit} size="sm" variant="ghost" className="h-8 w-8 p-0">
              <Pencil className="w-3 h-3" />
            </Button>
            <Button onClick={onDelete} size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-600">
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface RelationshipCardProps {
  relationship: Relationship;
  entities: Entity[];
  isEditing: boolean;
  onEdit: () => void;
  onSave: (updates: Partial<Relationship>) => void;
  onCancel: () => void;
  onDelete: () => void;
}

function RelationshipCard({
  relationship,
  entities,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onDelete,
}: RelationshipCardProps) {
  const [editData, setEditData] = useState(relationship);

  const sourceEntity = entities.find((e) => e.id === relationship.source);
  const targetEntity = entities.find((e) => e.id === relationship.target);

  if (isEditing) {
    return (
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div>
            <Label>Source</Label>
            <Select
              value={editData.source}
              onValueChange={(value) => setEditData({ ...editData, source: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {entities.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Target</Label>
            <Select
              value={editData.target}
              onValueChange={(value) => setEditData({ ...editData, target: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {entities.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Type</Label>
            <Select
              value={editData.type}
              onValueChange={(value) => setEditData({ ...editData, type: value as Relationship["type"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Equity">Equity</SelectItem>
                <SelectItem value="Debt">Debt</SelectItem>
                <SelectItem value="Control">Control</SelectItem>
                <SelectItem value="Contractual">Contractual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Percentage</Label>
            <Input
              type="number"
              min="0"
              max="100"
              value={editData.percentage || ""}
              onChange={(e) => setEditData({ ...editData, percentage: parseFloat(e.target.value) || undefined })}
            />
          </div>
          <div>
            <Label>Label</Label>
            <Input
              value={editData.label || ""}
              onChange={(e) => setEditData({ ...editData, label: e.target.value || undefined })}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={() => onSave(editData)} size="sm" className="flex-1">
              Save
            </Button>
            <Button onClick={onCancel} size="sm" variant="outline" className="flex-1">
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="text-xs text-gray-600">
              {sourceEntity?.name || "Unknown"} → {targetEntity?.name || "Unknown"}
            </div>
            <div className="font-semibold text-sm mt-1">{relationship.type}</div>
            {relationship.percentage && (
              <div className="text-xs text-gray-600 mt-1">{relationship.percentage}%</div>
            )}
            {relationship.label && (
              <div className="text-xs text-gray-600 mt-1">{relationship.label}</div>
            )}
          </div>
          <div className="flex gap-1">
            <Button onClick={onEdit} size="sm" variant="ghost" className="h-8 w-8 p-0">
              <Pencil className="w-3 h-3" />
            </Button>
            <Button onClick={onDelete} size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-600">
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
