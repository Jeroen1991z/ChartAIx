import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Send, Upload, X, FileText, CheckCircle, AlertCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useChartStore } from "@/stores/chartStore";
import { Streamdown } from "streamdown";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface UploadedFile {
  file: File;
  status: "pending" | "uploading" | "extracting" | "done" | "error";
  extractedText?: string;
  error?: string;
}

export function ChatSidebar() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [extractedContext, setExtractedContext] = useState<string>(""); // Stores extracted text from files
  const [isDragOver, setIsDragOver] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  
  const { currentChartId, setCurrentChartId, setChartData, isGenerating, setIsGenerating } = useChartStore();

  const generateMutation = trpc.chart.generate.useMutation({
    onSuccess: (data) => {
      setCurrentChartId(data.chartId);
      setChartData(data.chartData);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.summary },
      ]);
      setIsGenerating(false);
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${error.message}` },
      ]);
      setIsGenerating(false);
    },
  });

  const uploadMutation = trpc.document.uploadFile.useMutation();
  const extractMutation = trpc.document.extractText.useMutation();

  const refineMutation = trpc.chart.refine.useMutation({
    onSuccess: (data) => {
      setChartData(data.chartData);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.summary },
      ]);
      setIsGenerating(false);
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${error.message}` },
      ]);
      setIsGenerating(false);
    },
  });

  // Validate file type and size
  const validateFile = (file: File): string | null => {
    const validTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'image/png',
      'image/jpeg',
      'image/jpg',
    ];
    
    // Also check by extension for drag-drop where MIME might not be set correctly
    const validExtensions = ['.pdf', '.docx', '.doc', '.pptx', '.png', '.jpg', '.jpeg'];
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    
    if (!validTypes.includes(file.type) && !validExtensions.includes(ext)) {
      return "Unsupported file type. Please upload PDF, DOCX, PPTX, or images.";
    }
    
    if (file.size > 20 * 1024 * 1024) {
      return "File size must be less than 20MB.";
    }
    
    return null;
  };

  // Process a single file (upload + extract)
  const processFile = async (uploadedFile: UploadedFile, index: number) => {
    const file = uploadedFile.file;
    
    // Update status to uploading
    setUploadedFiles(prev => prev.map((f, i) => 
      i === index ? { ...f, status: "uploading" } : f
    ));

    try {
      // Convert file to base64
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result?.toString().split(',')[1];
          if (result) resolve(result);
          else reject(new Error('Failed to read file'));
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      // Upload to storage
      const { url } = await uploadMutation.mutateAsync({
        fileData: base64,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
      });

      // Update status to extracting
      setUploadedFiles(prev => prev.map((f, i) => 
        i === index ? { ...f, status: "extracting" } : f
      ));

      // Extract text using Docling
      const { text } = await extractMutation.mutateAsync({ fileUrl: url });

      // Update status to done
      setUploadedFiles(prev => prev.map((f, i) => 
        i === index ? { ...f, status: "done", extractedText: text } : f
      ));

      return text;
    } catch (error: any) {
      setUploadedFiles(prev => prev.map((f, i) => 
        i === index ? { ...f, status: "error", error: error.message } : f
      ));
      return null;
    }
  };

  // Handle files being added (from input or drag-drop)
  const handleFilesAdded = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const newFiles: UploadedFile[] = [];
    const errors: string[] = [];

    for (const file of fileArray) {
      const error = validateFile(file);
      if (error) {
        errors.push(`${file.name}: ${error}`);
      } else {
        // Check for duplicates
        const isDuplicate = uploadedFiles.some(f => f.file.name === file.name && f.file.size === file.size);
        if (!isDuplicate) {
          newFiles.push({ file, status: "pending" });
        }
      }
    }

    if (errors.length > 0) {
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: `Some files were not added:\n${errors.join('\n')}` 
      }]);
    }

    if (newFiles.length === 0) return;

    // Add files to state
    const startIndex = uploadedFiles.length;
    setUploadedFiles(prev => [...prev, ...newFiles]);

    // Process files sequentially
    const extractedTexts: string[] = [];
    for (let i = 0; i < newFiles.length; i++) {
      const text = await processFile(newFiles[i], startIndex + i);
      if (text) {
        extractedTexts.push(text);
      }
    }

    // Store extracted text as context (don't auto-submit)
    if (extractedTexts.length > 0) {
      const combinedText = extractedTexts.join('\n\n');
      setExtractedContext(prev => prev ? `${prev}\n\n${combinedText}` : combinedText);
      
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: `✅ Extracted text from **${extractedTexts.length} file(s)**. Now type your prompt below to tell the AI what to visualize.` 
      }]);
    }
  }, [uploadedFiles, uploadMutation, extractMutation]);

  // Handle file input change
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFilesAdded(e.target.files);
      // Reset input so same file can be selected again
      e.target.value = '';
    }
  };

  // Drag and drop handlers
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set drag over to false if leaving the drop zone entirely
    if (dropZoneRef.current && !dropZoneRef.current.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFilesAdded(files);
    }
  }, [handleFilesAdded]);

  // Remove a file
  const handleRemoveFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Clear all files and extracted context
  const handleClearFiles = () => {
    setUploadedFiles([]);
    setExtractedContext("");
  };

  const handleSubmit = () => {
    if (!input.trim() || isGenerating) return;

    const userMessage = input.trim();
    
    // Combine user prompt with extracted document context
    const fullMessage = extractedContext 
      ? `${userMessage}\n\n--- Document Content ---\n${extractedContext}`
      : userMessage;
    
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setInput("");
    setUploadedFiles([]); // Clear files after submit
    setExtractedContext(""); // Clear extracted context after submit
    setIsGenerating(true);

    if (currentChartId === null) {
      // Generate new chart
      generateMutation.mutate({ text: fullMessage });
    } else {
      // Refine existing chart
      refineMutation.mutate({ chartId: currentChartId, command: fullMessage });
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

  const isProcessing = uploadedFiles.some(f => f.status === "uploading" || f.status === "extracting");

  const getFileStatusIcon = (status: UploadedFile["status"]) => {
    switch (status) {
      case "uploading":
      case "extracting":
        return <Loader2 className="w-3 h-3 animate-spin text-blue-600" />;
      case "done":
        return <CheckCircle className="w-3 h-3 text-green-600" />;
      case "error":
        return <AlertCircle className="w-3 h-3 text-red-600" />;
      default:
        return <FileText className="w-3 h-3 text-gray-400" />;
    }
  };

  const getFileStatusText = (file: UploadedFile) => {
    switch (file.status) {
      case "uploading":
        return "Uploading...";
      case "extracting":
        return "Extracting with Docling...";
      case "done":
        return "Ready";
      case "error":
        return file.error || "Error";
      default:
        return "Pending";
    }
  };

  return (
    <div 
      ref={dropZoneRef}
      className={`flex flex-col h-full bg-gray-50 border-r overflow-hidden transition-colors ${
        isDragOver ? 'bg-blue-50 border-blue-300' : ''
      }`}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drag overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-blue-100/80 border-2 border-dashed border-blue-400 rounded-lg m-2">
          <div className="text-center">
            <Upload className="w-12 h-12 text-blue-600 mx-auto mb-2" />
            <p className="text-lg font-semibold text-blue-700">Drop files here</p>
            <p className="text-sm text-blue-600">PDF, DOCX, PPTX, or images</p>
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
              Upload documents or paste corporate structure text to visualize.
            </p>
            <div className="text-xs text-left bg-white p-3 rounded-lg border mb-4">
              <p className="font-semibold mb-2">Drag & Drop</p>
              <p className="text-gray-600">
                Drop PDF, DOCX, PPTX, or image files anywhere in this panel
              </p>
            </div>
            <div className="text-xs text-left bg-white p-3 rounded-lg border">
              <p className="font-semibold mb-2">Example text:</p>
              <p className="text-gray-600">
                "Emerald Capital Fund II (Cayman Islands) owns 65% of Springfield Topco Ltd (UK)..."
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

        {isGenerating && (
          <div className="text-left mb-4">
            <div className="inline-block bg-white border p-3 rounded-lg">
              <div className="flex items-center gap-2 text-gray-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">Extracting structure...</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex-shrink-0 p-4 border-t bg-white">
        {/* File upload button */}
        <div className="mb-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.pptx,.png,.jpg,.jpeg"
            multiple
            onChange={handleFileSelect}
            className="hidden"
            disabled={isProcessing || isGenerating}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing || isGenerating}
            className="w-full"
          >
            <Upload className="w-4 h-4 mr-2" />
            {isProcessing ? "Processing files..." : "Upload Files"}
          </Button>
        </div>

        {/* Show uploaded files */}
        {uploadedFiles.length > 0 && (
          <div className="mb-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-700">
                {uploadedFiles.length} file(s)
              </span>
              <button
                onClick={handleClearFiles}
                className="text-xs text-red-600 hover:text-red-800"
                disabled={isProcessing}
              >
                Clear all
              </button>
            </div>
            <div className="max-h-[120px] overflow-y-auto space-y-1">
              {uploadedFiles.map((uploadedFile, idx) => (
                <div 
                  key={idx} 
                  className={`flex items-center gap-2 p-2 rounded-md text-xs ${
                    uploadedFile.status === "error" 
                      ? "bg-red-50 border border-red-200" 
                      : uploadedFile.status === "done"
                      ? "bg-green-50 border border-green-200"
                      : "bg-blue-50 border border-blue-200"
                  }`}
                >
                  {getFileStatusIcon(uploadedFile.status)}
                  <span className="flex-1 truncate" title={uploadedFile.file.name}>
                    {uploadedFile.file.name}
                  </span>
                  <span className="text-[10px] text-gray-500 whitespace-nowrap">
                    {getFileStatusText(uploadedFile)}
                  </span>
                  <button
                    onClick={() => handleRemoveFile(idx)}
                    className="text-gray-400 hover:text-gray-600"
                    disabled={uploadedFile.status === "uploading" || uploadedFile.status === "extracting"}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Show attached context indicator */}
        {extractedContext && uploadedFiles.length === 0 && (
          <div className="mb-3 flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded-md">
            <FileText className="w-4 h-4 text-green-600" />
            <span className="text-xs text-green-800 flex-1">
              Document context attached
            </span>
            <button
              onClick={() => setExtractedContext("")}
              className="text-green-600 hover:text-green-800"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              extractedContext
                ? "Type your prompt (e.g., 'Visualize the corporate structure from this document')"
                : currentChartId
                ? "Refine the chart (e.g., 'Change ownership to 70%')"
                : "Paste legal text or describe the structure..."
            }
            className="flex-1 min-h-[80px] max-h-[200px] overflow-y-auto resize-none"
            disabled={isGenerating}
          />
          <Button
            onClick={handleSubmit}
            disabled={!input.trim() || isGenerating || isProcessing}
            size="icon"
            className="self-end"
          >
            {isGenerating ? (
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
