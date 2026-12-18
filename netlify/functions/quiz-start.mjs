export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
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

  try {
    const incomingForm = await req.formData();
    const file = incomingForm.get("file");
    const rawCount = Number(incomingForm.get("questionCount"));
    const questionCount = Number.isFinite(rawCount)
      ? Math.min(40, Math.max(1, Math.round(rawCount)))
      : 20;

    if (!file) {
      return new Response(
        JSON.stringify({ error: "画像ファイルが見つかりません。" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const jobId = crypto.randomUUID();
    const jobUserId = `quiz-${jobId}`;

    // 1. Difyへ画像をアップロード
    const uploadForm = new FormData();
    uploadForm.append("file", file);
    uploadForm.append("user", jobUserId);

    const uploadRes = await fetch(`${DIFY_BASE_URL}/files/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${DIFY_API_KEY}` },
      body: uploadForm,
    });

    const uploadText = await uploadRes.text();
    if (!uploadRes.ok) {
      return new Response(
        JSON.stringify({ error: `画像アップロード失敗 (${uploadRes.status}): ${uploadText}` }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const uploadData = JSON.parse(uploadText);

    // 2. バックグラウンド関数を起動（questionCount も渡す）
    const bgUrl = new URL("/.netlify/functions/quiz-background", req.url).toString();
    const bgRes = await fetch(bgUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId,
        userId: jobUserId,
        uploadFileId: uploadData.id,
        questionCount,
      }),
    });

    const bgText = await bgRes.text();
    if (!bgRes.ok) {
      return new Response(
        JSON.stringify({
          error: `バックグラウンド起動失敗 (${bgRes.status}): ${bgText}`,
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        jobId,
        questionCount,
        bgStatus: bgRes.status,
      }),
      {
        status: 202,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("quiz-start エラー:", err);
    return new Response(
      JSON.stringify({ error: err?.message || "quiz-start サーバー内部エラー" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
