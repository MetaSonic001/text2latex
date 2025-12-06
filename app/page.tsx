'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import katex from 'katex';
import html2canvas from 'html2canvas';
import Groq from 'groq-sdk';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

const groq = new Groq({
  apiKey: process.env.NEXT_PUBLIC_GROQ_API_KEY,
  dangerouslyAllowBrowser: true,
});

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'math-field': any;
    }
  }
}

// KaTeX rendering component
const RenderedMath = ({ latex, inline = false }: { latex: string, inline?: boolean }) => {
  const [html, setHtml] = useState('');

  useEffect(() => {
    if (latex) {
      try {
        let cleanLatex = latex.trim();
        let displayMode = false;

        // Check if it's already wrapped in delimiters
        if (cleanLatex.startsWith('$$') && cleanLatex.endsWith('$$')) {
          displayMode = true;
          cleanLatex = cleanLatex.slice(2, -2);
        } else if (cleanLatex.startsWith('$') && cleanLatex.endsWith('$')) {
          displayMode = false;
          cleanLatex = cleanLatex.slice(1, -1);
        } else {
          // If no delimiters and contains complex math symbols, assume display mode
          displayMode = /\\[a-zA-Z]+|[_^]|\frac|sum|int|lim/.test(cleanLatex);
        }

        // Override displayMode if inline is specified
        if (inline) displayMode = false;

        const rendered = katex.renderToString(cleanLatex, {
          displayMode: displayMode,
          throwOnError: false,
          colorIsTextColor: true,
          strict: false
        });
        setHtml(rendered);
      } catch (error) {
        console.error('KaTeX rendering error:', error);
        setHtml(`<span style="color: red; font-family: monospace;">Error rendering LaTeX: ${latex.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>`);
      }
    } else {
      setHtml('');
    }
  }, [latex, inline]);

  const Element = inline ? 'span' : 'div';
  return <Element className="text-gray-900" dangerouslySetInnerHTML={{ __html: html }} />;
};

export default function Text2LaTeXPage() {
  const [input, setInput] = useState('');
  const [latex, setLatex] = useState('');
  const [mode, setMode] = useState<'latex' | 'markdown'>('latex');
  const [loading, setLoading] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Debounce function
  const debounce = (func: Function, wait: number) => {
    let timeout: NodeJS.Timeout;
    return (...args: any[]) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func(...args), wait);
    };
  };

  // Check if text contains Markdown syntax
  const isMarkdown = (text: string): boolean => {
    // Check for common Markdown patterns
    const markdownPatterns = [
      /^#{1,6}\s/m,  // Headers
      /\*\*.*?\*\*/,  // Bold
      /\*.*?\*/,      // Italic
      /_.*?_/,        // Italic underscore
      /\[.*?\]\(.*?\)/, // Links
      /!\[.*?\]\(.*?\)/, // Images
      /```[\s\S]*?```/, // Code blocks
      /`.*?`/,        // Inline code
      /^>\s/m,        // Blockquotes
      /^[-*+]\s/m,    // Unordered lists
      /^\d+\.\s/m,    // Ordered lists
      /^---+$/m,      // Horizontal rules
      /^\*\*\*$/m,    // Horizontal rules
      /^___+$/m,      // Horizontal rules
    ];
    
    return markdownPatterns.some(pattern => pattern.test(text));
  };

  // Convert mixed content (natural language + LaTeX)
  const convertMixedContent = async (text: string): Promise<string> => {
    // Split text into segments: LaTeX expressions and natural language
    const segments: Array<{ type: 'latex' | 'text', content: string }> = [];
    
    // Use regex to find LaTeX expressions and split around them
    const latexRegex = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\\\[[\s\S]*?\\\]|\\\(.*?\\\))/g;
    let lastIndex = 0;
    let match;
    
    while ((match = latexRegex.exec(text)) !== null) {
      // Add text before the LaTeX expression
      if (match.index > lastIndex) {
        const textSegment = text.slice(lastIndex, match.index).trim();
        if (textSegment) {
          segments.push({ type: 'text', content: textSegment });
        }
      }
      
      // Add the LaTeX expression
      segments.push({ type: 'latex', content: match[0] });
      lastIndex = match.index + match[0].length;
    }
    
    // Add remaining text after the last LaTeX expression
    if (lastIndex < text.length) {
      const remainingText = text.slice(lastIndex).trim();
      if (remainingText) {
        segments.push({ type: 'text', content: remainingText });
      }
    }
    
    // Convert natural language segments
    const convertedSegments = await Promise.all(
      segments.map(async (segment) => {
        if (segment.type === 'latex') {
          // Normalize LaTeX delimiters for KaTeX compatibility
          let normalized = segment.content;
          normalized = normalized.replace(/\\\(/g, '$').replace(/\\\)/g, '$');
          normalized = normalized.replace(/\\\[/g, '$$').replace(/\\\]/g, '$$');
          return normalized;
        } else {
          // Check if this text segment should be converted to LaTeX
          if (shouldConvertToLatex(segment.content)) {
            // Convert natural language to LaTeX using AI
            try {
              const response = await groq.chat.completions.create({
                messages: [
                  {
                    role: 'system',
                    content: 'You are a LaTeX math expression generator. Your ONLY task is to convert natural language descriptions of mathematical expressions into LaTeX code. Do NOT answer questions, provide explanations, or add any text other than LaTeX. Always wrap your response in LaTeX delimiters: use $$...$$ for display math and $...$ for inline math. Return ONLY the LaTeX code with delimiters. If the input is not a mathematical expression description, return an empty string.',
                  },
                  {
                    role: 'user',
                    content: segment.content,
                  },
                ],
                model: 'llama-3.1-8b-instant',
                temperature: 0.1,
                max_tokens: 200,
              });
              
              const generatedLatex = response.choices[0]?.message?.content?.trim() || '';
              return generatedLatex || segment.content; // Keep original if not mathematical or conversion fails
            } catch (error) {
              console.error('Natural language conversion error:', error);
              return segment.content; // Fallback to original text
            }
          } else {
            // Leave non-mathematical text as-is
            return segment.content;
          }
        }
      })
    );
    
    // Join segments back together
    return convertedSegments.join(' ');
  };

  // Determine if text should be converted to LaTeX
  const shouldConvertToLatex = (text: string): boolean => {
    // Skip very short text (likely punctuation or single words)
    if (text.length < 3) return false;
    
    const lowerText = text.toLowerCase();
    
    // First check: if it looks like a complete sentence with question/statement words, don't convert
    const sentenceIndicators = ['explain', 'describe', 'what is', 'why', 'how', 'when', 'where', 'which', 'who', 'state', 'prove', 'show', 'find', 'solve', 'calculate', 'determine', 'evaluate', 'given', 'consider', 'suppose', 'assume', 'let us', 'we have', 'there is', 'there are', 'it is', 'they are'];
    
    if (sentenceIndicators.some(indicator => lowerText.includes(indicator))) {
      // Additional check: if it's a long sentence (>100 chars) or contains multiple sentence indicators, definitely don't convert
      if (text.length > 80 || sentenceIndicators.filter(indicator => lowerText.includes(indicator)).length > 1) {
        return false;
      }
      // If it's shorter and contains sentence indicators, still likely not math
      if (text.length > 50) {
        return false;
      }
    }
    
    // Mathematical keywords that indicate conversion is needed
    const mathKeywords = [
      'matrix', 'vector', 'integral', 'derivative', 'function', 'equation',
      'sum', 'product', 'limit', 'series', 'sequence', 'fraction',
      'square root', 'cube root', 'exponential', 'logarithm', 'trigonometric',
      'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'arcsin', 'arccos', 'arctan',
      'sinh', 'cosh', 'tanh', 'plus', 'minus', 'times', 'divided by',
      'equals', 'greater than', 'less than', 'squared', 'cubed', 'power',
      'root', 'over', 'fraction', 'numerator', 'denominator', 'variable',
      'constant', 'coefficient', 'term', 'expression', 'formula'
    ];
    
    // Check for mathematical keywords
    if (mathKeywords.some(keyword => lowerText.includes(keyword))) {
      // But if it also has sentence indicators and is long, don't convert
      if (sentenceIndicators.some(indicator => lowerText.includes(indicator)) && text.length > 60) {
        return false;
      }
      return true;
    }
    
    // Check for mathematical patterns (numbers, operators, etc.)
    const mathPatterns = [
      /\d+[\+\-\*\/×÷=<>≤≥≠≈]\d+/,  // Basic arithmetic
      /\d+\s*(to|by|times|plus|minus)\s*\d+/,  // Word arithmetic
      /\d+\s*(squared|cubed|power)/,  // Powers
      /x\s*\^\s*\d+/,  // Variables with exponents
      /\d+\s*x\s*[\+\-]\s*\d+/,  // Linear expressions
      /from\s+\d+\s+to\s+\d+/,  // Ranges
      /\d+\s*×\s*\d+/,  // Multiplication symbol
      /\d+\s*÷\s*\d+/,  // Division symbol
    ];
    
    if (mathPatterns.some(pattern => pattern.test(lowerText))) {
      return true;
    }
    
    // If text is very short and contains numbers/symbols, likely math
    if (text.length < 50 && (/\d/.test(text) || /[+\-*/=<>]/.test(text))) {
      return true;
    }
    
    // Default: don't convert (err on the side of caution)
    return false;
  };

  // Convert function
  const convertToLatex = async (text: string) => {
    if (!text.trim()) {
      setLatex('');
      setMode('latex');
      return;
    }

    // Check if contains LaTeX delimiters or backslashes first (highest priority)
    if (text.includes('\\') || text.includes('\\(') || text.includes('\\[') || text.includes('$')) {
      // Check if this is text with embedded LaTeX (contains both text and LaTeX)
      const hasDollarMath = text.includes('$');
      const hasInlineMath = text.includes('\\(');
      const hasDisplayMath = text.includes('\\[');
      
      // If it has math delimiters, check if there's text outside them
      if (hasDollarMath || hasInlineMath || hasDisplayMath) {
        // Simple check: if the text has letters/spaces outside of math expressions
        const textWithoutMath = text
          .replace(/\$.*?\$/g, ' ')
          .replace(/\\\(.*?\\\)/g, ' ')
          .replace(/\\\[.*?\\\]/g, ' ');
        
        const hasTextOutsideMath = /[a-zA-Z]/.test(textWithoutMath.trim());
        
        if (hasTextOutsideMath) {
          // Treat as text with embedded math - need to convert natural language parts
          setLoading(true);
          setMode('markdown');
          try {
            // Parse and convert mixed content
            const convertedText = await convertMixedContent(text);
            setLatex(convertedText);
          } catch (error) {
            console.error('Mixed content conversion error:', error);
            setLatex(text); // Fallback to original text
          } finally {
            setLoading(false);
          }
          return;
        } else {
          // Pure LaTeX expression
          setMode('latex');
          // Normalize LaTeX: ensure it's wrapped in proper delimiters
          let normalizedLatex = text.trim();
          if (!normalizedLatex.startsWith('$') && !normalizedLatex.startsWith('$$') && 
              !normalizedLatex.includes('\\(') && !normalizedLatex.includes('\\[')) {
            // If no delimiters, wrap in $$ for display mode (default for standalone expressions)
            normalizedLatex = `$${normalizedLatex}$`;
          } else {
            // Convert different LaTeX delimiters to KaTeX format
            // \( ... \) -> $ ... $
            normalizedLatex = normalizedLatex.replace(/\\\(/g, '$').replace(/\\\)/g, '$');
            // \[ ... \] -> $$ ... $$
            normalizedLatex = normalizedLatex.replace(/\\\[/g, '$$').replace(/\\\]/g, '$$');
          }
          setLatex(normalizedLatex);
        }
      } else {
        // Contains backslashes but not math delimiters - treat as LaTeX
        setMode('latex');
        setLatex(text);
      }
      return;
    }

    // Check if it's Markdown (but doesn't contain LaTeX)
    if (isMarkdown(text)) {
      setMode('markdown');
      setLatex(text);
      return;
    }

    // Otherwise, treat as natural language and convert
    setLoading(true);
    setMode('latex');
    try {
      const response = await groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: 'You are a LaTeX math expression generator. Your ONLY task is to convert natural language descriptions of mathematical expressions into LaTeX code. Do NOT answer questions, provide explanations, or add any text other than LaTeX. Always wrap your response in LaTeX delimiters: use $$...$$ for display math and $...$ for inline math. Return ONLY the LaTeX code with delimiters. If the input is not a mathematical expression description, return an empty string.',
          },
          {
            role: 'user',
            content: text,
          },
        ],
        model: 'llama-3.1-8b-instant',
        temperature: 0.1,
        max_tokens: 200,
      });

      const generatedLatex = response.choices[0]?.message?.content?.trim() || '';
      setLatex(generatedLatex || text); // Fallback to original text if no LaTeX generated
    } catch (error) {
      console.error('Conversion error:', error);
      setLatex(`Error converting: ${text}`);
    } finally {
      setLoading(false);
    }
  };

  // Debounced conversion
  const debouncedConvert = useCallback(
    debounce((text: string) => {
      convertToLatex(text);
    }, 800),
    []
  );

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInput(value);
    debouncedConvert(value);
  };

  // Maintain focus when conversion completes
  useEffect(() => {
    if (textareaRef.current && !loading) {
      textareaRef.current.focus();
    }
  }, [latex, loading]);

  // Copy to clipboard
  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(latex);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Export rendered math as PNG
  const exportAsPNG = () => {
    const mathElement = document.querySelector('.rendered-math');
    if (!mathElement) return;
    
    html2canvas(mathElement as HTMLElement, {
      backgroundColor: '#ffffff',
      scale: 2,
    }).then((canvas) => {
      const link = document.createElement('a');
      link.download = 'math-expression.png';
      link.href = canvas.toDataURL();
      link.click();
    }).catch((err) => {
      console.error('Failed to export PNG:', err);
    });
  };

  // Download LaTeX as .tex file
  const downloadLaTeX = () => {
    if (!latex) return;

    const blob = new Blob([latex], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'math-expression.tex';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Example prompts
  const examples = [
    'x squared plus y squared',
    'the integral of x squared from 0 to infinity',
    'alpha times beta equals gamma',
    'a 2 by 2 matrix with 1, 2, 3, 4',
    'sum from n equals 1 to infinity of 1 over n squared',
    'partial derivative of f with respect to x',
    '\\frac{d}{dx} \\sin(x) = \\cos(x)',
    'x^{2} + y^{2} = r^{2}',
    '\\int_{0}^{\\infty} e^{-x} dx = 1',
  ];

  const loadExample = (text: string) => {
    setInput(text);
    convertToLatex(text);
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              Text2LaTeX
            </h1>
            <p className="text-lg text-gray-600">
              Convert natural language, LaTeX, or Markdown to beautifully typeset LaTeX mathematics
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Panel - Input */}
          <div className="space-y-6">
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
              <div className="bg-gray-50 border-b border-gray-200 px-6 py-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  Input (Natural Language, LaTeX, or Markdown)
                </h2>
              </div>
              <div className="p-6">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={handleInputChange}
                  placeholder="Type natural language, LaTeX, or Markdown with math...

Natural language: 'x squared plus y squared'
LaTeX: x^{2} + y^{2} or \(f(x) = \frac{1}{x}\)
Markdown: # Title\n\nSome **bold** text with $x^2$ or \(\int x\,dx\)"
                  className="w-full h-64 p-4 border border-gray-300 rounded-md focus:border-gray-500 focus:ring-1 focus:ring-gray-500 transition-colors resize-none text-gray-900 placeholder-gray-500 bg-white"
                  disabled={loading}
                />
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-sm text-gray-600">
                    {input.length} characters
                  </span>
                  {loading && (
                    <div className="flex items-center gap-2">
                      <div className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-gray-500 border-t-transparent"></div>
                      <span className="text-sm text-gray-500">Converting...</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Examples Section */}
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6">
              <h3 className="font-semibold text-gray-900 mb-4">
                Example Expressions
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {examples.map((example, idx) => (
                  <button
                    key={idx}
                    onClick={() => loadExample(example)}
                    className="text-left text-sm p-3 bg-gray-50 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 rounded-md transition-colors text-gray-700 hover:text-gray-900"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Panel - Output */}
          <div className="space-y-6">
            {/* LaTeX Code Output */}
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
              <div className="bg-gray-50 border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">
                  Typeset LaTeX & Rendered Math
                </h2>
                {latex && (
                  <div className="flex gap-2">
                    <button
                      onClick={copyToClipboard}
                      className="text-gray-700 hover:text-gray-900 transition-colors text-sm bg-white border border-gray-300 px-3 py-1 rounded-md hover:border-gray-400"
                    >
                      {copySuccess ? '✓ Copied' : 'Copy LaTeX'}
                    </button>
                    <button
                      onClick={downloadLaTeX}
                      className="text-gray-700 hover:text-gray-900 transition-colors text-sm bg-white border border-gray-300 px-3 py-1 rounded-md hover:border-gray-400"
                    >
                      Download .tex
                    </button>
                    <button
                      onClick={exportAsPNG}
                      className="text-gray-700 hover:text-gray-900 transition-colors text-sm bg-white border border-gray-300 px-3 py-1 rounded-md hover:border-gray-400"
                    >
                      🖼️ Generate PNG
                    </button>
                  </div>
                )}
              </div>
              <div className="p-4">
                {latex ? (
                  <div className="space-y-3">
                    <div className="bg-white border-2 border-gray-200 rounded-lg p-6 min-h-[120px] flex items-center justify-center rendered-math">
                      {mode === 'markdown' ? (
                        <div className="text-gray-900">
                          <ReactMarkdown
                            remarkPlugins={[remarkMath]}
                            rehypePlugins={[[rehypeKatex, {
                              throwOnError: false,
                              errorColor: '#cc0000',
                              displayMode: false,
                              fleqn: false
                            }]]}
                            className="prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-900 prose-strong:text-gray-900 prose-code:text-gray-900 prose-pre:bg-gray-100 prose-pre:text-gray-900 prose-li:text-gray-900 prose-ul:text-gray-900 prose-ol:text-gray-900"
                            components={{
                              p: ({ children }) => <p className="text-gray-900 mb-4 leading-relaxed">{children}</p>,
                              h1: ({ children }) => <h1 className="text-2xl font-bold text-gray-900 mb-4 mt-6">{children}</h1>,
                              h2: ({ children }) => <h2 className="text-xl font-bold text-gray-900 mb-3 mt-5">{children}</h2>,
                              h3: ({ children }) => <h3 className="text-lg font-bold text-gray-900 mb-2 mt-4">{children}</h3>,
                              strong: ({ children }) => <strong className="font-bold text-gray-900">{children}</strong>,
                              em: ({ children }) => <em className="italic text-gray-900">{children}</em>,
                              code: ({ children }) => <code className="bg-gray-100 text-gray-900 px-1 py-0.5 rounded text-sm font-mono">{children}</code>,
                              pre: ({ children }) => <pre className="bg-gray-100 text-gray-900 p-3 rounded overflow-x-auto mb-4">{children}</pre>,
                              ul: ({ children }) => <ul className="text-gray-900 mb-4 ml-6 list-disc">{children}</ul>,
                              ol: ({ children }) => <ol className="text-gray-900 mb-4 ml-6 list-decimal">{children}</ol>,
                              li: ({ children }) => <li className="text-gray-900 mb-1">{children}</li>,
                              blockquote: ({ children }) => <blockquote className="border-l-4 border-gray-300 pl-4 italic text-gray-700 mb-4">{children}</blockquote>,
                              hr: () => <hr className="border-gray-300 my-6" />,
                              img: ({ src, alt }) => <img src={src} alt={alt} className="max-w-full h-auto my-4 rounded-lg shadow-sm" />,
                              a: ({ href, children }) => <a href={href} className="text-blue-600 hover:text-blue-800 underline" target="_blank" rel="noopener noreferrer">{children}</a>,
                            }}
                          >
                            {latex}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <RenderedMath latex={latex} />
                      )}
                    </div>
                    <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                      <code className="text-green-400 text-sm font-mono break-all">
                        {latex}
                      </code>
                    </div>
                    <div className="text-xs text-gray-500">
                      ✓ {mode === 'markdown' ? 'Markdown' : 'LaTeX'} rendered and typeset successfully
                    </div>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-gray-400 text-center">
                    <div>
                      <div className="text-5xl mb-3">📝</div>
                      <p className="text-sm">
                        Start typing to see LaTeX output...
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>        {/* Info Banner */}
        <div className="mt-8 bg-gray-50 border border-gray-200 rounded-lg p-6">
          <div className="flex items-start gap-4">
            <div className="text-2xl">ℹ️</div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">
                How to use
              </h3>
              <p className="text-sm text-gray-700 leading-relaxed mb-4">
                Type natural language descriptions, LaTeX code, or Markdown with math expressions.
                All math formulas are automatically converted and displayed in properly formatted LaTeX.
                Natural language is converted to LaTeX using AI, LaTeX code is normalized and formatted,
                and Markdown content with embedded math is rendered with proper LaTeX formatting.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">•</span>
                  <span>Natural language input</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">•</span>
                  <span>LaTeX code support</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">•</span>
                  <span>Markdown with math</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-gray-500">
            <p>Built with Next.js, React, KaTeX, and Groq AI</p>
          </div>
        </div>
      </footer>
    </div>
  );
}