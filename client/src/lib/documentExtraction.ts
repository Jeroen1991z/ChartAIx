/**
 * Document extraction service using the Python Docling backend
 * Images are sent directly to Gemini for vision processing
 */

const EXTRACT_SERVER_URL = import.meta.env.VITE_EXTRACT_SERVER_URL || 'http://localhost:5001';

export interface ExtractResult {
  success: boolean;
  text: string | null;
  error: string | null;
}

/**
 * Image extensions that should be sent directly to Gemini
 */
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];

/**
 * Document extensions that need Docling for text extraction
 */
export const DOCUMENT_EXTENSIONS = ['.pdf', '.docx', '.doc', '.pptx', '.ppt', '.tiff', '.bmp'];

/**
 * All supported file extensions
 */
export const SUPPORTED_EXTENSIONS = [...DOCUMENT_EXTENSIONS, ...IMAGE_EXTENSIONS];

/**
 * Check if file is an image that can be sent directly to Gemini
 */
export function isImageFile(file: File): boolean {
  const extension = '.' + file.name.split('.').pop()?.toLowerCase();
  return IMAGE_EXTENSIONS.includes(extension);
}

/**
 * Check if the extraction server is available
 */
export async function checkServerHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${EXTRACT_SERVER_URL}/health`, {
      method: 'GET',
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Convert a File to base64 data URL
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Extract just the base64 part (remove "data:image/jpeg;base64," prefix)
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Get MIME type from file
 */
export function getMimeType(file: File): string {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const mimeTypes: Record<string, string> = {
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'webp': 'image/webp',
    'gif': 'image/gif',
  };
  return mimeTypes[extension || ''] || 'image/jpeg';
}

/**
 * Extract text from a document file using the Docling backend
 * @param file - The file to extract text from (PDF, DOCX, etc.)
 * @returns Extracted text in markdown format
 */
export async function extractTextFromDocument(file: File): Promise<ExtractResult> {
  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await fetch(`${EXTRACT_SERVER_URL}/extract`, {
      method: 'POST',
      body: formData,
    });

    const result: ExtractResult = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error || 'Failed to extract text from document');
    }

    return result;
  } catch (error: any) {
    // Check if it's a network error (server not running)
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error(
        'Document extraction server is not running. Please start the server with: cd server && python extract_server.py'
      );
    }
    throw error;
  }
}

/**
 * Check if a file is supported for extraction
 */
export function isSupportedFile(file: File): boolean {
  const extension = '.' + file.name.split('.').pop()?.toLowerCase();
  return SUPPORTED_EXTENSIONS.includes(extension);
}

/**
 * Get accept string for file input
 */
export function getAcceptString(): string {
  return SUPPORTED_EXTENSIONS.join(',');
}
