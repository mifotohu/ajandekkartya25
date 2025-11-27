import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Wand2, RefreshCw, Download, FileImage, FileText } from 'lucide-react';
import { Button } from './components/ui/Button';
import { Input } from './components/ui/Input';
import { Textarea } from './components/ui/Textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './components/ui/Card';
import { generateWish } from './services/geminiService';

const A5_ASPECT_RATIO = 210 / 148;
const A5_300DPI_WIDTH = 2500;
const A5_300DPI_HEIGHT = 1762; // 2500 / (210/148) to maintain aspect ratio

// FONTOS: A vászonra (canvas) való rajzoláshoz a képeknek engedélyezniük kell
// a cross-origin (CORS) hozzáférést. Nem minden kép URL fog működni.
// A picsum.photos és az Imgur direkt linkjei általában jók.
const BACKGROUNDS = [
    'https://i.postimg.cc/L69Db2Tf/kariaji03.png', // Hegyvidéki táj
    'https://i.postimg.cc/T2VGcq7r/leonardo-kino-xl-a-high-quality-professional-photo-of-a-christ-2-40be5baf-197b-4823-b17a-fee78f36fd3.jpg',  // Erdei út
    'https://i.postimg.cc/dts6xwBk/kariaji07.png'   // Személy a sziklán
];

interface CanvasState {
    recipientName: string;
    message: string;
    backgroundUrl: string;
}

const App: React.FC = () => {
    const [recipientName, setRecipientName] = useState<string>('');
    const [message, setMessage] = useState<string>('');
    const [selectedBg, setSelectedBg] = useState<string>(BACKGROUNDS[0]);
    const [isGenerating, setIsGenerating] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    const [canvasState, setCanvasState] = useState<CanvasState>({
        recipientName: '',
        message: '',
        backgroundUrl: BACKGROUNDS[0],
    });

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const drawCanvas = useCallback((
        canvas: HTMLCanvasElement,
        state: CanvasState,
        width: number,
        height: number
    ) => {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = width;
        canvas.height = height;

        const bgImage = new Image();
        bgImage.crossOrigin = "Anonymous"; // Ez szükséges a cross-origin képekhez
        bgImage.src = state.backgroundUrl;
        bgImage.onload = () => {
            ctx.drawImage(bgImage, 0, 0, width, height);

            // Semi-transparent overlay with 5:4 aspect ratio (wider)
            const boxWidth = width * 0.5; // Make it wider overall
            const boxHeight = boxWidth / (5 / 4); // Calculate height for 5:4 ratio (wider than tall)
            const boxX = (width - boxWidth) / 2;
            const boxY = (height - boxHeight) / 2;

            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = 2;
            ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);
            
            // Text styling
            ctx.fillStyle = '#333';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            
            const padding = width * 0.03;
            const textMaxWidth = boxWidth - (padding * 2);
            const textMaxHeight = boxHeight - (padding * 2);

            // Draw Recipient Name
            const recipientText = `Kedves ${state.recipientName || '...'}!`;
            ctx.font = `bold ${height * 0.05}px 'Inter', sans-serif`;
            const recipientY = boxY + padding + (height * 0.05 / 2);
            ctx.fillText(recipientText, boxX + boxWidth / 2, recipientY);

            // Auto-scaling message text
            let fontSize = height * 0.06;
            let lines: string[] = [];

            const calculateLines = (currentFontSize: number): string[] => {
                ctx.font = `${currentFontSize}px 'Great Vibes', cursive`;
                const words = state.message.split(' ');
                const tempLines: string[] = [];
                let currentLine = words[0] || '';

                for (let i = 1; i < words.length; i++) {
                    const word = words[i];
                    const width = ctx.measureText(currentLine + " " + word).width;
                    if (width < textMaxWidth) {
                        currentLine += " " + word;
                    } else {
                        tempLines.push(currentLine);
                        currentLine = word;
                    }
                }
                tempLines.push(currentLine);
                return tempLines;
            };
            
            if(state.message){
                while (fontSize > 10) {
                    lines = calculateLines(fontSize);
                    const lineHeight = fontSize * 1.2;
                    const totalHeight = lines.length * lineHeight;
                    if (totalHeight < textMaxHeight - (height * 0.08)) { // Reserve space for name
                        break;
                    }
                    fontSize -= 2;
                }
            }

            const lineHeight = fontSize * 1.2;
            const startY = boxY + boxHeight / 2 - (lines.length - 1) * lineHeight / 2 + (height * 0.04);
            lines.forEach((line, index) => {
                ctx.fillText(line, boxX + boxWidth / 2, startY + index * lineHeight);
            });
        };
        bgImage.onerror = () => {
            ctx.fillStyle = '#f0f0f0';
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = '#d9534f';
            ctx.textAlign = 'center';
            ctx.font = `bold ${height * 0.04}px 'Inter', sans-serif`;
            ctx.fillText("Hiba a kép betöltésekor.", width / 2, height / 2 - (height * 0.03));
            ctx.font = `${height * 0.03}px 'Inter', sans-serif`;
            ctx.fillStyle = '#555';
            ctx.fillText("A szerver (CORS) policy miatt nem rajzolható.", width / 2, height / 2 + (height * 0.03));
        }

    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (canvas && container) {
            const { width } = container.getBoundingClientRect();
            const height = width / A5_ASPECT_RATIO;
            drawCanvas(canvas, canvasState, width, height);
        }
    }, [canvasState, drawCanvas]);
    
    const handleResize = useCallback(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (canvas && container) {
            const { width } = container.getBoundingClientRect();
            const height = width / A5_ASPECT_RATIO;
            drawCanvas(canvas, canvasState, width, height);
        }
    }, [canvasState, drawCanvas]);

    useEffect(() => {
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [handleResize]);

    const handleGenerateClick = () => {
        setError('');
        setCanvasState({
            recipientName,
            message,
            backgroundUrl: selectedBg,
        });
    };

    const handleClearClick = () => {
        setRecipientName('');
        setMessage('');
        setError('');
        setCanvasState({
            recipientName: '',
            message: '',
            backgroundUrl: selectedBg,
        });
    };
    
    const handleGenerateWish = async () => {
        setError('');
        setIsGenerating(true);
        try {
            const wish = await generateWish(recipientName);
            setMessage(wish);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Ismeretlen hiba történt.');
        } finally {
            setIsGenerating(false);
        }
    };
    
    const handleExport = (format: 'jpeg' | 'png') => {
        const offscreenCanvas = document.createElement('canvas');
        drawCanvas(offscreenCanvas, canvasState, A5_300DPI_WIDTH, A5_300DPI_HEIGHT);
        
        // Need to wait for image to draw on offscreen canvas
        setTimeout(() => {
            const dataUrl = offscreenCanvas.toDataURL(`image/${format}`, format === 'jpeg' ? 0.95 : undefined);
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = `ajandekkartya.${format}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }, 500); // A small delay to ensure the image is loaded and drawn
    };
    
    const handleBackgroundSelect = (bg: string) => {
        setSelectedBg(bg);
        setCanvasState(prevState => ({ ...prevState, backgroundUrl: bg }));
    };

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 p-4 sm:p-6 lg:p-8">
            <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Column: Controls */}
                <div className="flex flex-col gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-2xl font-bold">Ajándékkártya Generátor</CardTitle>
                            <CardDescription>Töltsd ki az adatokat és hozd létre egyedi kártyádat.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <label htmlFor="recipient" className="font-medium mb-1 block">Megajándékozott neve</label>
                                <Input id="recipient" value={recipientName} onChange={e => setRecipientName(e.target.value)} placeholder="Pl. Nagymama" />
                            </div>
                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label htmlFor="message" className="font-medium">Üzenet</label>
                                    <span className="text-sm text-slate-500">{message.length} / 160</span>
                                </div>
                                <Textarea id="message" value={message} onChange={e => setMessage(e.target.value)} placeholder="Írj egy kedves üzenetet..." maxLength={160} rows={4} />
                            </div>
                            <div>
                                <label className="font-medium mb-2 block">Háttérkép választás</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {BACKGROUNDS.map((bg, index) => (
                                        <button key={index} onClick={() => handleBackgroundSelect(bg)} className={`rounded-md overflow-hidden border-2 transition-all ${selectedBg === bg ? 'border-sky-500 ring-2 ring-sky-500' : 'border-transparent hover:border-sky-400'}`}>
                                            <img src={bg} alt={`Háttér ${index + 1}`} className="aspect-[210/148] object-cover w-full h-full" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="pt-2">
                                <Button onClick={handleGenerateWish} disabled={isGenerating} className="w-full">
                                    {isGenerating ? <><RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Generálás...</> : <><Wand2 className="w-4 h-4 mr-2" /> AI Jókívánság Generálása</>}
                                </Button>
                                {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-col sm:flex-row gap-2">
                            <Button onClick={handleGenerateClick} className="w-full">Generálás</Button>
                            <Button onClick={handleClearClick} variant="outline" className="w-full"><RefreshCw className="w-4 h-4 mr-2" /> Törlés</Button>
                        </CardFooter>
                    </Card>
                </div>

                {/* Right Column: Preview and Export */}
                <div className="flex flex-col gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Élő Előnézet</CardTitle>
                            <CardDescription>Itt láthatod a kártya valós idejű képét.</CardDescription>
                        </CardHeader>
                        <CardContent>
                             <div ref={containerRef} className="w-full bg-slate-200 dark:bg-slate-700 rounded-lg overflow-hidden shadow-inner" style={{ aspectRatio: `${A5_ASPECT_RATIO}` }}>
                                <canvas ref={canvasRef} className="w-full h-full"></canvas>
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-col sm:flex-row gap-2">
                             <Button onClick={() => handleExport('jpeg')} variant="secondary" className="w-full"><FileImage className="w-4 h-4 mr-2" /> Letöltés JPG-ben</Button>
                             <Button onClick={() => handleExport('png')} variant="secondary" className="w-full"><FileText className="w-4 h-4 mr-2" /> Letöltés PNG-ben</Button>
                        </CardFooter>
                    </Card>
                </div>
            </main>
        </div>
    );
};

export default App;