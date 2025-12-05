# ChartAI MVP TODO

## Core Features

### Backend & Data Layer
- [x] Install required dependencies (React Flow, elkjs, Zustand, Zod)
- [x] Create database schema for storing charts/diagrams
- [x] Build AI extraction logic with strict JSON schema validation
- [x] Create tRPC procedures for chart generation and updates
- [ ] Implement file upload support (PDF/DOCX/TXT parsing)

### Frontend Interface
- [x] Build chat interface sidebar (left 20-30%, canvas 70-80%)
- [x] Implement React Flow visualization canvas
- [x] Create node components with entity type styling
- [x] Create edge components with relationship type styling
- [x] Integrate elkjs auto-layout engine
- [x] Add "Thinking/Extracting..." loading states

### AI & Extraction
- [x] Define strict entity schema (Corporation, LLC, Partnership, etc.)
- [x] Define strict relationship schema (Equity, Debt, Control, Contractual)
- [x] Implement extraction rules (implicit parents, debt vs equity)
- [ ] Add ownership percentage validation (checksum warnings)
- [x] Support chat-based refinements to existing charts

### Visualization Features
- [x] Auto-layout with elkjs layered algorithm
- [x] Node design with colored headers by entity type
- [x] Flag icons based on jurisdiction
- [x] Edge labels with percentages/amounts
- [x] Smart step routing for edges
- [x] Orphan node handling

### Testing & Validation
- [x] Test with Springfield Foods prompt
- [x] Test with Helios Fund prompt
- [x] Test refinement commands
- [ ] Add ownership percentage validation warnings
- [x] Write vitest tests for core procedures

## Design Improvements

- [x] Center-align entity name, role, and jurisdiction text
- [x] Implement shape-based entity rendering (rectangles for corporations, triangles for partnerships, ovals for individuals)
- [x] Update color scheme to professional monochrome (black borders, white backgrounds)
- [x] Remove colored headers and use cleaner typography

## Smart Edge Routing

- [x] Add left and right handles to all node shapes (rectangle, triangle, oval)
- [x] Extract layer information from ELK layout output
- [x] Implement smart handle selection based on layer positions
- [x] Route debt/control relationships to side handles
- [x] Distribute multiple equity connections to avoid overlap

## Draggable Nodes & Position Persistence

- [x] Update database schema to store node X/Y positions
- [x] Enable node dragging in React Flow
- [x] Save node positions to database when user drags
- [x] Load saved positions on chart retrieval
- [x] Add "Reset Layout" button to re-run ELK auto-layout
- [x] Handle position updates for existing charts

## Text Wrapping & Edge Handle Control

- [x] Fix triangle node text overflow with proper word wrapping
- [x] Constrain text width within triangle boundaries
- [x] Implement edge handle switching UI (context menu or toolbar)
- [x] Store custom edge handle selections in database
- [x] Load saved edge handle configurations on chart retrieval

## UX Improvements

- [x] Remove "Apply Changes" button from edge toolbar
- [x] Make handle selection update instantly on dropdown change
- [x] Enable React Flow edge reconnection (draggable edge endpoints)
- [x] Add onReconnect handler to save new edge connections to database

## Alignment Guides

- [x] Implement snap-to-alignment logic for vertical alignment (same X position)
- [x] Implement snap-to-alignment logic for horizontal alignment (same Y position)
- [x] Show visual guide lines when nodes are close to alignment
- [x] Add snap threshold (e.g., 10px tolerance for snapping)
- [x] Display guide lines only during drag operation

## Edge Handle Improvements

- [x] Fix screen flashing when changing connection points (use optimistic updates)
- [x] Update local edge state immediately without waiting for server response
- [x] Implement smart default handles based on relationship type
- [x] Debt relationships default to side connections (right→left)
- [x] Control/Management relationships default to side connections (right→left)
- [x] Equity relationships default to vertical connections (bottom→top)

## Bug Fixes

- [x] Fix missing edge rendering for debt relationships (Falcon, RedRock)
- [x] Verify right handle exists and is properly positioned on all node types
- [x] Ensure React Flow can find and connect right→left handles

## Deal Data Panel (Right Panel)

- [x] Create right panel component with resizable width
- [x] Add entity list view with all entities from current chart
- [x] Add relationship list view with all relationships
- [x] Implement entity form editor (name, type, jurisdiction, role)
- [x] Implement relationship form editor (type, source, target, percentage, label)
- [x] Add entity CRUD operations (create, update, delete)
- [x] Add relationship CRUD operations (create, update, delete)
- [x] Sync panel edits to diagram in real-time

## Cache Invalidation Bug Fixes

- [x] Add tRPC query invalidation after entity updates
- [x] Add tRPC query invalidation after entity deletes
- [x] Add tRPC query invalidation after relationship updates
- [x] Add tRPC query invalidation after relationship deletes
- [x] Ensure diagram refreshes immediately after CRUD operations

## Document Upload Feature

- [x] Install Docling Python library for document parsing
- [x] Create Python script for text extraction (PDF, DOCX, images)
- [x] Add tRPC procedure for file upload to S3
- [x] Add tRPC procedure for document text extraction
- [x] Build file upload UI component in chat sidebar
- [x] Add drag-and-drop support for documents
- [x] Display extracted text in chat input for review/editing
- [x] Add loading states and error handling
- [x] Test with sample PDF and DOCX legal documents

## Edge/Relationship Bug Fixes

- [x] Debug edge toolbar handle changes causing layout reset
- [x] Fix edge rendering issues when changing connection sides
- [x] Ensure handle changes persist without triggering re-layout
- [x] Verify optimistic updates work correctly for edge changes
- [x] Test edge reconnection and handle switching

## DealDataPanel Sync Bug

- [x] Debug why DealDataPanel changes don't update the graph
- [x] Check data flow from Chart.tsx mutations to ChartCanvas
- [x] Verify cache invalidation triggers ChartCanvas re-render
- [x] Ensure chartData in store updates when mutations succeed
- [x] Test entity and relationship CRUD operations
