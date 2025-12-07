import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Send, Paperclip, FileText, X } from "lucide-react";
import { useChartStore } from "@/stores/chartStore";
import { extractChartFromText, extractChartFromImages, refineChart } from "@/lib/aiExtraction";
import { extractTextFromDocument, isSupportedFile, isImageFile, getAcceptString, fileToBase64, getMimeType } from "@/lib/documentExtraction";
import { Streamdown } from "streamdown";

const MAX_FILES = 5;

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function ChatSidebar() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  
  const { chartData, setChartData, isGenerating, setIsGenerating } = useChartStore();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFiles(files);
  };

  const handleFiles = (files: File[]) => {
    const validFiles = files.filter(file => {
      if (!isSupportedFile(file)) {
        setMessages(prev => [...prev, {
          role: "assistant",
          content: `❌ Unsupported file type: ${file.name}`
        }]);
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    setSelectedFiles(prev => {
      const combined = [...prev, ...validFiles];
      if (combined.length > MAX_FILES) {
        setMessages(prev => [...prev, {
          role: "assistant",
          content: `⚠️ Maximum ${MAX_FILES} files allowed. Only first ${MAX_FILES} files kept.`
        }]);
        return combined.slice(0, MAX_FILES);
      }
      return combined;
    });
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (dropZoneRef.current && !dropZoneRef.current.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const clearSelectedFiles = () => {
    setSelectedFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    if ((!input.trim() && selectedFiles.length === 0) || isGenerating || isExtracting) return;

    const userContext = input.trim();
    const uploadedFiles = [...selectedFiles];
    
    // Clear inputs immediately
    setInput("");
    clearSelectedFiles();

    // Handle file uploads
    if (uploadedFiles.length > 0) {
      const fileNames = uploadedFiles.map(f => f.name).join(', ');
      const imageFiles = uploadedFiles.filter(f => isImageFile(f));
      const docFiles = uploadedFiles.filter(f => !isImageFile(f));
      
      setMessages(prev => [...prev, { 
        role: "user", 
        content: `📎 Uploaded ${uploadedFiles.length} file(s): **${fileNames}**${userContext ? `\n\n${userContext}` : ''}` 
      }]);
      
      setIsExtracting(true);

      try {
        let combinedText = '';
        const imageData: Array<{ base64: string; mimeType: string }> = [];

        // Process document files first (need Docling server)
        if (docFiles.length > 0) {
          setMessages(prev => [...prev, { 
            role: "assistant", 
            content: `📖 Extracting text from ${docFiles.length} document(s)...` 
          }]);

          for (const file of docFiles) {
            const result = await extractTextFromDocument(file);
            if (result.success && result.text) {
              combinedText += `\n\n--- Content from ${file.name} ---\n${result.text}`;
            }
          }

          setMessages(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = {
              role: "assistant",
              content: `✅ Extracted text from ${docFiles.length} document(s). ${imageFiles.length > 0 ? 'Processing images...' : 'Analyzing structure...'}`
            };
            return updated;
          });
        }

        // Process image files (send directly to Gemini)
        if (imageFiles.length > 0) {
          if (docFiles.length === 0) {
            setMessages(prev => [...prev, { 
              role: "assistant", 
              content: `🔍 Analyzing ${imageFiles.length} image(s) with AI vision...` 
            }]);
          }

          for (const file of imageFiles) {
            const base64 = await fileToBase64(file);
            const mimeType = getMimeType(file);
            imageData.push({ base64, mimeType });
          }
        }

        // Now send to Gemini
        setIsExtracting(false);
        setIsGenerating(true);

        let data;
        if (imageData.length > 0 && combinedText.length === 0) {
          // Images only - use vision API
          data = await extractChartFromImages(imageData, userContext);
        } else if (imageData.length > 0 && combinedText.length > 0) {
          // Mixed: images + documents - use vision API with text context
          data = await extractChartFromImages(imageData, combinedText + (userContext ? `\n\nUser context: ${userContext}` : ''));
        } else {
          // Documents only - use text API
          const textToProcess = combinedText + (userContext ? `\n\nAdditional context: ${userContext}` : '');
          data = await extractChartFromText(textToProcess);
        }

        setChartData(data);
        
        setMessages(prev => {
          const updated = [...prev];
          if (updated[updated.length - 1].role === "assistant") {
            updated[updated.length - 1] = {
              role: "assistant",
              content: `✅ Generated chart with **${data.entities.length} entities** and **${data.relationships.length} relationships**.`
            };
          } else {
            updated.push({
              role: "assistant",
              content: `✅ Generated chart with **${data.entities.length} entities** and **${data.relationships.length} relationships**.`
            });
          }
          return updated;
        });
        setIsGenerating(false);
        return;
      } catch (error: any) {
        setMessages(prev => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: "assistant",
            content: `❌ Processing failed: ${error.message}`
          };
          return updated;
        });
        setIsExtracting(false);
        setIsGenerating(false);
        return;
      }
    }

    // Text-only input
    setMessages(prev => [...prev, { role: "user", content: userContext }]);
    setIsGenerating(true);

    try {
      if (chartData === null) {
        // Generate new chart
        const data = await extractChartFromText(userContext);
        setChartData(data);
        setMessages((prev) => [
          ...prev,
          { 
            role: "assistant", 
            content: `✅ Generated chart with **${data.entities.length} entities** and **${data.relationships.length} relationships**.` 
          },
        ]);
      } else {
        // Refine existing chart
        const data = await refineChart(chartData, userContext);
        setChartData(data);
        setMessages((prev) => [
          ...prev,
          { 
            role: "assistant", 
            content: `✅ Updated chart. Now has **${data.entities.length} entities** and **${data.relationships.length} relationships**.` 
          },
        ]);
      }
    } catch (error: any) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `❌ Error: ${error.message}` },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div 
      ref={dropZoneRef}
      className={`flex flex-col h-full bg-gray-50 border-r overflow-hidden relative ${
        isDragOver ? 'ring-2 ring-blue-500 ring-inset' : ''
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragOver && (
        <div className="absolute inset-0 bg-blue-500/10 z-50 flex items-center justify-center pointer-events-none">
          <div className="bg-white p-6 rounded-lg shadow-lg border-2 border-dashed border-blue-500">
            <FileText className="w-12 h-12 text-blue-500 mx-auto mb-2" />
            <p className="text-blue-700 font-medium">Drop file here</p>
            <p className="text-sm text-blue-500">PDF, DOCX, PPTX, or images</p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex-shrink-0 p-4 border-b bg-white">
        <h2 className="text-lg font-semibold text-gray-900">ChartAI</h2>
        <p className="text-sm text-gray-600">AI Corporate Structure Visualizer</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-8">
            <p className="text-sm mb-4">
              Upload a document or paste text to visualize corporate ownership, debt, and control relationships.
            </p>
            <div className="text-xs text-left bg-white p-3 rounded-lg border mb-3">
              <p className="font-semibold mb-2">📄 Upload documents:</p>
              <p className="text-gray-600">
                Drag & drop or click 📎 to upload PDF, DOCX, PPTX, or image files.
              </p>
            </div>
            <div className="text-xs text-left bg-white p-3 rounded-lg border">
              <p className="font-semibold mb-2">✍️ Or paste text:</p>
              <p className="text-gray-600">
                "Emerald Capital Fund II (Cayman Islands, Sponsor) owns 65% of Springfield Topco Ltd (UK). 
                Springfield Topco Ltd owns 100% of Springfield Midco Sàrl (Luxembourg). 
                Apex Bank provides a £220m Term Loan B to Springfield Midco Sàrl."
              </p>
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`mb-4 ${
              msg.role === "user" ? "text-right" : "text-left"
            }`}
          >
            <div
              className={`inline-block max-w-[85%] p-3 rounded-lg break-words ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-white border text-gray-900"
              }`}
            >
              <Streamdown>{msg.content}</Streamdown>
            </div>
          </div>
        ))}

        {(isGenerating || isExtracting) && (
          <div className="text-left mb-4">
            <div className="inline-block bg-white border p-3 rounded-lg">
              <div className="flex items-center gap-2 text-gray-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">
                  {isExtracting ? "Extracting document..." : "Analyzing structure..."}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex-shrink-0 p-4 border-t bg-white">
        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept={getAcceptString()}
          multiple
          className="hidden"
        />
        
        {/* Selected files indicator */}
        {selectedFiles.length > 0 && (
          <div className="mb-2 space-y-1">
            {selectedFiles.map((file, index) => (
              <div key={index} className="flex items-center gap-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                <FileText className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span className="text-sm text-blue-800 flex-1 truncate">{file.name}</span>
                <button
                  onClick={() => removeFile(index)}
                  className="text-blue-600 hover:text-blue-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {selectedFiles.length > 1 && (
              <button
                onClick={clearSelectedFiles}
                className="text-xs text-gray-500 hover:text-gray-700"
              >
                Clear all
              </button>
            )}
          </div>
        )}
        
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={isGenerating || isExtracting || selectedFiles.length >= MAX_FILES}
            title={selectedFiles.length >= MAX_FILES ? `Max ${MAX_FILES} files` : "Upload files (up to 5)"}
            className="flex-shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </Button>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedFiles.length > 0
                ? "Add context (optional)..."
                : chartData
                  ? "Refine the chart..."
                  : "Paste text or upload files..."
            }
            className="flex-1 min-h-[80px] max-h-[200px] overflow-y-auto resize-none"
            disabled={isGenerating || isExtracting}
          />
          <Button
            onClick={handleSubmit}
            disabled={(!input.trim() && selectedFiles.length === 0) || isGenerating || isExtracting}
            size="icon"
            className="self-end"
          >
            {isGenerating || isExtracting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
