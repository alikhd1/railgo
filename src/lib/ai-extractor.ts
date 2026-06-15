import OpenAI from 'openai';

export interface ExtractedData {
  cargoName: string;
  hsCode: string | null;
  quantity: number;
  netWeight: number;
  grossWeight: number;
  dimensions: { length: number; width: number; height: number } | null;
  unitValue: number;
  totalValue: number;
  isDangerous: boolean;
  riskLevel: 'none' | 'low' | 'medium' | 'high';
  suggestedHsCode: string | null;
}

const DANGEROUS_KEYWORDS = [
  'battery',
  'chemical',
  'liquid',
  'flammable',
  'explosive',
  'gas',
  'oxidizer',
  'corrosive',
  'radioactive',
  'peroxide',
];

const EXTRACTION_PROMPT = `You are a logistics document parser for a rail-freight platform (China → Iran).
You will be given an image or PDF of a Proforma Invoice (PI) or Packing List.
Extract the cargo details and return ONLY valid JSON matching exactly this TypeScript type:

{
  "cargoName": string,
  "hsCode": string | null,
  "quantity": number,
  "netWeight": number,        // kg
  "grossWeight": number,      // kg
  "dimensions": { "length": number, "width": number, "height": number } | null, // cm
  "unitValue": number,        // USD
  "totalValue": number,       // USD
  "isDangerous": boolean,
  "riskLevel": "none" | "low" | "medium" | "high",
  "suggestedHsCode": string | null  // suggest an HS code only when hsCode is null
}

Rules:
- Use 0 for numeric fields you cannot find. Use null where the type allows it.
- Flag isDangerous=true and set an appropriate riskLevel if the cargo relates to: battery, chemical, liquid, flammable, explosive, gas, oxidizer, corrosive, radioactive, or peroxide.
- Do not include any prose, markdown, or code fences. Return raw JSON only.`;

/**
 * Detect dangerous goods from a cargo name/description using keyword matching.
 * Used as a guaranteed fallback / reinforcement of the model output.
 */
export function detectDangerous(text: string): { isDangerous: boolean; riskLevel: ExtractedData['riskLevel'] } {
  const lower = (text || '').toLowerCase();
  const matches = DANGEROUS_KEYWORDS.filter((kw) => lower.includes(kw));
  if (matches.length === 0) return { isDangerous: false, riskLevel: 'none' };

  const high = ['explosive', 'radioactive', 'oxidizer', 'peroxide'];
  const medium = ['flammable', 'corrosive', 'gas', 'chemical'];

  if (matches.some((m) => high.includes(m))) return { isDangerous: true, riskLevel: 'high' };
  if (matches.some((m) => medium.includes(m))) return { isDangerous: true, riskLevel: 'medium' };
  return { isDangerous: true, riskLevel: 'low' };
}

function emptyExtraction(): ExtractedData {
  return {
    cargoName: '',
    hsCode: null,
    quantity: 1,
    netWeight: 0,
    grossWeight: 0,
    dimensions: null,
    unitValue: 0,
    totalValue: 0,
    isDangerous: false,
    riskLevel: 'none',
    suggestedHsCode: null,
  };
}

function coerce(raw: any): ExtractedData {
  const base = emptyExtraction();
  if (!raw || typeof raw !== 'object') return base;

  const dims =
    raw.dimensions && typeof raw.dimensions === 'object'
      ? {
          length: Number(raw.dimensions.length) || 0,
          width: Number(raw.dimensions.width) || 0,
          height: Number(raw.dimensions.height) || 0,
        }
      : null;

  const merged: ExtractedData = {
    cargoName: String(raw.cargoName ?? '').trim(),
    hsCode: raw.hsCode ? String(raw.hsCode) : null,
    quantity: Number(raw.quantity) || 1,
    netWeight: Number(raw.netWeight) || 0,
    grossWeight: Number(raw.grossWeight) || 0,
    dimensions: dims,
    unitValue: Number(raw.unitValue) || 0,
    totalValue: Number(raw.totalValue) || 0,
    isDangerous: Boolean(raw.isDangerous),
    riskLevel: ['none', 'low', 'medium', 'high'].includes(raw.riskLevel) ? raw.riskLevel : 'none',
    suggestedHsCode: raw.suggestedHsCode ? String(raw.suggestedHsCode) : null,
  };

  // Reinforce dangerous-goods detection with keyword scan.
  const keyword = detectDangerous(merged.cargoName);
  if (keyword.isDangerous && !merged.isDangerous) {
    merged.isDangerous = true;
    merged.riskLevel = keyword.riskLevel;
  }

  return merged;
}

/**
 * Extract structured cargo data from an uploaded document buffer using GPT-4o vision.
 * Falls back to an empty (keyword-checked) structure if the API key is missing or the call fails.
 */
export async function extractFromDocument(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<ExtractedData> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.startsWith('sk-...')) {
    // No usable key — return a safe empty structure so the upload flow still works.
    const fallback = emptyExtraction();
    fallback.cargoName = '';
    return fallback;
  }

  const client = new OpenAI({ apiKey });
  const base64 = buffer.toString('base64');
  const dataUrl = `data:${mimeType};base64,${base64}`;

  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: EXTRACTION_PROMPT },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Extract cargo data from this document (filename: ${fileName}).`,
            },
            {
              type: 'image_url',
              image_url: { url: dataUrl },
            },
          ],
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(content);
    return coerce(parsed);
  } catch (err) {
    console.error('[ai-extractor] extraction failed:', err);
    return emptyExtraction();
  }
}
