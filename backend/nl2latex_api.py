from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional, List
import os
from groq import Groq
import subprocess
import base64
from pathlib import Path
import tempfile
import uuid
import re
from dotenv import load_dotenv
from functools import lru_cache

# Load environment variables from .env file
load_dotenv()

# Simple in-memory cache for common conversions (max 1000 entries)
@lru_cache(maxsize=1000)
def cached_convert_to_latex(text: str, include_explanation: bool = False) -> str:
    """Cached version of convert_to_latex that returns just the LaTeX string"""
    result = convert_to_latex(text, include_explanation)
    return result.get("latex", "")

app = FastAPI(
    title="Natural Language to LaTeX Converter",
    description="Convert natural language mathematical expressions to LaTeX using Groq's Llama 3.1",
    version="1.0.0"
)

# CORS middleware - Configure for your Next.js domain
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",  # Next.js dev
        "http://localhost:3001",
        "https://your-domain.com",  # Add your production domain
        "*"  # Remove in production, specify exact domains
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"]
)

# Initialize Groq client
groq_client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

class ConversionRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000, description="Natural language text to convert")
    render_preview: bool = Field(default=False, description="Generate PNG preview")
    include_explanation: bool = Field(default=False, description="Include LaTeX explanation")
    preview_options: Optional[dict] = Field(default=None, description="Preview rendering options")

class ConversionResponse(BaseModel):
    success: bool
    latex: str
    latex_display: Optional[str] = None  # Cleaned version for display
    preview_data_url: Optional[str] = None  # Complete data URL for img src
    explanation: Optional[str] = None
    error: Optional[str] = None
    metadata: Optional[dict] = None

class BatchConversionRequest(BaseModel):
    texts: List[str] = Field(..., max_items=10)
    render_preview: bool = False

# Comprehensive prompt for LaTeX conversion
SYSTEM_PROMPT = """Convert natural language to LaTeX math. Return ONLY raw LaTeX with $ or $$ delimiters.

Examples:
"x squared" → $x^2$
"integral x^2 dx from 0 to inf" → $$\\int_0^\\infty x^2 \\, dx$$
"alpha + beta" → $\\alpha + \\beta$
"matrix 1 2; 3 4" → $$\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}$$

Use: \\frac{}{}, ^, _, \\sqrt{}, \\int, \\sum, \\alpha, \\beta, \\gamma, \\pi, \\infty, \\partial, \\begin{bmatrix}"""

def clean_latex_response(response: str) -> str:
    """Clean AI response to extract pure LaTeX"""
    # Remove markdown code blocks
    response = re.sub(r'^```latex\s*', '', response, flags=re.MULTILINE)
    response = re.sub(r'^```\s*', '', response, flags=re.MULTILINE)
    response = re.sub(r'\s*```$', '', response, flags=re.MULTILINE)
    
    # Remove common prefixes
    response = re.sub(r'^(Output:|LaTeX:|Result:)\s*', '', response, flags=re.IGNORECASE)
    
    response = response.strip()
    
    # Ensure LaTeX has proper delimiters
    if not response.startswith('$') and not response.startswith('$$'):
        # Check if it contains math symbols that need delimiters
        math_symbols = ['\\', '_', '^', '\\frac', '\\int', '\\sum', '\\alpha', '\\beta', '\\gamma']
        if any(symbol in response for symbol in math_symbols):
            # Use $$ for display math if it looks like a complex expression
            if any(symbol in response for symbol in ['\\int', '\\sum', '\\frac', '\\begin']):
                response = f'$${response}$$' if not response.endswith('$$') else response
            else:
                response = f'${response}$' if not response.endswith('$') else response
    
    return response

def convert_to_latex(text: str, include_explanation: bool = False) -> dict:
    """Convert natural language to LaTeX using Groq's Llama 3.1 8B"""
    try:
        user_prompt = text
        if include_explanation:
            user_prompt += "\n\nAfter the LaTeX code, add a blank line and provide a brief explanation."
        
        chat_completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt}
            ],
            model="llama-3.1-8b-instant",
            temperature=0.1,  # Even lower for consistency
            max_tokens=128,  # Much smaller - LaTeX expressions are short
            top_p=0.9,
        )
        
        response = chat_completion.choices[0].message.content.strip()
        
        # Extract LaTeX and explanation
        if include_explanation and "\n\n" in response:
            parts = response.split("\n\n", 1)
            latex_code = clean_latex_response(parts[0])
            explanation = parts[1].strip()
        else:
            latex_code = clean_latex_response(response)
            explanation = None
        
        # Create display version (without outer $ or $$)
        latex_display = latex_code
        if latex_code.startswith('$$') and latex_code.endswith('$$'):
            latex_display = latex_code[2:-2].strip()
        elif latex_code.startswith('$') and latex_code.endswith('$'):
            latex_display = latex_code[1:-1].strip()
        
        return {
            "latex": latex_code,
            "latex_display": latex_display,
            "explanation": explanation,
            "success": True,
            "tokens_used": chat_completion.usage.total_tokens if hasattr(chat_completion, 'usage') else None
        }
    
    except Exception as e:
        return {
            "latex": "",
            "latex_display": "",
            "explanation": None,
            "success": False,
            "error": str(e)
        }

def render_latex_to_image(latex_code: str, options: dict = None) -> Optional[str]:
    """Render LaTeX to PNG and return as data URL for direct use in img tags"""
    try:
        # Check if required executables are available
        import shutil
        if not shutil.which("pdflatex"):
            print("Render error: pdflatex not found. Install LaTeX distribution (MiKTeX on Windows)")
            return None
        if not shutil.which("convert"):
            print("Render error: convert (ImageMagick) not found. Install ImageMagick")
            return None
        
        options = options or {}
        font_size = options.get('font_size', 14)
        density = options.get('density', 300)
        
        with tempfile.TemporaryDirectory() as tmpdir:
            tmpdir_path = Path(tmpdir)
            unique_id = uuid.uuid4().hex[:8]
            
            # Clean latex code for document
            clean_latex = latex_code
            if clean_latex.startswith('$$') and clean_latex.endswith('$$'):
                clean_latex = clean_latex[2:-2].strip()
            elif clean_latex.startswith('$') and clean_latex.endswith('$'):
                clean_latex = clean_latex[1:-1].strip()
            
            # Create LaTeX document
            tex_content = f"""\\documentclass[{font_size}pt,border=4pt]{{standalone}}
\\usepackage{{amsmath}}
\\usepackage{{amssymb}}
\\usepackage{{amsfonts}}
\\usepackage{{mathtools}}
\\usepackage{{xcolor}}
\\begin{{document}}
\\[
{clean_latex}
\\]
\\end{{document}}"""
            
            tex_file = tmpdir_path / f"render_{unique_id}.tex"
            tex_file.write_text(tex_content)
            
            # Compile LaTeX to PDF
            result = subprocess.run(
                ["pdflatex", "-interaction=nonstopmode", "-output-directory", tmpdir, tex_file],
                capture_output=True,
                timeout=10,
                cwd=tmpdir
            )
            
            if result.returncode != 0:
                print(f"LaTeX compilation error: {result.stdout.decode()}")
                return None
            
            pdf_file = tmpdir_path / f"render_{unique_id}.pdf"
            png_file = tmpdir_path / f"render_{unique_id}.png"
            
            # Convert PDF to PNG
            result = subprocess.run(
                ["convert", "-density", str(density), "-quality", "100",
                 "-background", "white", "-alpha", "remove",
                 str(pdf_file), str(png_file)],
                capture_output=True,
                timeout=10
            )
            
            if result.returncode != 0 or not png_file.exists():
                print(f"Image conversion error: {result.stderr.decode()}")
                return None
            
            # Read and create data URL
            png_data = png_file.read_bytes()
            base64_image = base64.b64encode(png_data).decode('utf-8')
            data_url = f"data:image/png;base64,{base64_image}"
            
            return data_url
    
    except Exception as e:
        print(f"Render error: {str(e)}")
        return None

@app.get("/")
async def root():
    return {
        "service": "Natural Language to LaTeX Converter",
        "version": "1.0.0",
        "status": "online",
        "endpoints": {
            "POST /convert": "Convert single expression",
            "POST /convert/batch": "Convert multiple expressions",
            "GET /health": "Health check"
        },
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint for monitoring"""
    try:
        # Test Groq connection
        groq_client.models.list()
        groq_status = "connected"
    except:
        groq_status = "disconnected"
    
    return {
        "status": "healthy",
        "model": "llama-3.1-8b-instant",
        "groq_connection": groq_status,
        "latex_rendering": "available" if subprocess.run(["which", "pdflatex"], capture_output=True).returncode == 0 else "unavailable"
    }

@app.post("/convert", response_model=ConversionResponse)
async def convert_text_to_latex(request: ConversionRequest):
    """
    Convert natural language to LaTeX with optional preview
    
    Frontend Usage:
    ```javascript
    const response = await fetch('http://localhost:8000/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: userInput,
        render_preview: true
      })
    });
    const data = await response.json();
    // Use data.latex for display
    // Use data.preview_data_url directly in <img src={data.preview_data_url} />
    ```
    """
    if not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    
    # Convert to LaTeX (with caching)
    cached_latex = cached_convert_to_latex(request.text, request.include_explanation)
    
    if cached_latex:
        # Use cached result
        result = {
            "latex": cached_latex,
            "latex_display": cached_latex,
            "explanation": None,
            "success": True,
            "tokens_used": 0  # Cached, no tokens used
        }
    else:
        # Convert normally
        result = convert_to_latex(request.text, request.include_explanation)
    
    if not result["success"]:
        return ConversionResponse(
            success=False,
            latex="",
            error=result.get("error", "Conversion failed")
        )
    
    # Render preview if requested
    preview_data_url = None
    if request.render_preview:
        preview_data_url = render_latex_to_image(
            result["latex"],
            request.preview_options
        )
    
    # Prepare metadata
    metadata = {
        "input_length": len(request.text),
        "output_length": len(result["latex"]),
        "tokens_used": result.get("tokens_used"),
        "preview_generated": preview_data_url is not None
    }
    
    return ConversionResponse(
        success=True,
        latex=result["latex"],
        latex_display=result["latex_display"],
        preview_data_url=preview_data_url,
        explanation=result.get("explanation"),
        metadata=metadata
    )

@app.post("/convert/batch")
async def batch_convert(request: BatchConversionRequest):
    """
    Convert multiple expressions in one request
    Useful for processing multiple inputs efficiently
    """
    results = []
    
    for text in request.texts:
        if not text.strip():
            results.append({
                "success": False,
                "latex": "",
                "error": "Empty text"
            })
            continue
        
        result = convert_to_latex(text, False)
        
        if result["success"] and request.render_preview:
            preview = render_latex_to_image(result["latex"])
            result["preview_data_url"] = preview
        
        results.append(result)
    
    return {
        "success": True,
        "count": len(results),
        "results": results
    }

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Global exception handler for better error messages to frontend"""
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": str(exc),
            "detail": "An unexpected error occurred. Please try again."
        }
    )

if __name__ == "__main__":
    import uvicorn
    
    # Check for API key
    if not os.environ.get("GROQ_API_KEY"):
        print("⚠️  WARNING: GROQ_API_KEY not set!")
        print("   Set it with: export GROQ_API_KEY='your_key_here'")
    
    print("🚀 Starting Natural Language to LaTeX API")
    print("📝 API will be available at: http://localhost:8000")
    print("📚 Documentation at: http://localhost:8000/docs")
    
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")