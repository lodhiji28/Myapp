
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateInfographic, BrandingConfig } from './services/geminiService';
import { LoadingSpinner } from './components/LoadingSpinner';
import { SparklesIcon, DocumentTextIcon, LightBulbIcon, ExclamationTriangleIcon, DownloadIcon, FullscreenIcon, ExitFullscreenIcon, PdfIcon, AdjustmentsHorizontalIcon, ClipboardIcon, ClipboardCheckIcon, TagIcon, UserCircleIcon, LinkIcon, GoogleDocsIcon, LayoutIcon, PaletteIcon, ImageIcon, PencilSquareIcon, PencilIcon, XMarkIcon } from './components/IconComponents';

// Declare external libraries from global scope (window)
declare const html2pdf: any;
declare const htmlToImage: any;
declare const panzoom: any;

type BrandingOption = 'default' | 'without' | 'custom';
export interface CustomBrandingDetails {
  creatorName: string;
  channelName: string;
  telegramUrl: string;
  youtubeUrl: string;
  copyrightText: string;
}
type DesignTemplate = 'ai' | 'professional' | 'mindmap' | 'flashcard' | 'handwritten';
type ColorPalette = 'ai' | 'vibrant_purple' | 'ocean_blues' | 'forest_greens' | 'sunset_oranges';


/**
 * Fetches the Google Fonts stylesheet, embeds the font files as base64 data URIs,
 * and injects them into the document head. This is necessary to avoid cross-origin
 * security errors when rendering the document with libraries like html2canvas.
 * @param doc The document to embed fonts into (e.g., an iframe's contentDocument).
 * @returns A cleanup function to remove the embedded styles and restore the original link.
 */
const embedGoogleFontsInDocument = async (doc: Document): Promise<() => void> => {
    const fontLink = doc.querySelector<HTMLLinkElement>('link[href^="https://fonts.googleapis.com"]');
    if (!fontLink) return () => {}; // Return an empty cleanup function.

    try {
        // Use a user-agent that gets woff2 files for modern browsers, as they are smaller.
        const woff2UserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
        
        const cssResponse = await fetch(fontLink.href, {
            headers: { 'User-Agent': woff2UserAgent }
        });

        if (!cssResponse.ok) {
            console.warn(`Failed to fetch font CSS from ${fontLink.href}`);
            return () => {};
        }

        let cssText = await cssResponse.text();
        
        // Find all .woff2 font URLs
        const fontUrlMatches = cssText.match(/url\((https?:\/\/[^)]+\.woff2)\)/g);
        if (!fontUrlMatches) {
            console.warn("No .woff2 font URLs found in the fetched CSS. Image/PDF export might not have custom fonts.");
            return () => {};
        }

        // Fetch each font file and convert it to a data URL
        const fontPromises = fontUrlMatches.map(async (match) => {
            const url = match.replace(/url\(['"]?|['"]?\)/g, '');
            try {
                const fontResponse = await fetch(url);
                if (!fontResponse.ok) return { url, dataUrl: null };
                const blob = await fontResponse.blob();
                
                return new Promise<{url: string; dataUrl: string | null}>((resolve) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve({ url, dataUrl: reader.result as string });
                    reader.onerror = () => resolve({ url, dataUrl: null });
                    reader.readAsDataURL(blob);
                });
            } catch (e) {
                console.error(`Failed to fetch font file: ${url}`, e);
                return { url, dataUrl: null };
            }
        });

        const settledFonts = await Promise.all(fontPromises);

        // Replace original font URLs with their base64 data URL equivalents
        for (const { url, dataUrl } of settledFonts) {
            if (dataUrl) {
                cssText = cssText.replace(url, dataUrl);
            }
        }

        // Create a new <style> element with the embedded fonts
        const styleElement = doc.createElement('style');
        styleElement.id = 'embedded-fonts-style';
        styleElement.textContent = cssText;
        doc.head.appendChild(styleElement);

        // Temporarily disable the original link to prevent it from being processed
        const originalHref = fontLink.href;
        fontLink.removeAttribute('href');
        
        // Return a cleanup function to restore the document's original state
        return () => {
            doc.head.removeChild(styleElement);
            fontLink.setAttribute('href', originalHref);
        };
    } catch (error) {
        console.error('Error embedding fonts:', error);
        return () => {}; // Return an empty cleanup function on error.
    }
};


const App: React.FC = () => {
  const [inputText, setInputText] = useState<string>('');
  const [noteStyle, setNoteStyle] = useState<string>('');
  const [brandingOption, setBrandingOption] = useState<BrandingOption>('default');
  const [designTemplate, setDesignTemplate] = useState<DesignTemplate>('ai');
  const [colorPalette, setColorPalette] = useState<ColorPalette>('ai');
  const [customBranding, setCustomBranding] = useState<CustomBrandingDetails>({
    creatorName: '@ApniTaiyarii',
    channelName: 'APNI TAIYARII',
    telegramUrl: 'https://t.me/ApniTaiyarii',
    youtubeUrl: 'https://www.youtube.com/@Apnitaiyarii',
    copyrightText: 'Copyright ©️ 2025 ~ If You are Posting Our Content in others platforms and channels than mention our Credit.'
  });
  const [generatedHtml, setGeneratedHtml] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [isDownloadingImage, setIsDownloadingImage] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreenActive, setIsFullscreenActive] = useState<boolean>(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isPenModeActive, setIsPenModeActive] = useState<boolean>(false);
  const [isPenConfigVisible, setIsPenConfigVisible] = useState<boolean>(false);
  const [penConfig, setPenConfig] = useState({ color: '#ef4444', size: 5, fadeout: 2 });


  const iframeRef = useRef<HTMLIFrameElement>(null);
  const fullscreenSectionRef = useRef<HTMLElement>(null);
  const panzoomInstanceRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const linesRef = useRef<any[]>([]);
  const animationFrameRef = useRef<number>();
  const touchStateRef = useRef<{ isDrawing: boolean; isPanning: boolean; lastPanPoint: { x: number; y: number } | null; initialPinchDistance: number; }>({ isDrawing: false, isPanning: false, lastPanPoint: null, initialPinchDistance: 0 });


  const handleCustomBrandingChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setCustomBranding(prev => ({ ...prev, [name]: value }));
  };

  const handleGenerate = useCallback(async () => {
    if (!inputText.trim()) {
      setError('Please enter some text to generate an infographic.');
      return;
    }
    if (!process.env.API_KEY) {
      setError('API_KEY is not configured. Please set the API_KEY environment variable.');
      console.error('API_KEY is missing.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setGeneratedHtml('');
    setIsEditing(false); // Disable editing mode on new generation
    setIsPenModeActive(false); // Disable pen mode on new generation

    try {
      const brandingConfig: BrandingConfig = {
        type: brandingOption,
        details: brandingOption === 'custom' ? customBranding : undefined
      };
      const htmlContent = await generateInfographic(inputText, noteStyle, brandingConfig, designTemplate, colorPalette);
      setGeneratedHtml(htmlContent);
    } catch (err) {
      console.error('Error generating infographic:', err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred. Please check the console.');
    } finally {
      setIsLoading(false);
    }
  }, [inputText, noteStyle, brandingOption, customBranding, designTemplate, colorPalette]);

  const handleDownloadHtml = useCallback(() => {
    let htmlToDownload: string = '';
    let filenameBase: string = 'ai_infographic'; // Default filename base

    const docSource = iframeRef.current?.contentDocument;

    if (docSource && docSource.documentElement) {
        htmlToDownload = docSource.documentElement.outerHTML;
    } else if (generatedHtml) { 
        htmlToDownload = generatedHtml;
    }

    if (!htmlToDownload) {
        console.warn("No HTML content to download.");
        setError("No infographic content available to download.");
        return;
    }
    
    try {
        const parser = new DOMParser();
        const parsedDoc = parser.parseFromString(htmlToDownload, "text/html");
        
        const metaTag = parsedDoc.querySelector('meta[name="topic-for-filename"]');
        const metaContentRaw = metaTag?.getAttribute('content');
        const metaContent = metaContentRaw ? metaContentRaw.trim() : null;

        if (metaContent) {
            filenameBase = metaContent;
        } else {
            const titleTag = parsedDoc.querySelector('title');
            const titleContentRaw = titleTag?.textContent;
            const titleContent = titleContentRaw ? titleContentRaw.trim() : null;
            if (titleContent) {
                filenameBase = titleContent.replace(/[\s/\\?%*:|"<>]+/g, '_').replace(/^_+|_+$/g, '');
                 if (!filenameBase) {
                    filenameBase = 'ai_infographic';
                }
            }
        }
    } catch (e) {
        console.warn("Error parsing HTML for filename, using default.", e);
    }
     if (!filenameBase.trim()) {
        filenameBase = 'ai_infographic';
    }

    htmlToDownload = htmlToDownload.replace(/<body([^>]*)contenteditable=(["'])true\2([^>]*)>/gi, (match, p1, quote, p3) => {
      let otherAttributes = (p1 + p3).replace(/contenteditable\s*=\s*(["'])?true\1?/i, '');
      return `<body${otherAttributes} contenteditable="false">`;
    });
    if (!htmlToDownload.includes('contenteditable="false"')) {
        htmlToDownload = htmlToDownload.replace('contenteditable="true"', 'contenteditable="false"');
    }


    const blob = new Blob([htmlToDownload], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenameBase}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [generatedHtml, setError]);

  const handleDownloadPdf = useCallback(async () => {
    const iframeDoc = iframeRef.current?.contentWindow?.document;
    if (!iframeDoc || !iframeRef.current?.contentWindow?.document.documentElement) {
      setError("Infographic content is not available or ready for PDF conversion.");
      console.error("PDF Conversion: Iframe content not found.");
      return;
    }
    if (typeof html2pdf === 'undefined') {
      setError("PDF generation library (html2pdf.js) is not loaded. Please check your internet connection or contact support.");
      console.error("html2pdf is not defined. Make sure the library is loaded.");
      return;
    }

    const defaultFilename = "ai_infographic.pdf";
    let fileNameInput: string | null = "";
    try {
        fileNameInput = window.prompt("Enter filename for PDF (e.g., my_notes.pdf):", defaultFilename);
    } catch (e) {
        console.info("Window prompt for PDF filename was blocked or closed by user/browser.")
        setError("Could not display filename prompt. PDF download cancelled.");
        return;
    }


    if (fileNameInput === null) { // User clicked cancel
      return;
    }
    
    const fileName = (fileNameInput.trim() === "" ? defaultFilename : fileNameInput.endsWith('.pdf') ? fileNameInput : `${fileNameInput}.pdf`);

    setIsGeneratingPdf(true);
    setError(null);

    let cleanupFonts: (() => void) | undefined;
    let originalIframeBg: string | undefined;

    try {
      const elementToConvert = iframeDoc.documentElement;

      // Embed fonts to prevent cross-origin issues
      cleanupFonts = await embedGoogleFontsInDocument(iframeDoc);
      
      if (iframeRef.current) {
        originalIframeBg = iframeRef.current.style.background;
        iframeRef.current.style.background = 'white';
      }


      const options = {
        margin: [10, 5, 10, 5], 
        filename: fileName,
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: {
          scale: 2, 
          logging: false,
          useCORS: true, 
          backgroundColor: null,
        },
        jsPDF: {
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait',
        },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'], before: '.page-break-before' }
      };

      await html2pdf().from(elementToConvert).set(options).save();
      
      if (iframeRef.current && originalIframeBg !== undefined) {
          iframeRef.current.style.background = originalIframeBg;
      }

    } catch (err) {
      console.error("Error generating PDF:", err);
      setError(err instanceof Error ? `PDF Generation Error: ${err.message}` : "An unknown error occurred during PDF generation.");
    } finally {
      if (cleanupFonts) cleanupFonts(); // Clean up the embedded font styles
      setIsGeneratingPdf(false);
       if (iframeRef.current && originalIframeBg !== undefined) {
           iframeRef.current.style.background = originalIframeBg || ''; 
       }
    }
  }, [setError]); 

  const handleDownloadImage = useCallback(async () => {
    const iframeDoc = iframeRef.current?.contentWindow?.document;
    if (!iframeDoc) {
      setError("Infographic content is not available to download as an image.");
      return;
    }
     if (typeof htmlToImage === 'undefined') {
      setError("Image generation library (html-to-image.js) is not loaded.");
      console.error("htmlToImage is not defined.");
      return;
    }

    setIsDownloadingImage(true);
    setError(null);
    let cleanupFonts: (() => void) | undefined;

    try {
      // Embed fonts to avoid cross-origin security errors during rendering
      cleanupFonts = await embedGoogleFontsInDocument(iframeDoc);

      // For mindmaps, target the specific canvas; otherwise, use the whole body.
      const elementToCapture = iframeDoc.getElementById('mindmap-canvas') || iframeDoc.body;

      const dataUrl = await htmlToImage.toPng(elementToCapture, {
        quality: 1.0,
        pixelRatio: 2, // Higher pixel ratio for better quality
      });
      
      const link = document.createElement('a');
      const filenameBase = iframeDoc.title.replace(/[\s/\\?%*:|"<>]+/g, '_') || 'infographic';
      link.download = `${filenameBase}.png`;
      link.href = dataUrl;
      link.click();

    } catch (err) {
      console.error("Error generating image:", err);
      setError(err instanceof Error ? `Image Generation Error: ${err.message}` : "An unknown error occurred during image generation.");
    } finally {
      if (cleanupFonts) cleanupFonts(); // Clean up the embedded font styles
      setIsDownloadingImage(false);
    }
  }, [setError]);

  const copyHtmlToClipboard = useCallback(() => {
     if (!iframeRef.current?.contentDocument?.documentElement) {
        setError("Infographic content is not available to copy.");
        console.error("Copy Code: Iframe content not found.");
        return Promise.reject(new Error("Iframe content not found."));
    }

    let htmlToCopy = iframeRef.current.contentDocument.documentElement.outerHTML;

    htmlToCopy = htmlToCopy.replace(/<body([^>]*)contenteditable=(["'])true\2([^>]*)>/gi, (match, p1, quote, p3) => {
      let otherAttributes = (p1 + p3).replace(/contenteditable\s*=\s*(["'])?true\1?/i, '');
      return `<body${otherAttributes} contenteditable="false">`;
    });
    if (!htmlToCopy.includes('contenteditable="false"')) {
        htmlToCopy = htmlToCopy.replace('contenteditable="true"', 'contenteditable="false"');
    }

    return navigator.clipboard.writeText(htmlToCopy);
  },[setError]);

  const handleCopyCode = useCallback(() => {
    copyHtmlToClipboard().then(() => {
        setCopyStatus('copied');
        setTimeout(() => setCopyStatus('idle'), 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
        setError('Failed to copy HTML code to clipboard.');
    });
  }, [copyHtmlToClipboard, setError]);

  const handleExportToGoogleDocs = useCallback(() => {
    copyHtmlToClipboard().then(() => {
        window.open('https://docs.google.com/document/create', '_blank');
        setCopyStatus('copied');
        setTimeout(() => setCopyStatus('idle'), 3000); // Give user a bit more time to see the "copied" status
    }).catch(err => {
        console.error('Failed to copy for Google Docs: ', err);
        setError('Could not copy content. Please try the "Copy" button instead.');
    });
}, [copyHtmlToClipboard, setError]);


  const handleToggleFullscreen = useCallback(async () => {
    const elementToFullscreen = fullscreenSectionRef.current;
    if (!elementToFullscreen) return;

    try {
      if (!document.fullscreenElement) {
        await elementToFullscreen.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error("Fullscreen API error:", err);
      setError("Could not toggle fullscreen mode. Your browser might not support it or it was denied.");
      setIsFullscreenActive(!!document.fullscreenElement);
    }
  }, [setError]);

  const handleToggleEditing = useCallback(() => {
    setIsEditing(prev => {
      if (!prev) setIsPenModeActive(false); // Turn off pen when entering edit mode
      return !prev;
    });
  }, []);

  const handleTogglePenMode = useCallback(() => {
    const willBeActive = !isPenModeActive;
    setIsPenModeActive(willBeActive);
    setIsPenConfigVisible(willBeActive); // Show config when pen mode is activated
    if (willBeActive) {
      setIsEditing(false); // Turn off edit when entering pen mode
    }
  }, [isPenModeActive]);


  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreenActive(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Effect to toggle the contentEditable property of the iframe body
  useEffect(() => {
    const iframeDoc = iframeRef.current?.contentDocument;
    if (iframeDoc?.body) {
      iframeDoc.body.contentEditable = isEditing.toString();
      // Add a visual indicator for editing mode
      if (isEditing) {
        iframeDoc.body.style.outline = '2px dashed #8b5cf6'; // Corresponds to violet-500
        iframeDoc.body.style.outlineOffset = '-2px';
      } else {
        iframeDoc.body.style.outline = 'none';
      }
    }
  }, [isEditing, generatedHtml]); // Rerun when editing is toggled or new content is loaded


  // Effect for UNIVERSAL pan-and-zoom on the iframe
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || typeof panzoom === 'undefined') return;

    // Destroy any existing instance
    if (panzoomInstanceRef.current) {
      panzoomInstanceRef.current.dispose();
      panzoomInstanceRef.current = null;
    }
    
    // Only enable panzoom if NOT in editing mode and content exists
    if (!isEditing && generatedHtml) {
      const instance = panzoom(iframe, {
        maxZoom: 5,
        minZoom: 0.1,
        bounds: true,
        boundsPadding: 0.1,
        zoomDoubleClickSpeed: 1, 
        // We handle touch events on the canvas, so this is just for mouse wheel etc.
        filterKey: () => true, 
      });
      panzoomInstanceRef.current = instance;
    }
    
    return () => {
      if (panzoomInstanceRef.current) {
        panzoomInstanceRef.current.dispose();
        panzoomInstanceRef.current = null;
      }
    };
  }, [isEditing, generatedHtml]); 
  

  // Effect for drawing canvas and gesture logic
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isPenModeActive) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    let currentLine: any = null;

    const resizeCanvas = () => {
        if(canvas.parentElement) {
            canvas.width = canvas.parentElement.clientWidth;
            canvas.height = canvas.parentElement.clientHeight;
        }
    };
    resizeCanvas();

    const getCoords = (e: MouseEvent | TouchEvent) => {
        const rect = canvas.getBoundingClientRect();
        if (e instanceof MouseEvent) {
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        } 
        if (e.touches[0]) {
            return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
        }
        return { x: 0, y: 0 };
    };
    
    const handleStart = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const pz = panzoomInstanceRef.current;
      if (!pz) return;

      if (e instanceof MouseEvent && e.button !== 0) return;
        
      if (e instanceof TouchEvent && e.touches.length === 2) {
          // Start of a 2-finger gesture (pan/pinch)
          touchStateRef.current.isDrawing = false;
          touchStateRef.current.isPanning = true;
          const t1 = e.touches[0];
          const t2 = e.touches[1];
          touchStateRef.current.lastPanPoint = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
          touchStateRef.current.initialPinchDistance = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
          return;
      }
        
      if ((e instanceof MouseEvent) || (e instanceof TouchEvent && e.touches.length === 1)) {
        // Start of a 1-finger gesture (drawing)
        touchStateRef.current.isDrawing = true;
        const { x, y } = getCoords(e);
        currentLine = {
            points: [{ x, y }],
            color: penConfig.color,
            size: penConfig.size,
            timestamp: Date.now()
        };
        linesRef.current.push(currentLine);
      }
    };

    const handleMove = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const pz = panzoomInstanceRef.current;
      if (!pz) return;

      if (e instanceof TouchEvent && e.touches.length === 2 && touchStateRef.current.isPanning) {
        // 2-finger pan/zoom
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const currentMidpoint = { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };

        // Handle Pan
        const dx = currentMidpoint.x - (touchStateRef.current.lastPanPoint?.x || 0);
        const dy = currentMidpoint.y - (touchStateRef.current.lastPanPoint?.y || 0);
        pz.moveBy(dx, dy, false);
        touchStateRef.current.lastPanPoint = currentMidpoint;

        // Handle Zoom
        const newPinchDistance = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        const scale = pz.getTransform().scale;
        const delta = newPinchDistance - touchStateRef.current.initialPinchDistance;
        const newScale = scale + delta * 0.005; // Adjust sensitivity
        pz.zoomTo(newScale, { clientX: currentMidpoint.x, clientY: currentMidpoint.y });
        touchStateRef.current.initialPinchDistance = newPinchDistance;

        return;
      }

      if (touchStateRef.current.isDrawing && ((e instanceof MouseEvent) || (e instanceof TouchEvent && e.touches.length === 1))) {
        // 1-finger drawing
        const { x, y } = getCoords(e);
        if(currentLine) {
           currentLine.points.push({ x, y });
        }
      }
    };
    
    const handleEnd = (e: TouchEvent | MouseEvent) => {
       e.preventDefault();
       touchStateRef.current.isDrawing = false;
       touchStateRef.current.isPanning = false;
       touchStateRef.current.lastPanPoint = null;
       currentLine = null;
    };

    window.addEventListener('resize', resizeCanvas);
    canvas.addEventListener('mousedown', handleStart);
    canvas.addEventListener('mousemove', handleMove);
    canvas.addEventListener('mouseup', handleEnd);
    canvas.addEventListener('mouseleave', handleEnd);
    canvas.addEventListener('touchstart', handleStart, { passive: false });
    canvas.addEventListener('touchmove', handleMove, { passive: false });
    canvas.addEventListener('touchend', handleEnd);
    canvas.addEventListener('touchcancel', handleEnd);


    // Cleanup
    return () => {
        window.removeEventListener('resize', resizeCanvas);
        canvas.removeEventListener('mousedown', handleStart);
        canvas.removeEventListener('mousemove', handleMove);
        canvas.removeEventListener('mouseup', handleEnd);
        canvas.removeEventListener('mouseleave', handleEnd);
        canvas.removeEventListener('touchstart', handleStart);
        canvas.removeEventListener('touchmove', handleMove);
        canvas.removeEventListener('touchend', handleEnd);
        canvas.removeEventListener('touchcancel', handleEnd);
    };

  }, [isPenModeActive, penConfig]);

  // Effect for animation loop (drawing and fading)
  useEffect(() => {
    if (!isPenModeActive) {
      if(animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      linesRef.current = []; // Clear lines when pen mode is disabled
      const canvas = canvasRef.current;
      if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const animate = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const now = Date.now();
        const fadeDuration = penConfig.fadeout * 1000;
        
        linesRef.current = linesRef.current.filter(line => {
            const age = now - line.timestamp;
            if (fadeDuration > 0 && age > fadeDuration) return false;

            ctx.globalAlpha = fadeDuration > 0 ? 1 - (age / fadeDuration) : 1;
            ctx.strokeStyle = line.color;
            ctx.lineWidth = line.size;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            // Glow effect
            ctx.shadowColor = line.color;
            ctx.shadowBlur = line.size * 1.5;

            ctx.beginPath();
            if (line.points.length > 0) {
                ctx.moveTo(line.points[0].x, line.points[0].y);
                for (let i = 1; i < line.points.length; i++) {
                    ctx.lineTo(line.points[i].x, line.points[i].y);
                }
            }
            ctx.stroke();
            return true;
        });
        
        // Reset glow and alpha for next frame
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    
    return () => {
        if(animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };

  }, [isPenModeActive, penConfig.fadeout]);


  return (
    <div className="min-h-screen bg-gray-100 text-gray-800 p-4 md:p-8 flex flex-col items-center">
      <header className="w-full max-w-5xl mb-8 text-center">
        <div className="flex items-center justify-center mb-4">
          <LightBulbIcon className="h-12 w-12 text-violet-500 mr-3" />
          <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-violet-600 to-blue-500">
            AI Infographic Notes Generator
          </h1>
        </div>
        <p className="text-gray-600 text-lg">
          Transform your study notes into engaging, exam-focused infographics with the power of AI.
        </p>
      </header>

      {!process.env.API_KEY && (
         <div className="w-full max-w-3xl p-4 mb-6 bg-red-100 border border-red-300 rounded-lg shadow-lg text-center">
            <div className="flex items-center justify-center">
              <ExclamationTriangleIcon className="h-6 w-6 mr-2 text-red-500" />
              <p className="text-lg font-semibold text-red-800">API Key Not Configured</p>
            </div>
            <p className="text-red-600 mt-1">
              The Gemini API key (API_KEY) is not available. Please ensure it is set in your environment variables.
            </p>
          </div>
      )}

      <main className="w-full max-w-5xl grid grid-cols-1 gap-8">
        <section className="bg-white p-6 rounded-2xl shadow-lg border border-gray-200">
          <h2 className="text-2xl font-semibold mb-4 text-violet-600 flex items-center">
            <DocumentTextIcon className="h-7 w-7 mr-2" />
            Input Your Text
          </h2>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Paste your study material or notes here. The AI will structure it into an infographic format..."
            className="w-full h-64 p-4 bg-gray-50 border border-gray-300 rounded-lg text-gray-800 focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all duration-300 placeholder-gray-500 resize-none"
            rows={15}
            disabled={isLoading || isGeneratingPdf || isDownloadingImage}
            aria-label="Input text for infographic"
          />

          <div className="mt-4">
            <label htmlFor="noteStyle" className="block text-sm font-medium text-violet-600 mb-1 ml-1 flex items-center">
              <AdjustmentsHorizontalIcon className="h-5 w-5 mr-1.5 text-violet-600"/>
              Note Style (Optional)
            </label>
            <input
              type="text"
              id="noteStyle"
              value={noteStyle}
              onChange={(e) => setNoteStyle(e.target.value)}
              placeholder="e.g., MCQ with explanation, story-based, case study..."
              className="w-full p-3 bg-white border border-gray-300 rounded-lg text-gray-800 focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all duration-300 placeholder-gray-500"
              disabled={isLoading || isGeneratingPdf || isDownloadingImage}
              aria-label="Optional note style for infographic"
            />
          </div>

          <div className="mt-6 p-4 bg-violet-50/50 border border-violet-200 rounded-lg">
             <h3 className="text-lg font-semibold text-violet-600 mb-3">Design & Layout</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div id="design-template-label" className="block text-sm font-medium text-violet-600 mb-2 ml-1 flex items-center">
                  <LayoutIcon className="h-5 w-5 mr-1.5"/>
                  Design Template
                </div>
                <div className="space-y-2" role="radiogroup" aria-labelledby="design-template-label">
                  {(['ai', 'professional', 'mindmap', 'flashcard', 'handwritten'] as DesignTemplate[]).map((template) => (
                    <button key={template} role="radio" aria-checked={designTemplate === template} tabIndex={designTemplate === template ? 0 : -1} onClick={() => setDesignTemplate(template)} onKeyDown={(e) => {
                      const templates = ['ai', 'professional', 'mindmap', 'flashcard', 'handwritten'];
                      const currentIndex = templates.indexOf(template);
                      let nextIndex = currentIndex;
                      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % templates.length;
                      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + templates.length) % templates.length;
                      if (nextIndex !== currentIndex) {
                        e.preventDefault();
                        setDesignTemplate(templates[nextIndex] as DesignTemplate);
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                           const nextButton = parent.children[nextIndex] as HTMLElement;
                           if (nextButton) nextButton.focus();
                        }
                      }
                    }} disabled={isLoading || isGeneratingPdf || isDownloadingImage} className={`w-full text-left p-2.5 rounded-md border-2 transition-all duration-200 font-medium text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 ${designTemplate === template ? 'bg-violet-600 border-violet-600 text-white shadow' : 'bg-white border-gray-300 hover:bg-gray-100 text-gray-700'}`}>
                      {template.charAt(0).toUpperCase() + template.slice(1).replace(/_/g, ' ')}{template === 'ai' ? "'s Choice" : ''}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div id="color-palette-label" className="block text-sm font-medium text-violet-600 mb-2 ml-1 flex items-center">
                  <PaletteIcon className="h-5 w-5 mr-1.5"/>
                  Color Palette
                </div>
                <div className="space-y-2" role="radiogroup" aria-labelledby="color-palette-label">
                   {(['ai', 'vibrant_purple', 'ocean_blues', 'forest_greens', 'sunset_oranges'] as ColorPalette[]).map((palette) => (
                    <button key={palette} role="radio" aria-checked={colorPalette === palette} tabIndex={colorPalette === palette ? 0 : -1} onClick={() => setColorPalette(palette)} onKeyDown={(e) => {
                      const palettes = ['ai', 'vibrant_purple', 'ocean_blues', 'forest_greens', 'sunset_oranges'];
                      const currentIndex = palettes.indexOf(palette);
                      let nextIndex = currentIndex;
                      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % palettes.length;
                      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + palettes.length) % palettes.length;
                      if (nextIndex !== currentIndex) {
                        e.preventDefault();
                        setColorPalette(palettes[nextIndex] as ColorPalette);
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                           const nextButton = parent.children[nextIndex] as HTMLElement;
                           if (nextButton) nextButton.focus();
                        }
                      }
                    }} disabled={isLoading || isGeneratingPdf || isDownloadingImage} className={`w-full text-left p-2.5 rounded-md border-2 transition-all duration-200 font-medium text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 ${colorPalette === palette ? 'bg-violet-600 border-violet-600 text-white shadow' : 'bg-white border-gray-300 hover:bg-gray-100 text-gray-700'}`}>
                       {palette.charAt(0).toUpperCase() + palette.slice(1).replace(/_/g, ' ')}{palette === 'ai' ? "'s Choice" : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>


          <div className="mt-6">
            <div id="branding-options-label" className="block text-sm font-medium text-violet-600 mb-2 ml-1 flex items-center">
              <TagIcon className="h-5 w-5 mr-1.5 text-violet-600"/>
              Branding Options
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-labelledby="branding-options-label">
              <button
                role="radio"
                aria-checked={brandingOption === 'default'}
                tabIndex={brandingOption === 'default' ? 0 : -1}
                onClick={() => setBrandingOption('default')}
                onKeyDown={(e) => {
                    const options = ['default', 'without', 'custom'];
                    let nextIndex = 0;
                    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIndex = 1;
                    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIndex = 2;
                    if (e.key.startsWith('Arrow')) {
                        e.preventDefault();
                        const nextVal = options[nextIndex];
                        setBrandingOption(nextVal as BrandingOption);
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                           const nextButton = parent.children[nextIndex] as HTMLElement;
                           if (nextButton) nextButton.focus();
                        }
                    }
                }}
                disabled={isLoading || isGeneratingPdf || isDownloadingImage}
                className={`p-3 w-full rounded-lg border-2 transition-all duration-200 text-center font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 ${
                  brandingOption === 'default'
                    ? 'bg-violet-600 border-violet-600 text-white shadow-md'
                    : 'bg-white border-gray-300 hover:bg-gray-100 text-gray-700'
                }`}
              >
                Default Branding
              </button>
              <button
                role="radio"
                aria-checked={brandingOption === 'without'}
                tabIndex={brandingOption === 'without' ? 0 : -1}
                onClick={() => setBrandingOption('without')}
                onKeyDown={(e) => {
                    const options = ['default', 'without', 'custom'];
                    let nextIndex = 1;
                    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIndex = 2;
                    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIndex = 0;
                    if (e.key.startsWith('Arrow')) {
                        e.preventDefault();
                        const nextVal = options[nextIndex];
                        setBrandingOption(nextVal as BrandingOption);
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                           const nextButton = parent.children[nextIndex] as HTMLElement;
                           if (nextButton) nextButton.focus();
                        }
                    }
                }}
                disabled={isLoading || isGeneratingPdf || isDownloadingImage}
                className={`p-3 w-full rounded-lg border-2 transition-all duration-200 text-center font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 ${
                  brandingOption === 'without'
                    ? 'bg-violet-600 border-violet-600 text-white shadow-md'
                    : 'bg-white border-gray-300 hover:bg-gray-100 text-gray-700'
                }`}
              >
                No Branding
              </button>
              <button
                role="radio"
                aria-checked={brandingOption === 'custom'}
                tabIndex={brandingOption === 'custom' ? 0 : -1}
                onClick={() => setBrandingOption('custom')}
                onKeyDown={(e) => {
                    const options = ['default', 'without', 'custom'];
                    let nextIndex = 2;
                    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') nextIndex = 0;
                    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') nextIndex = 1;
                    if (e.key.startsWith('Arrow')) {
                        e.preventDefault();
                        const nextVal = options[nextIndex];
                        setBrandingOption(nextVal as BrandingOption);
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                           const nextButton = parent.children[nextIndex] as HTMLElement;
                           if (nextButton) nextButton.focus();
                        }
                    }
                }}
                disabled={isLoading || isGeneratingPdf || isDownloadingImage}
                className={`p-3 w-full rounded-lg border-2 transition-all duration-200 text-center font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 ${
                  brandingOption === 'custom'
                    ? 'bg-violet-600 border-violet-600 text-white shadow-md'
                    : 'bg-white border-gray-300 hover:bg-gray-100 text-gray-700'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {brandingOption === 'custom' && (
            <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-4">
              <h3 className="text-lg font-semibold text-violet-600">Customize Your Branding</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="creatorName" className="block text-sm font-medium text-gray-700 mb-1">Creator Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <UserCircleIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input type="text" name="creatorName" id="creatorName" value={customBranding.creatorName} onChange={handleCustomBrandingChange} placeholder="e.g., @yourname" className="w-full pl-10 p-2 bg-white border-gray-300 rounded-md focus:ring-violet-500 focus:border-violet-500"/>
                  </div>
                </div>
                <div>
                  <label htmlFor="channelName" className="block text-sm font-medium text-gray-700 mb-1">Channel Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <TagIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input type="text" name="channelName" id="channelName" value={customBranding.channelName} onChange={handleCustomBrandingChange} placeholder="e.g., My Channel" className="w-full pl-10 p-2 bg-white border-gray-300 rounded-md focus:ring-violet-500 focus:border-violet-500"/>
                  </div>
                </div>
                 <div>
                  <label htmlFor="telegramUrl" className="block text-sm font-medium text-gray-700 mb-1">Telegram URL</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <LinkIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input type="text" name="telegramUrl" id="telegramUrl" value={customBranding.telegramUrl} onChange={handleCustomBrandingChange} placeholder="https://t.me/yourchannel" className="w-full pl-10 p-2 bg-white border-gray-300 rounded-md focus:ring-violet-500 focus:border-violet-500"/>
                  </div>
                </div>
                 <div>
                  <label htmlFor="youtubeUrl" className="block text-sm font-medium text-gray-700 mb-1">YouTube URL</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <LinkIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input type="text" name="youtubeUrl" id="youtubeUrl" value={customBranding.youtubeUrl} onChange={handleCustomBrandingChange} placeholder="https://youtube.com/@yourchannel" className="w-full pl-10 p-2 bg-white border-gray-300 rounded-md focus:ring-violet-500 focus:border-violet-500"/>
                  </div>
                </div>
                <div className="md:col-span-2">
                   <label htmlFor="copyrightText" className="block text-sm font-medium text-gray-700 mb-1">Copyright Text</label>
                   <div className="relative">
                     <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <DocumentTextIcon className="h-5 w-5 text-gray-400" />
                    </div>
                    <input name="copyrightText" id="copyrightText" value={customBranding.copyrightText} onChange={handleCustomBrandingChange} className="w-full pl-10 p-2 bg-white border-gray-300 rounded-md focus:ring-violet-500 focus:border-violet-500" />
                  </div>
                </div>
              </div>
            </div>
          )}


          <button
            onClick={handleGenerate}
            disabled={isLoading || isGeneratingPdf || isDownloadingImage || !inputText.trim() || !process.env.API_KEY}
            className="mt-8 w-full flex items-center justify-center px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-violet-500 transition-all duration-300 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed group"
          >
            {isLoading ? (
              <>
                <LoadingSpinner className="h-5 w-5 mr-2" />
                Generating Infographic...
              </>
            ) : (
              <>
                <SparklesIcon className="h-5 w-5 mr-2 group-hover:animate-pulse" />
                Generate Infographic
              </>
            )}
          </button>
          {error && (
            <div className="mt-4 p-3 bg-red-100 border border-red-300 rounded-md text-red-800" role="alert">
              <p className="font-semibold">Error:</p>
              <p>{error}</p>
            </div>
          )}
        </section>

        <section 
          ref={fullscreenSectionRef}
          className="bg-white rounded-2xl shadow-lg border border-gray-200 flex flex-col min-h-[500px] overflow-hidden"
          aria-labelledby="infographic-heading"
        >
          <div className="flex justify-between items-center p-3 md:p-4 border-b border-gray-200 sticky top-0 bg-white/80 backdrop-blur-sm z-20">
            <h2 id="infographic-heading" className="text-lg md:text-2xl font-semibold text-violet-600 flex items-center">
              <LightBulbIcon className="h-5 w-5 md:h-7 md:w-7 mr-1.5 md:mr-2 text-violet-600" />
              Generated Infographic
            </h2>
            {generatedHtml && !isLoading && (
              <div className="flex items-center space-x-1 sm:space-x-2 flex-wrap gap-y-1">
                <button
                  onClick={handleExportToGoogleDocs}
                  className="bg-blue-500 hover:bg-blue-600 text-white font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-blue-500 transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm"
                  title="Open in Google Docs"
                  disabled={isGeneratingPdf || isDownloadingImage}
                  aria-label="Open infographic in Google Docs"
                >
                  <GoogleDocsIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                  <span className="hidden sm:inline">Google Docs</span>
                </button>
                 <button
                  onClick={handleCopyCode}
                  className="bg-gray-500 hover:bg-gray-600 text-white font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-gray-500 transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  title={copyStatus === 'idle' ? "Copy HTML Code" : "Copied!"}
                  disabled={isGeneratingPdf || isDownloadingImage || !generatedHtml}
                  aria-label="Copy infographic HTML code"
                >
                  {copyStatus === 'copied' ? (
                    <ClipboardCheckIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                  ) : (
                    <ClipboardIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                  )}
                  <span className="hidden sm:inline">{copyStatus === 'idle' ? 'Copy' : 'Copied!'}</span>
                </button>
                <button
                  onClick={handleDownloadHtml}
                  className="bg-green-600 hover:bg-green-700 text-white font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-green-500 transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm"
                  title="Download HTML"
                  disabled={isGeneratingPdf || isDownloadingImage}
                  aria-label="Download infographic as HTML"
                >
                  <DownloadIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                  <span className="hidden sm:inline">HTML</span>
                </button>
                 <button
                  onClick={handleDownloadImage}
                  disabled={isGeneratingPdf || isDownloadingImage || !generatedHtml}
                  className="bg-yellow-500 hover:bg-yellow-600 text-white font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-yellow-500 transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm disabled:opacity-60 disabled:cursor-not-allowed group"
                  title="Download as Image (PNG)"
                  aria-label="Download infographic as PNG Image"
                >
                  {isDownloadingImage ? (
                    <>
                      <LoadingSpinner className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5 animate-spin" />
                      <span className="hidden sm:inline">PNG...</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                      <span className="hidden sm:inline">PNG</span>
                    </>
                  )}
                </button>
                 <button
                  onClick={handleDownloadPdf}
                  disabled={isGeneratingPdf || isDownloadingImage || !generatedHtml}
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-red-500 transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm disabled:opacity-60 disabled:cursor-not-allowed group"
                  title="Download PDF"
                  aria-label="Download infographic as PDF"
                >
                  {isGeneratingPdf ? (
                    <>
                      <LoadingSpinner className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5 animate-spin" />
                      <span className="hidden sm:inline">PDF...</span>
                    </>
                  ) : (
                    <>
                      <PdfIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                      <span className="hidden sm:inline">PDF</span>
                    </>
                  )}
                </button>
                <button
                  onClick={handleTogglePenMode}
                  className={`font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm ${isPenModeActive ? 'bg-rose-600 hover:bg-rose-700 text-white focus:ring-rose-500' : 'bg-gray-700 hover:bg-gray-800 text-white focus:ring-gray-600'}`}
                  title={isPenModeActive ? "Disable Pen" : "Enable Pen"}
                  disabled={isGeneratingPdf || isDownloadingImage || isEditing}
                  aria-label={isPenModeActive ? "Disable Pen" : "Enable Pen"}
                >
                   <PencilIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                   <span className="hidden sm:inline">{isPenModeActive ? "Pen On" : "Pen"}</span>
                </button>
                <button
                  onClick={handleToggleEditing}
                  className={`font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm ${isEditing ? 'bg-blue-600 hover:bg-blue-700 text-white focus:ring-blue-500' : 'bg-gray-700 hover:bg-gray-800 text-white focus:ring-gray-600'}`}
                  title={isEditing ? "Disable Editing (View Mode)" : "Enable Live Editing"}
                  disabled={isGeneratingPdf || isDownloadingImage || isPenModeActive}
                  aria-label={isEditing ? "Disable Live Editing" : "Enable Live Editing"}
                >
                  <PencilSquareIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />
                  <span className="hidden sm:inline">{isEditing ? "Editing" : "Edit"}</span>
                </button>
                 <button
                  onClick={handleToggleFullscreen}
                  className="bg-gray-700 hover:bg-gray-800 text-white font-semibold px-2 py-1 md:px-3 md:py-1.5 rounded-md shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-gray-600 transition-all duration-150 ease-in-out flex items-center text-xs sm:text-sm"
                  title={isFullscreenActive ? "Exit Fullscreen" : "View Fullscreen"}
                  disabled={isGeneratingPdf || isDownloadingImage}
                  aria-label={isFullscreenActive ? "Exit Fullscreen View" : "Enter Fullscreen View"}
                >
                  {isFullscreenActive ? <ExitFullscreenIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" /> : <FullscreenIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-1.5" />}
                  <span className="hidden sm:inline">{isFullscreenActive ? "Exit" : "Fullscreen"}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex-grow relative bg-gray-50 overflow-hidden">
            {generatedHtml ? (
              <>
                <iframe
                  ref={iframeRef}
                  srcDoc={generatedHtml}
                  title="Generated Infographic Content"
                  className={`w-full h-full border-0 transition-opacity duration-300 ${isPenModeActive ? 'cursor-crosshair' : ''}`}
                  style={{ opacity: isLoading ? 0.5 : 1 }}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads" 
                  allowFullScreen 
                />
                <canvas
                    ref={canvasRef}
                    className="absolute top-0 left-0 w-full h-full"
                    style={{ pointerEvents: isPenModeActive ? 'auto' : 'none', zIndex: 10, touchAction: 'none' }}
                />
                 {isPenModeActive && isPenConfigVisible && (
                    <div className="absolute bottom-4 right-4 z-20 bg-white/80 backdrop-blur-sm p-3 rounded-lg shadow-xl border border-gray-200 space-y-3">
                        <button onClick={() => setIsPenConfigVisible(false)} className="absolute -top-2 -right-2 bg-gray-600 hover:bg-gray-700 text-white rounded-full p-0.5 focus:outline-none focus:ring-2 focus:ring-gray-500">
                            <XMarkIcon className="w-4 h-4" />
                        </button>
                        <div className="flex items-center space-x-2">
                             <label htmlFor="penColor" className="text-sm font-medium text-gray-700">Color:</label>
                             <input type="color" id="penColor" value={penConfig.color} onChange={(e) => setPenConfig(p => ({...p, color: e.target.value}))} className="w-8 h-8 rounded border border-gray-300 cursor-pointer" />
                        </div>
                         <div className="flex items-center space-x-2">
                             <label htmlFor="penSize" className="text-sm font-medium text-gray-700 w-12">Size:</label>
                             <input type="range" id="penSize" min="1" max="30" value={penConfig.size} onChange={(e) => setPenConfig(p => ({...p, size: Number(e.target.value)}))} className="w-24" />
                             <span className="text-xs w-6 text-right">{penConfig.size}px</span>
                        </div>
                        <div className="flex items-center space-x-2">
                             <label htmlFor="penFadeout" className="text-sm font-medium text-gray-700 w-12">Fade:</label>
                             <input type="range" id="penFadeout" min="0" max="10" step="0.5" value={penConfig.fadeout} onChange={(e) => setPenConfig(p => ({...p, fadeout: Number(e.target.value)}))} className="w-24" />
                             <span className="text-xs w-6 text-right">{penConfig.fadeout === 0 ? 'Off' : `${penConfig.fadeout}s`}</span>
                        </div>
                    </div>
                 )}
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-500 p-6 text-center">
                {isLoading || isGeneratingPdf || isDownloadingImage ? ( 
                  <div className="w-full flex flex-col items-center justify-center">
                    <LoadingSpinner className="h-12 w-12 mx-auto mb-4 text-violet-500" />
                    <p className="text-lg font-medium text-gray-700">{isLoading ? "Generating your infographic..." : (isGeneratingPdf ? "Preparing PDF..." : "Creating Image...")}</p>
                    <p className="text-sm text-gray-500 mb-3">This might take a moment. Please wait.</p>
                    <div className="progress-bar-container">
                      <div className="progress-bar-indeterminate"></div>
                    </div>
                  </div>
                ) : (
                  <>
                    <DocumentTextIcon className="h-20 w-20 mb-4 text-gray-300" />
                    <p className="text-xl font-medium">Your AI-generated infographic will appear here.</p>
                    <p className="text-gray-500">Enter text and click "Generate Infographic" to begin.</p>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      <footer className="w-full max-w-5xl mt-12 text-center text-gray-500 text-sm">
        <p>&copy; {new Date().getFullYear()} AI Infographic Notes Generator. Powered by Gemini.</p>
      </footer>
    </div>
  );
};

export default App;
