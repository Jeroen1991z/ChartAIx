#!/usr/bin/env python3
"""
Simple Flask server for document text extraction using Docling.
Supports PDF, DOCX, PPTX, images, and other formats.
"""

import os
import tempfile
from pathlib import Path
from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend requests

# Configuration
MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50MB max file size
ALLOWED_EXTENSIONS = {'pdf', 'docx', 'doc', 'pptx', 'ppt', 'png', 'jpg', 'jpeg', 'tiff', 'bmp'}

app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH

def allowed_file(filename: str) -> bool:
    """Check if file extension is allowed."""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def extract_text_from_file(file_path: str) -> dict:
    """
    Extract text from a document file using Docling.
    
    Args:
        file_path: Path to the document file
        
    Returns:
        dict with 'text' (markdown format) and 'success' status
    """
    try:
        from docling.document_converter import DocumentConverter
        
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

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({"status": "ok"})

@app.route('/extract', methods=['POST'])
def extract_document():
    """
    Extract text from an uploaded document.
    
    Expects a multipart/form-data POST with a 'file' field.
    Returns JSON with extracted text or error message.
    """
    # Check if file is in request
    if 'file' not in request.files:
        return jsonify({
            "success": False,
            "text": None,
            "error": "No file provided"
        }), 400
    
    file = request.files['file']
    
    # Check if file has a name
    if file.filename == '':
        return jsonify({
            "success": False,
            "text": None,
            "error": "No file selected"
        }), 400
    
    # Check file extension
    if not allowed_file(file.filename):
        return jsonify({
            "success": False,
            "text": None,
            "error": f"File type not allowed. Supported: {', '.join(ALLOWED_EXTENSIONS)}"
        }), 400
    
    # Save to temporary file and extract
    try:
        filename = secure_filename(file.filename)
        
        # Create temp file with correct extension
        suffix = Path(filename).suffix
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            file.save(tmp.name)
            temp_path = tmp.name
        
        # Extract text
        result = extract_text_from_file(temp_path)
        
        # Clean up temp file
        try:
            os.unlink(temp_path)
        except:
            pass
        
        if result["success"]:
            return jsonify(result)
        else:
            return jsonify(result), 500
            
    except Exception as e:
        return jsonify({
            "success": False,
            "text": None,
            "error": f"Server error: {str(e)}"
        }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    print(f"Starting document extraction server on port {port}...")
    print(f"Supported formats: {', '.join(ALLOWED_EXTENSIONS)}")
    app.run(host='0.0.0.0', port=port, debug=True)
