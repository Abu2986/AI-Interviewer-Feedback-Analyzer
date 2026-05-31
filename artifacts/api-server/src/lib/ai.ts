import { openai } from "@workspace/integrations-openai-ai-server";

export async function generateInterviewQuestion(
  domain: string,
  jobRole: string,
  difficulty: string,
  previousQuestions: string[],
  orderIndex: number
): Promise<{ text: string; type: string }> {
  const typeMap: Record<string, string[]> = {
    technical: ["technical", "situational"],
    hr: ["hr", "behavioral"],
    behavioral: ["behavioral", "situational"],
  };
  const types = typeMap[domain] ?? ["behavioral"];
  const type = types[orderIndex % types.length];

  const previousQsText = previousQuestions.length > 0
    ? `\nPrevious questions already asked:\n${previousQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}\nDo NOT repeat or closely paraphrase these.`
    : "";

  const prompt = `You are an expert interviewer conducting a ${domain} interview for the role of "${jobRole}".
Generate question number ${orderIndex} (difficulty: ${difficulty}).
Question type: ${type}.${previousQsText}

Return ONLY a JSON object with exactly this structure:
{"text": "the interview question here", "type": "${type}"}

The question should be specific, open-ended, and appropriate for the job role.`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 500,
    messages: [{ role: "user", content: prompt }],
  });

  const content = response.choices[0]?.message?.content ?? "";
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return { text: parsed.text || content, type: parsed.type || type };
    }
  } catch { /* fall through */ }
  return { text: content, type };
}

export async function evaluateAnswer(
  question: string,
  answer: string,
  domain: string,
  jobRole: string
): Promise<{
  score: number;
  feedback: string;
  communicationScore: number;
  technicalScore: number;
  relevanceScore: number;
}> {
  const prompt = `You are an expert interviewer evaluating a ${domain} interview answer for the role of "${jobRole}".

Question: ${question}
Candidate's Answer: ${answer}

Evaluate the answer and return ONLY a JSON object with these exact fields (all scores are 0-100):
{
  "score": <overall score 0-100>,
  "feedback": "<2-3 sentences of specific, constructive feedback>",
  "communicationScore": <0-100>,
  "technicalScore": <0-100>,
  "relevanceScore": <0-100>
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 800,
    messages: [{ role: "user", content: prompt }],
  });

  const content = response.choices[0]?.message?.content ?? "";
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        score: Math.min(100, Math.max(0, Number(parsed.score) || 50)),
        feedback: parsed.feedback || "Answer recorded.",
        communicationScore: Math.min(100, Math.max(0, Number(parsed.communicationScore) || 50)),
        technicalScore: Math.min(100, Math.max(0, Number(parsed.technicalScore) || 50)),
        relevanceScore: Math.min(100, Math.max(0, Number(parsed.relevanceScore) || 50)),
      };
    }
  } catch { /* fall through */ }
  return { score: 50, feedback: "Answer recorded and evaluated.", communicationScore: 50, technicalScore: 50, relevanceScore: 50 };
}

export async function analyzeDraftAnswer(
  question: string,
  draft: string,
  domain: string,
  jobRole: string
): Promise<{ score: number; label: string; tip: string }> {
  const prompt = `You are a concise interview coach. A candidate is drafting an answer to this ${domain} interview question for the role of "${jobRole}".

Question: ${question}
Draft so far: ${draft}

Rate the draft answer quality and give ONE brief coaching tip. Be encouraging but honest.
Return ONLY a JSON object:
{"score": <0-100>, "label": "<one of: Weak|Fair|Good|Strong>", "tip": "<one sentence coaching tip>"}

Score guide: 0-39 = Weak, 40-64 = Fair, 65-84 = Good, 85-100 = Strong`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    max_completion_tokens: 150,
    messages: [{ role: "user", content: prompt }],
  });

  const content = response.choices[0]?.message?.content ?? "";
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const score = Math.min(100, Math.max(0, Number(parsed.score) || 40));
      const label = ["Weak", "Fair", "Good", "Strong"].includes(parsed.label)
        ? parsed.label
        : score < 40 ? "Weak" : score < 65 ? "Fair" : score < 85 ? "Good" : "Strong";
      return { score, label, tip: parsed.tip || "Keep expanding your answer with specific examples." };
    }
  } catch { /* fall through */ }
  return { score: 40, label: "Fair", tip: "Try to include a specific example to strengthen your answer." };
}

export async function generateFeedbackReport(
  domain: string,
  jobRole: string,
  answers: Array<{ question: string; answer: string; score: number | null; feedback: string | null }>
): Promise<{
  overallScore: number;
  communicationScore: number;
  technicalScore: number;
  confidenceScore: number;
  relevanceScore: number;
  strengths: string;
  weaknesses: string;
  recommendations: string;
  summary: string;
}> {
  const answersText = answers.map((a, i) =>
    `Q${i + 1}: ${a.question}\nA: ${a.answer}\nScore: ${a.score ?? "N/A"}\nFeedback: ${a.feedback ?? "N/A"}`
  ).join("\n\n");

  const prompt = `You are an expert HR consultant reviewing a complete ${domain} interview for the role of "${jobRole}".

Interview transcript:
${answersText}

Generate a comprehensive feedback report. Return ONLY a JSON object:
{
  "overallScore": <0-100>,
  "communicationScore": <0-100>,
  "technicalScore": <0-100>,
  "confidenceScore": <0-100>,
  "relevanceScore": <0-100>,
  "strengths": "<2-3 bullet points of what the candidate did well, separated by newlines>",
  "weaknesses": "<2-3 bullet points of areas for improvement, separated by newlines>",
  "recommendations": "<3-4 actionable recommendations for improvement, separated by newlines>",
  "summary": "<2-3 sentences overall assessment>"
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  const content = response.choices[0]?.message?.content ?? "";
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        overallScore: Math.min(100, Math.max(0, Number(parsed.overallScore) || 50)),
        communicationScore: Math.min(100, Math.max(0, Number(parsed.communicationScore) || 50)),
        technicalScore: Math.min(100, Math.max(0, Number(parsed.technicalScore) || 50)),
        confidenceScore: Math.min(100, Math.max(0, Number(parsed.confidenceScore) || 50)),
        relevanceScore: Math.min(100, Math.max(0, Number(parsed.relevanceScore) || 50)),
        strengths: parsed.strengths || "Strong communication skills.",
        weaknesses: parsed.weaknesses || "Room for improvement in technical depth.",
        recommendations: parsed.recommendations || "Practice more mock interviews.",
        summary: parsed.summary || "Overall a decent performance.",
      };
    }
  } catch { /* fall through */ }
  return {
    overallScore: 50, communicationScore: 50, technicalScore: 50,
    confidenceScore: 50, relevanceScore: 50,
    strengths: "Demonstrated effort throughout the interview.",
    weaknesses: "Some areas need further development.",
    recommendations: "Continue practicing interview skills and deepen domain knowledge.",
    summary: "The candidate showed a reasonable level of preparedness for this role.",
  };
}
