#!/usr/bin/env python3
"""
Document text extraction script using Docling.
Supports PDF, DOCX, PPTX, images, and other formats.
"""

import sys
import json
from pathlib import Path
from docling.document_converter import DocumentConverter

def extract_text(file_path: str) -> dict:
    """
    Extract text from a document file using Docling.
    
    Args:
        file_path: Path to the document file
        
    Returns:
        dict with 'text' (markdown format) and 'success' status
    """
    try:
        converter = DocumentConverter()
        result = converter.convert(file_path)
        
        # Export to markdown format (preserves structure better than plain text)
        markdown_text = result.document.export_to_markdown()
        
        return {
            "success": True,
            "text": markdown_text,
            "error": None
        }
    except Exception as e:
        return {
            "success": False,
            "text": None,
            "error": str(e)
        }

def main():
    if len(sys.argv) != 2:
        print(json.dumps({
            "success": False,
            "text": None,
            "error": "Usage: python extract_document.py <file_path>"
        }))
        sys.exit(1)
    
    file_path = sys.argv[1]
    
    if not Path(file_path).exists():
        print(json.dumps({
            "success": False,
            "text": None,
            "error": f"File not found: {file_path}"
        }))
        sys.exit(1)
    
    result = extract_text(file_path)
    print(json.dumps(result))

if __name__ == "__main__":
    main()
