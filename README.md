# Text2LaTeX - Universal Math Converter

A modern, full-stack web application that converts **natural language**, **LaTeX code**, and **Markdown with math** into beautifully typeset mathematical expressions. Built with Next.js, React, KaTeX, and powered by Groq's Llama 3.1 AI model.

![Text2LaTeX Demo](https://img.shields.io/badge/React-19.2.0-blue) ![Next.js](https://img.shields.io/badge/Next.js-16.0.7-black) ![KaTeX](https://img.shields.io/badge/KaTeX-0.16.9-orange) ![Groq](https://img.shields.io/badge/Groq-Llama_3.1_8B-green)

## ✨ Features

- 🎯 **Triple Input Support**: Natural language, LaTeX code, and Markdown with embedded math
- 🤖 **AI-Powered Conversion**: Groq Llama 3.1 8B model for natural language to LaTeX
- 📐 **Beautiful Typesetting**: KaTeX rendering for professional mathematical notation
- 📝 **Rich Markdown Support**: Headers, lists, bold/italic, images, links, and math
- 🖼️ **Export Options**: PNG images and LaTeX (.tex) file downloads
- ⚡ **Real-time Processing**: Debounced conversion with instant preview
- 🎨 **Modern UI**: Clean, responsive design with Tailwind CSS
- 🔄 **Smart Detection**: Automatically detects input type and processes accordingly

## 🚀 Quick Start

### Prerequisites

- **Node.js** >= 18.0.0
- **npm** or **pnpm**
- **Groq API Key** (free from [Groq Cloud](https://console.groq.com/))

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/text2latex.git
   cd text2latex
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   # or
   npm install
   ```

3. **Set up environment variables**

   Create a `.env.local` file in the root directory:
   ```env
   NEXT_PUBLIC_GROQ_API_KEY=your_groq_api_key_here
   ```

4. **Run the development server**
   ```bash
   pnpm dev
   # or
   npm run dev
   ```

5. **Open your browser**

   Navigate to [http://localhost:3000](http://localhost:3000)

## 📖 How It Works

The app intelligently processes three types of input:

### 1. Natural Language

```text
Input: "x squared plus y squared"
Output: $$x^2 + y^2$$
```

### 2. LaTeX Code

```text
Input: \frac{d}{dx} \sin(x) = \cos(x)
Output: Rendered mathematical expression
```

### 3. Markdown with Math

```text
Input:
# Math Problem
Solve \(x^2 + 2x + 1 = 0\)

The solution is \(x = -1\)

Output: Formatted markdown with rendered math
```

## 🎯 Input Types & Processing

| Input Type | Detection | Processing | Output |
|------------|-----------|------------|---------|
| Natural Language | No `\` or `$` | AI conversion via Groq | LaTeX with delimiters |
| LaTeX Code | Contains `\` or math delimiters | Normalization & rendering | Typeset math |
| Markdown | Markdown syntax + optional math | ReactMarkdown + KaTeX | Formatted text + math |
| Mixed Content | LaTeX + text | Embedded math processing | Text with typeset math |

## 🛠️ Tech Stack

- **Frontend**: Next.js 16.0.7 with App Router
- **UI**: React 19.2.0 + Tailwind CSS
- **Math Rendering**: KaTeX 0.16.9
- **Markdown Processing**: ReactMarkdown + remark-math + rehype-katex
- **AI**: Groq SDK with Llama 3.1 8B Instant
- **Export**: html2canvas for PNG generation
- **Icons**: Built-in React components

## 📁 Project Structure

```
text2latex/
├── app/                    # Next.js App Router
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Main application
│   └── ...
├── public/                 # Static assets
├── package.json            # Dependencies
├── tailwind.config.js      # Tailwind configuration
├── next.config.ts          # Next.js configuration
└── README.md              # This file
```

## 🎨 Usage Examples

### Natural Language to LaTeX

- "the integral of x squared from 0 to infinity" → `$$\int_0^\infty x^2 \, dx$$`
- "alpha times beta equals gamma" → `$$\alpha \times \beta = \gamma$$`
- "partial derivative of f with respect to x" → `$$\frac{\partial f}{\partial x}$$`

### LaTeX Code Support

- Direct input: `x^{2} + y^{2}` → Rendered expression
- Inline math: `\(f(x) = \frac{1}{x}\)` → Inline rendered math
- Display math: `\[ \sum_{n=1}^\infty \frac{1}{n^2} \]` → Block rendered math

### Markdown with Math

```markdown
# Calculus Problem

Find the derivative of \(f(x) = x^3 + 2x^2 - x + 1\)

**Solution:**
\[
f'(x) = 3x^2 + 4x - 1
\]

The critical points occur where \(f'(x) = 0\).
```

## 🔧 Configuration

### Environment Variables

```env
NEXT_PUBLIC_GROQ_API_KEY=your_groq_api_key_here
```

### AI Model Settings

The app uses these Groq settings (configured in `app/page.tsx`):

```javascript
{
  model: 'llama-3.1-8b-instant',
  temperature: 0.1,  // Low for consistent math conversion
  max_tokens: 200
}
```

### Customization

- **Debounce Delay**: Change conversion delay in `convertToLatex` (currently 800ms)
- **Model**: Update model name for different Groq models
- **Styling**: Modify Tailwind classes for custom appearance

## 🚀 Deployment

### Vercel (Recommended)

1. **Connect your repository** to Vercel
2. **Add environment variable**:

   ```env
   NEXT_PUBLIC_GROQ_API_KEY=your_key_here
   ```

3. **Deploy**

### Other Platforms

The app works on any platform supporting Next.js:

- **Netlify**: Add environment variables in dashboard
- **Railway**: Set environment variables in service settings
- **Docker**: Build with included Dockerfile

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Groq** for providing fast, free AI inference
- **KaTeX** for beautiful math rendering
- **Next.js** for the excellent React framework
- **Tailwind CSS** for utility-first styling

## 🆘 Troubleshooting

### "API Key Not Found"

- Ensure `NEXT_PUBLIC_GROQ_API_KEY` is set in `.env.local`
- Restart the development server after adding the key

### Math Not Rendering

- Check browser console for KaTeX errors
- Ensure input follows proper LaTeX syntax

### Slow Conversion

- The 800ms debounce prevents excessive API calls
- Check your internet connection for Groq API access

### Build Errors

- Ensure Node.js >= 18.0.0
- Clear node_modules: `rm -rf node_modules && npm install`

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/text2latex/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/text2latex/discussions)
- **Groq Docs**: [console.groq.com/docs](https://console.groq.com/docs)

---

### Made with ❤️ using Next.js, React, and AI