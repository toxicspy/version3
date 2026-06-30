import { createServerFn } from "@tanstack/react-start";
import type { Question } from "./papers-data";

type ExtractInput = { pdfBase64: string; mimeType?: string };

export const extractQuestionsFromPdf = createServerFn({ method: "POST" })
  .inputValidator((data: ExtractInput) => {
    if (!data || typeof data.pdfBase64 !== "string" || !data.pdfBase64)
      throw new Error("pdfBase64 is required");
    return { pdfBase64: data.pdfBase64, mimeType: data.mimeType || "application/pdf" };
  })
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

    // strip data URL prefix if present
    const base64 = data.pdfBase64.includes(",")
      ? data.pdfBase64.split(",")[1]
      : data.pdfBase64;

    const systemPrompt =
      "You extract multiple-choice questions from exam PDFs. Return ONLY valid JSON matching the provided schema. Never include markdown fences or commentary. If the PDF contains an answer key, use it to set the correct option; otherwise infer the most likely correct answer.";

    const userPrompt =
      "Extract EVERY single multiple-choice question from this exam paper — do not skip, summarize, or stop early. If the paper has 100 questions, return all 100. For each question return: number (1-based), text, option_a, option_b, option_c, option_d, correct (one of 'a','b','c','d'), and optional explanation. Preserve the original order. Keep explanations short (one sentence) or omit them to save space.";

    const body = {
      model: "google/gemini-2.5-pro",
      max_tokens: 32000,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: userPrompt },
            {
              type: "file",
              file: {
                filename: "paper.pdf",
                file_data: `data:${data.mimeType};base64,${base64}`,
              },
            },
          ],
        },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "return_questions",
            description: "Return the extracted MCQ questions",
            parameters: {
              type: "object",
              properties: {
                questions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      number: { type: "number" },
                      text: { type: "string" },
                      option_a: { type: "string" },
                      option_b: { type: "string" },
                      option_c: { type: "string" },
                      option_d: { type: "string" },
                      correct: { type: "string", enum: ["a", "b", "c", "d"] },
                      explanation: { type: "string" },
                    },
                    required: [
                      "number",
                      "text",
                      "option_a",
                      "option_b",
                      "option_c",
                      "option_d",
                      "correct",
                    ],
                    additionalProperties: false,
                  },
                },
              },
              required: ["questions"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "return_questions" } },
    };

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const txt = await res.text();
      if (res.status === 429) throw new Error("Rate limit reached. Please try again shortly.");
      if (res.status === 402)
        throw new Error("AI credits exhausted. Add credits to your Lovable workspace.");
      throw new Error(`AI extraction failed (${res.status}): ${txt.slice(0, 300)}`);
    }

    const json = await res.json();
    const call = json?.choices?.[0]?.message?.tool_calls?.[0];
    const argsRaw = call?.function?.arguments;
    if (!argsRaw) throw new Error("AI did not return structured questions");
    let parsed: { questions: Question[] };
    try {
      parsed = typeof argsRaw === "string" ? JSON.parse(argsRaw) : argsRaw;
    } catch {
      throw new Error("Failed to parse AI response");
    }
    const questions = (parsed.questions || [])
      .filter((q) => q && q.text && q.option_a && q.option_b && q.option_c && q.option_d)
      .map((q, i) => ({
        number: i + 1,
        text: String(q.text).trim(),
        option_a: String(q.option_a).trim(),
        option_b: String(q.option_b).trim(),
        option_c: String(q.option_c).trim(),
        option_d: String(q.option_d).trim(),
        correct: (["a", "b", "c", "d"].includes(q.correct) ? q.correct : "a") as Question["correct"],
        explanation: q.explanation ? String(q.explanation) : undefined,
      }));

    if (questions.length === 0)
      throw new Error("No questions could be extracted from this PDF.");

    return { questions };
  });
