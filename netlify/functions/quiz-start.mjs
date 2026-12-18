import { getStore } from "@netlify/blobs";

export default async (req, context) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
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

    // 1. Difyへ画像をアップロード
    const uploadForm = new FormData();
    uploadForm.append("file", file);
    uploadForm.append("user", userId);

    const uploadRes = await fetch(`${DIFY_BASE_URL}/files/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${DIFY_API_KEY}` },
      body: uploadForm,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      return new Response(
        JSON.stringify({ error: `画像アップロード失敗: ${uploadRes.status}`, detail: errText }),
        { status: uploadRes.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const uploadData = await uploadRes.json();

    // 2. ジョブを作成して初期状態を保存
    const jobId = crypto.randomUUID();
    const store = getStore("quiz-jobs");
    await store.setJSON(jobId, {
      status: "processing",
      createdAt: Date.now(),
      answer: null,
      error: null,
    });

    // 3. バックグラウンド関数を起動（完了を待たずにすぐ返す）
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

    return new Response(JSON.stringify({ jobId }), {
      status: 202,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "サーバー内部エラー" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
