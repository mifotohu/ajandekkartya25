
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

export const generateWish = async (recipientName: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `Írj egy rövid, szívmelengető, maximum 25 szóból álló jókívánságot ajándékkártyára ${recipientName ? `"${recipientName}"` : 'a megajándékozott'} részére magyarul. A válasz csak és kizárólag a jókívánság szövegét tartalmazza, semmi mást, se formázást, se idézőjeleket. Legyen kedves és személyes hangvételű.`;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
        model: 'gemini-flash-latest',
        contents: prompt,
    });
    
    const text = response.text;

    if (!text) {
        throw new Error("Az AI nem adott vissza érvényes választ. Próbáld újra.");
    }
    
    return text.trim();

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Hiba történt az AI szolgáltatással való kommunikáció során. Kérjük, próbáld újra később.");
  }
};
