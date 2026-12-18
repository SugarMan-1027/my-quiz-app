import { getStore } from "@netlify/blobs";

function createQuizStore() {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token = process.env.NETLIFY_API_TOKEN || process.env.NETLIFY_BLOBS_TOKEN;
  if (siteID && token) {
    return getStore({ name: "quiz-jobs", siteID, token });
  }
  return getStore("quiz-jobs");
}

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

    // 2. ジョブIDを発行して「処理中」を保存
    const jobId = crypto.randomUUID();
    const store = createQuizStore();
    await store.setJSON(jobId, {
      status: "processing",
      createdAt: Date.now(),
      answer: null,
      error: null,
    });

    // 3. バックグラウンド関数を裏で起動（終わるのを待たずにすぐ返す）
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
    console.error("quiz-start エラー:", err);
    return new Response(
      JSON.stringify({ error: err?.message || "quiz-start サーバー内部エラー" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
