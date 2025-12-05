# ChartAI - Corporate Structure Visualization AI

ChartAI is an AI-powered tool designed to extract and visualize complex corporate structures from legal documents and text descriptions. It uses advanced LLMs to parse entity relationships (ownership, debt, control) and renders them as interactive, auto-arranged diagrams.

## Features

- **AI-Powered Extraction**: Automatically parses legal text to identify entities (Corporations, LLCs, Partnerships, etc.) and relationships.
- **Interactive Visualization**: Renders corporate structures using React Flow with automatic layout (elkjs).
- **Smart Routing**: Intelligent edge routing to minimize crossing and improve readability.
- **Chat Interface**: Refine and modify charts using natural language commands.
- **Document Support**: Upload documents for analysis (PDF/Text support via extraction scripts).
- **Export**: Export charts as images for reports and presentations.

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Flow, elkjs
- **Backend**: Node.js, Express, tRPC
- **Database**: Drizzle ORM (SQLite/PostgreSQL compatible schema)
- **AI/ML**: Python (for document extraction), LLM Integration

## Prerequisites

- Node.js (v18+)
- pnpm (v9+)
- Python 3.10+ (for document extraction scripts)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd chartai-mvp
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Set up Environment Variables**
   Create a `.env` file in the root directory and configure your keys:
   ```env
   # AI Configuration
   POE_API_KEY=your_api_key_here
   
   # Database
   DATABASE_URL=file:local.db
   ```

4. **Initialize Database**
   ```bash
   pnpm db:push
   ```

## Running the Application

Start the development server:

```bash
pnpm dev
```

The application will be available at `http://localhost:5000` (or the port specified in your console).

## Project Structure

- `client/`: Frontend React application
  - `src/components/`: UI components and Chart visualization logic
  - `src/lib/`: Utilities, including the layout engine
- `server/`: Backend Express server
  - `routers.ts`: tRPC API definitions
  - `scripts/`: Python scripts for document processing
- `drizzle/`: Database schema and migrations
- `shared/`: Shared types between client and server
