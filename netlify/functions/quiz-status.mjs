export default async (req) => {
  const url = new URL(req.url);
  const jobId = url.searchParams.get("jobId");

  if (!jobId) {
    return new Response(JSON.stringify({ error: "jobId が指定されていません。" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const DIFY_API_KEY = process.env.DIFY_API_KEY;
  const DIFY_BASE_URL = process.env.DIFY_BASE_URL || "https://api.dify.ai/v1";

  if (!DIFY_API_KEY) {
    return new Response(
      JSON.stringify({ error: "サーバー側に DIFY_API_KEY が設定されていません。" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const jobUserId = `quiz-${jobId}`;
  const headers = { Authorization: `Bearer ${DIFY_API_KEY}` };

  try {
    // 1. このジョブ用の会話が作られているか確認
    const convRes = await fetch(
      `${DIFY_BASE_URL}/conversations?user=${encodeURIComponent(jobUserId)}&limit=5`,
      { headers }
    );

    if (!convRes.ok) {
      const errText = await convRes.text();
      return new Response(
        JSON.stringify({ error: `会話一覧の取得失敗 (${convRes.status}): ${errText}` }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const convData = await convRes.json();
    const conversationId = convData?.data?.[0]?.id;

    if (!conversationId) {
      return new Response(JSON.stringify({ status: "processing", error: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 2. 会話内のメッセージ一覧を取得
    const msgRes = await fetch(
      `${DIFY_BASE_URL}/messages?conversation_id=${encodeURIComponent(conversationId)}&user=${encodeURIComponent(jobUserId)}&limit=5`,
      { headers }
    );

    if (!msgRes.ok) {
      const errText = await msgRes.text();
      return new Response(
        JSON.stringify({ error: `メッセージ取得失敗 (${msgRes.status}): ${errText}` }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const msgData = await msgRes.json();
    const messages = Array.isArray(msgData?.data) ? msgData.data : [];
    const latestWithAnswer = messages.find(
      (m) => typeof m?.answer === "string" && m.answer.trim().length > 0
    );

    if (latestWithAnswer) {
      return new Response(
        JSON.stringify({
          status: "completed",
          answer: latestWithAnswer.answer,
          error: null,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    return new Response(JSON.stringify({ status: "processing", error: null }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("quiz-status エラー:", err);
    return new Response(
      JSON.stringify({ error: err?.message || "状態確認中にエラーが発生しました。" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
