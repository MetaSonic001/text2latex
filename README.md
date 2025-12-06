# Natural Language to LaTeX Converter

A full-stack application that converts natural language mathematical and scientific expressions into LaTeX code using Groq's Llama 3.1 8B Instant model. Features a FastAPI backend and a Next.js frontend.

## Project Structure

- `backend/` - FastAPI application
- `app/` - Next.js frontend (App Router)
- `public/` - Static assets

## Features

- ✅ Convert natural language to LaTeX
- ✅ Support for mathematical expressions (fractions, exponents, integrals, limits)
- ✅ Advanced notation (matrices, derivatives, summations)
- ✅ Greek letters and symbols
- ✅ Chemical formulas and physics notation
- ✅ Text formatting (bold, italic, sections)
- ✅ Optional PNG preview rendering
- ✅ Optional explanations of LaTeX code

## Prerequisites

### 1. Python Environment
```bash
python >= 3.8
```

### 2. Groq API Key
Get your free API key from [Groq Cloud](https://console.groq.com/)

### 3. LaTeX Distribution (Optional - for preview rendering)
Install if you want PNG preview generation:

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install texlive-latex-base texlive-latex-extra texlive-fonts-recommended
sudo apt-get install imagemagick
```

**macOS:**
```bash
brew install --cask mactex
brew install imagemagick
```

**Windows:**
- Install [MiKTeX](https://miktex.org/download)
- Install [ImageMagick](https://imagemagick.org/script/download.php#windows)
- Add MiKTeX and ImageMagick to your system PATH

**Note:** Preview rendering is optional. The API will work without it, but preview images won't be generated.

### 4. Node.js (for frontend)
```bash
node >= 18.0.0
npm or pnpm
```

## Installation

### Backend Setup

### 1. Clone or create project directory
```bash
mkdir nl2latex
cd nl2latex
```

### 2. Backend: Create virtual environment
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### 3. Backend: Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Backend: Set up environment variables
Create a `.env` file in the `backend/` directory:
```
GROQ_API_KEY=your_groq_api_key_here
```

The `.env` file is already included in `.gitignore` to keep your API key secure.

### Frontend Setup

### 1. Install Node.js dependencies
```bash
cd ..  # Back to root directory
pnpm install
```

### 2. Frontend: Set up environment variables (optional)
Create a `.env.local` file in the root directory:
```
BACKEND_API_URL=http://localhost:8000
```

## Running the Application

### Start the Backend
```bash
cd backend
source venv/bin/activate  # On Windows: venv\Scripts\activate
python nl2latex_api.py
```

The API will be available at `http://localhost:8000`

### Start the Frontend
```bash
cd ..  # Back to root directory
pnpm dev
```

The frontend will be available at `http://localhost:3000`

## API Documentation

### Development mode
```bash
python main.py
```

### Production mode with Uvicorn
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at `http://localhost:8000`

## API Documentation

Once running, visit:
- **Interactive docs**: http://localhost:8000/docs
- **Alternative docs**: http://localhost:8000/redoc

## API Endpoints

### POST /convert
Convert natural language to LaTeX

**Request Body:**
```json
{
  "text": "the integral of x squared from 0 to infinity",
  "render_preview": true,
  "include_explanation": false
}
```

**Response:**
```json
{
  "latex": "$$\\int_0^\\infty x^2 \\, dx$$",
  "preview_image": "base64_encoded_png_string",
  "explanation": null,
  "success": true,
  "error": null
}
```

### GET /health
Health check endpoint

## Usage Examples

### Using cURL
```bash
curl -X POST "http://localhost:8000/convert" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "alpha plus beta equals gamma",
    "render_preview": false
  }'
```

### Using Python requests
```python
import requests

response = requests.post(
    "http://localhost:8000/convert",
    json={
        "text": "the derivative of x squared",
        "render_preview": True,
        "include_explanation": True
    }
)

result = response.json()
print(f"LaTeX: {result['latex']}")
```

### Using JavaScript/Fetch
```javascript
const response = await fetch('http://localhost:8000/convert', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: 'einstein equation energy equals mass times speed of light squared',
    render_preview: true
  })
});

const data = await response.json();
console.log(data.latex);
```

## Example Conversions

| Natural Language | LaTeX Output |
|-----------------|--------------|
| "x squared plus y squared" | `$x^2 + y^2$` |
| "the integral of sine x dx" | `$\\int \\sin(x) \\, dx$` |
| "alpha times beta" | `$\\alpha \\times \\beta$` |
| "2 by 2 matrix with 1,2,3,4" | `$$\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}$$` |
| "partial derivative of f with respect to x" | `$\\frac{\\partial f}{\\partial x}$` |
| "sum from n equals 1 to infinity of 1 over n squared" | `$$\\sum_{n=1}^\\infty \\frac{1}{n^2}$$` |

## Configuration

### Adjust Model Temperature
In `main.py`, modify the temperature parameter (0.0 - 1.0):
```python
chat_completion = groq_client.chat.completions.create(
    ...
    temperature=0.3,  # Lower = more consistent, Higher = more creative
    ...
)
```

### Disable Preview Rendering
If you don't need PNG previews, you can skip LaTeX installation and always set:
```json
{
  "render_preview": false
}
```

## Deployment

### Docker (Optional)
Create a `Dockerfile`:
```dockerfile
FROM python:3.11-slim

RUN apt-get update && apt-get install -y \
    texlive-latex-base \
    texlive-latex-extra \
    imagemagick \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py .

ENV GROQ_API_KEY=""
EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Build and run:
```bash
docker build -t nl2latex-api .
docker run -p 8000:8000 -e GROQ_API_KEY='your_key' nl2latex-api
```

## Troubleshooting

### "GROQ_API_KEY not found"
Make sure you've set the environment variable:
```bash
export GROQ_API_KEY='your_key_here'
```

### LaTeX rendering fails
- Ensure pdflatex is installed: `pdflatex --version`
- Ensure ImageMagick is installed: `convert --version`
- Check LaTeX compilation errors in console output

### Rate Limiting
Groq has rate limits. For production:
- Implement caching for common conversions
- Add rate limiting middleware
- Consider upgrading Groq plan

## Performance Tips

1. **Disable preview rendering** for faster responses
2. **Cache common conversions** using Redis/Memcached
3. **Use async workers** for concurrent requests
4. **Implement request queuing** for high traffic

## License

MIT License - feel free to use and modify!

## Support

For issues or questions:
- Check Groq documentation: https://console.groq.com/docs
- FastAPI docs: https://fastapi.tiangolo.com/
- LaTeX reference: https://www.overleaf.com/learn