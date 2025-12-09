import { GoogleGenAI } from "@google/genai";
import { Subject } from "../types";

// Função auxiliar para inicializar a IA de forma segura
const getAiClient = () => {
  let apiKey = "";

  try {
    // Tenta pegar do ambiente de forma segura (process.env padrão do Node/Vercel/AI Studio)
    if (typeof process !== 'undefined' && process.env && process.env.API_KEY) {
      apiKey = process.env.API_KEY;
    }
    // Suporte para VITE (caso configurem .env no futuro)
    else if ((import.meta as any).env && (import.meta as any).env.VITE_GEMINI_API_KEY) {
      apiKey = (import.meta as any).env.VITE_GEMINI_API_KEY;
    }
  } catch (e) {
    // Ignora erros de acesso a ambiente
  }

  // Se não tiver chave, avisa no console (em produção, o admin deve configurar na Vercel)
  if (!apiKey) {
    console.warn("⚠️ API Key do Gemini não encontrada. Configure a variável de ambiente API_KEY na Vercel.");
  }

  return new GoogleGenAI({ apiKey });
};

export const getStudyTips = async (subject: Subject, difficultyTopic: string, gradeLevel: string): Promise<string> => {
  try {
    const ai = getAiClient();

    const prompt = `
      Atue como um tutor escolar especializado e motivador.
      O aluno está no ${gradeLevel}.
      Matéria: ${subject}.
      O professor identificou uma dificuldade específica em: "${difficultyTopic}".

      Por favor, forneça:
      1. Uma explicação simples e didática sobre o conceito de "${difficultyTopic}".
      2. 3 dicas práticas de estudo para melhorar nessa área específica.
      3. Uma mensagem de incentivo curta no final.

      Use formatação Markdown simples (negrito, listas). Seja direto e encorajador.
    `;

    // @ts-ignore
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    // @ts-ignore
    return response.text || "Não foi possível gerar dicas no momento. Tente novamente mais tarde.";
  } catch (error) {
    console.error("Erro ao consultar o Gemini:", error);
    return "Ocorreu um erro ao tentar obter as dicas de estudo. Verifique se a chave da API está configurada no servidor.";
  }
};