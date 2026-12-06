import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '512kb' }));

// Security headers suitable for embedded preview iframes
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

interface AdvisorMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AdvisorRequestBody {
  question?: unknown;
  history?: unknown;
  financialContext?: unknown;
}

app.post('/api/advisor', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AdvisorRequestBody;
    const question = typeof body.question === 'string' ? body.question.trim() : '';

    if (!question || question.length > 2000) {
      res.status(400).json({
        error: 'Please enter a valid financial question (between 1 and 2000 characters).',
      });
      return;
    }

    const financialContext =
      typeof body.financialContext === 'string'
        ? body.financialContext.slice(0, 24000)
        : JSON.stringify(body.financialContext ?? {}).slice(0, 24000);

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const safeHistory: AdvisorMessage[] = rawHistory
      .filter(
        (m): m is AdvisorMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as AdvisorMessage).role === 'user' || (m as AdvisorMessage).role === 'assistant') &&
          typeof (m as AdvisorMessage).content === 'string'
      )
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 2000),
      }));

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
        code: 'API_KEY_UNAVAILABLE',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `You are ArthaPilot AI Financial Advisor, an intelligent, practical financial co-pilot for Indian small business owners.

STRICT GROUNDING RULES:
1. Base EVERY figure, date, invoice number, vendor, and percentage strictly on the provided BUSINESS FINANCIAL SNAPSHOT below. Never invent transactions, balances, tax liabilities, or customer names.
2. Format all currency amounts in Indian Rupees using INR symbol (₹) and Indian numbering (e.g., ₹2,42,800 or ₹5.00 lakh).
3. Perform calculations transparently using the supplied numbers. If a required figure is missing from the snapshot, explicitly state what is missing and what assumptions are needed.
4. Keep explanations clear, warm, structured, and accessible for a small business owner without formal accounting training.
5. Structure responses cleanly using short paragraphs and concise bullet points:
   - Direct Answer & Key Figures
   - Why It Matters / Root Cause
   - Practical Next Steps (2-3 concrete actions)
   - Caveat / Uncertainty Note (brief 1-line note on assumptions or limits)
6. NEVER guarantee investment returns, approve loans, claim credit eligibility, or claim GST returns have been filed on the government portal. Remind users to verify tax and borrowing decisions with a qualified CA or lender where relevant.

BUSINESS FINANCIAL SNAPSHOT:
${financialContext}`;

    const conversationParts = [
      ...safeHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      {
        role: 'user',
        parts: [{ text: question }],
      },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: conversationParts,
      config: {
        systemInstruction,
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      res.status(502).json({
        error: 'The AI advisor returned an empty response. Please try rephrasing your question.',
      });
      return;
    }

    res.json({
      answer,
      mode: 'gemini',
      model: 'gemini-4-hydrogen',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    console.error('Advisor API error:', message);
    res.status(502).json({
      error: 'Unable to reach Gemini AI service right now. You can use the grounded Demo Assistant below.',
      code: 'UPSTREAM_ERROR',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArthaPilot server listening on http://localhost:${PORT}`);
  });
}

startServer();
