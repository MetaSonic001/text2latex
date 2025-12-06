'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import katex from 'katex';

const API_URL = '/api/convert';

interface ConversionResponse {
  success: boolean;
  latex: string;
  latex_display?: string;
  preview_data_url?: string;
  error?: string;
}

// KaTeX rendering component
const RenderedMath = ({ latex }: { latex: string }) => {
  const [html, setHtml] = useState('');

  useEffect(() => {
    if (latex) {
      try {
        // Remove outer $ or $$ for KaTeX
        let cleanLatex = latex;
        if (cleanLatex.startsWith('$$') && cleanLatex.endsWith('$$')) {
          cleanLatex = cleanLatex.slice(2, -2);
        } else if (cleanLatex.startsWith('$') && cleanLatex.endsWith('$')) {
          cleanLatex = cleanLatex.slice(1, -1);
        }

        const rendered = katex.renderToString(cleanLatex, {
          displayMode: latex.startsWith('$$') && latex.endsWith('$$'),
          throwOnError: false,
          colorIsTextColor: true
        });
        setHtml(rendered);
      } catch (error) {
        setHtml(`<span style="color: red;">Error rendering LaTeX: ${latex}</span>`);
      }
    }
  }, [latex]);

  return (
    <div 
      className="text-gray-900" 
      dangerouslySetInnerHTML={{ __html: html }} 
    />
  );
};

export default function Text2LaTeXPage() {
  const [input, setInput] = useState('');
  const [latex, setLatex] = useState('');
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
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

  // Convert function
  const convertToLatex = async (text: string, withPreview: boolean = false) => {
    if (!text.trim()) {
      setLatex('');
      setPreview('');
      setError('');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text,
          render_preview: withPreview,
          include_explanation: false,
        }),
      });

      const data: ConversionResponse = await response.json();

      if (data.success) {
        setLatex(data.latex);
        if (data.preview_data_url) {
          setPreview(data.preview_data_url);
        }
      } else {
        setError(data.error || 'Conversion failed');
      }
    } catch (err) {
      setError('Failed to connect to API. Make sure the server is running.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Debounced conversion for real-time (without preview)
  const debouncedConvert = useCallback(
    debounce((text: string) => {
      convertToLatex(text, false);
    }, 600),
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

  // Generate preview on button click
  const handleGeneratePreview = () => {
    if (input.trim()) {
      convertToLatex(input, true);
    }
  };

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

  // Export rendered math as PNG (simplified version)
  const exportAsPNG = () => {
    if (!latex) return;
    
    // For now, trigger the preview generation which creates a PNG
    convertToLatex(input, true);
    // The preview will be shown, user can right-click to save
    alert('PNG preview generated! Right-click on the preview image below to save as PNG.');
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
  ];

  const loadExample = (example: string) => {
    setInput(example);
    convertToLatex(example, true);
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
              Convert natural language to professional LaTeX mathematics
            </p>
            <div className="flex items-center justify-center gap-2 mt-4">
              <div className={`w-2 h-2 rounded-full ${loading ? 'bg-gray-400' : 'bg-gray-600'}`} />
              <span className="text-sm text-gray-500">
                {loading ? 'Converting...' : 'Ready'}
              </span>
            </div>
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
                  Natural Language Input
                </h2>
              </div>
              <div className="p-6">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={handleInputChange}
                  placeholder="Type your mathematical expression in plain English...

e.g., 'the integral of x squared from 0 to infinity'"
                  className="w-full h-64 p-4 border border-gray-300 rounded-md focus:border-gray-500 focus:ring-1 focus:ring-gray-500 transition-colors resize-none text-gray-900 placeholder-gray-500 bg-white"
                  disabled={loading}
                />
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-sm text-gray-600">
                    {input.length} characters
                  </span>
                  <button
                    onClick={handleGeneratePreview}
                    disabled={!input.trim() || loading}
                    className="px-4 py-2 bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                  >
                    Generate Preview
                  </button>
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
                  Rendered Math & LaTeX Code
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
                {loading ? (
                  <div className="h-64 flex items-center justify-center">
                    <div className="text-center">
                      <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                      <p className="text-sm text-gray-500 mt-3">Converting...</p>
                    </div>
                  </div>
                ) : error ? (
                  <div className="h-64 flex items-center justify-center">
                    <div className="text-center text-red-500">
                      <div className="text-4xl mb-2">⚠️</div>
                      <p className="text-sm">{error}</p>
                    </div>
                  </div>
                ) : latex ? (
                  <div className="space-y-3">
                    <div className="bg-white border-2 border-gray-200 rounded-lg p-6 min-h-[120px] flex items-center justify-center">
                      <RenderedMath latex={latex} />
                    </div>
                    <div className="bg-gray-900 rounded-lg p-4 overflow-x-auto">
                      <code className="text-green-400 text-sm font-mono break-all">
                        {latex}
                      </code>
                    </div>
                    <div className="text-xs text-gray-500">
                      ✓ LaTeX code generated and rendered successfully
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

            {/* Preview Output */}
            {preview && (
              <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
                <div className="bg-gray-50 border-b border-gray-200 px-6 py-4">
                  <h2 className="text-lg font-semibold text-gray-900">
                    PNG Preview
                  </h2>
                </div>
                <div className="p-6">
                  <div className="bg-white border-2 border-gray-200 rounded-md p-6 flex items-center justify-center min-h-[200px]">
                    <img
                      src={preview}
                      alt="LaTeX Preview"
                      className="max-w-full h-auto shadow-sm"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Info Banner */}
        <div className="mt-8 bg-gray-50 border border-gray-200 rounded-lg p-6">
          <div className="flex items-start gap-4">
            <div className="text-2xl">ℹ️</div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">
                How it works
              </h3>
              <p className="text-sm text-gray-700 leading-relaxed mb-4">
                Simply type your mathematical expression in plain English, and
                our AI will instantly convert it to LaTeX code. The conversion
                happens in real-time as you type. Click "Generate Preview" to
                see a rendered image of your LaTeX equation.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">•</span>
                  <span>Basic math expressions</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">•</span>
                  <span>Integrals & derivatives</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900">•</span>
                  <span>Matrices & Greek letters</span>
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
            <p>Powered by Groq Llama 3.1 8B • Built with Next.js & FastAPI</p>
          </div>
        </div>
      </footer>
    </div>
  );
}