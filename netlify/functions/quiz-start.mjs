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
    const userId = incomingForm.get("user") || "web-user-01";

    if (!file) {
      return new Response(
        JSON.stringify({ error: "画像ファイルが見つかりません。" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const uploadForm = new FormData();
    uploadForm.append("file", file);
    uploadForm.append("user", userId);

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
    const jobId = crypto.randomUUID();

    const origin = new URL(req.url).origin;
    fetch(`${origin}/.netlify/functions/quiz-background`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId,
        userId,
        uploadFileId: uploadData.id,
      }),
    }).catch((err) => {
      console.error("バックグラウンド起動エラー:", err);
    });

    return new Response(
      JSON.stringify({
        jobId,
        debug: "upload_ok",
        uploadFileId: uploadData.id,
      }),
      {
        status: 202,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("quiz-start 例外:", err);
    return new Response(
      JSON.stringify({ error: `例外発生: ${err?.message || String(err)}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
