// Supabase Edge Function (tùy chọn — Bước 6 Đề 03):
// Viết 1–2 câu tổng kết tuần cho Tổ Đội từ số liệu ĐÃ ẨN DANH (Member 1, 2...).
// Không nhận biệt danh, email hay tên quest. Mọi đầu ra được kiểm tra độ dài,
// chặn link và đối chiếu tập số đầu vào trước khi trả về.

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
};

interface AnonymizedMemberMetric {
  label: string;
  activeDays: number;
  weekQuests: number;
}

interface SummaryMetrics {
  memberCount: number;
  activeMemberCount: number;
  totalWeekQuests: number;
  totalActiveDays: number;
  topActiveDays: number;
  weeklyGoal: number | null;
  teamWeekDone: number;
  goalReached: boolean;
  unityToday: boolean;
  members: AnonymizedMemberMetric[];
}

const URL_OR_EMAIL =
  /(https?:\/\/|www\.|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(com|net|org|vn|io|app|co)\b)/i;

function isSafeSummary(text: string, metrics: SummaryMetrics): boolean {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length < 20 || clean.length > 260) {
    return false;
  }
  if (URL_OR_EMAIL.test(clean) || /\[[^\]]+\]\([^)]+\)/.test(clean)) {
    return false;
  }
  const allowed = new Set<number>([
    metrics.memberCount,
    metrics.activeMemberCount,
    metrics.totalWeekQuests,
    metrics.totalActiveDays,
    metrics.topActiveDays,
    metrics.teamWeekDone,
    7,
  ]);
  if (metrics.weeklyGoal !== null) {
    allowed.add(metrics.weeklyGoal);
    allowed.add(Math.max(0, metrics.weeklyGoal - metrics.teamWeekDone));
    allowed.add(Math.min(100, Math.round((metrics.teamWeekDone / metrics.weeklyGoal) * 100)));
  }
  metrics.members.forEach((m, idx) => {
    allowed.add(idx + 1);
    allowed.add(m.activeDays);
    allowed.add(m.weekQuests);
  });
  for (const token of clean.match(/\d+/g) ?? []) {
    if (!allowed.has(Number(token))) {
      return false;
    }
  }
  return true;
}

function fallbackTemplate(metrics: SummaryMetrics, language: 'en' | 'vi'): string {
  if (language === 'vi') {
    const base = `Tuần này có ${metrics.activeMemberCount}/${metrics.memberCount} thành viên hoạt động với tổng ${metrics.totalWeekQuests} quest (cao nhất ${metrics.topActiveDays}/7 ngày).`;
    if (metrics.weeklyGoal === null) {
      return `${base} Đặt mục tiêu tuần để cả đội có đích ngắm chung.`;
    }
    return metrics.goalReached
      ? `${base} Cả đội đã hoàn thành thử thách tuần (${metrics.teamWeekDone}/${metrics.weeklyGoal} quest).`
      : `${base} Tiến độ thử thách đạt ${metrics.teamWeekDone}/${metrics.weeklyGoal} quest.`;
  }
  const base = `This week ${metrics.activeMemberCount}/${metrics.memberCount} members logged ${metrics.totalWeekQuests} quests (top pace: ${metrics.topActiveDays}/7 days).`;
  if (metrics.weeklyGoal === null) {
    return `${base} Set a weekly challenge to give the party a shared milestone.`;
  }
  return metrics.goalReached
    ? `${base} The party cleared its weekly challenge (${metrics.teamWeekDone}/${metrics.weeklyGoal} quests).`
    : `${base} Weekly challenge stands at ${metrics.teamWeekDone}/${metrics.weeklyGoal} quests.`;
}

declare const Deno: {
  env: { get: (key: string) => string | undefined };
  serve: (handler: (req: Request) => Promise<Response> | Response) => void;
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const body = (await req.json()) as { metrics?: SummaryMetrics; language?: string };
    const metrics = body.metrics;
    const language = body.language === 'vi' ? 'vi' : 'en';
    if (!metrics || typeof metrics.memberCount !== 'number') {
      return new Response(JSON.stringify({ error: 'invalid_payload' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (apiKey) {
      const prompt =
        language === 'vi'
          ? `Viết đúng 1–2 câu tiếng Việt ngắn gọn, tích cực tổng kết tuần cho một nhóm học tập từ dữ liệu ẩn danh sau. CHỈ dùng đúng các con số trong dữ liệu, không thêm link, không bịa tên người: ${JSON.stringify(metrics)}`
          : `Write 1–2 concise encouraging English sentences recapping a study party week from this anonymized JSON. ONLY use numbers present in the JSON, no links, no invented names: ${JSON.stringify(metrics)}`;

      const aiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 120, temperature: 0.4 },
          }),
        },
      );

      if (aiRes.ok) {
        const json = (await aiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const candidate = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        if (isSafeSummary(candidate, metrics)) {
          return new Response(JSON.stringify({ summary: candidate.trim(), source: 'ai' }), {
            headers: CORS_HEADERS,
          });
        }
      }
    }

    return new Response(
      JSON.stringify({ summary: fallbackTemplate(metrics, language), source: 'template' }),
      { headers: CORS_HEADERS },
    );
  } catch {
    return new Response(JSON.stringify({ error: 'summary_failed' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
});
