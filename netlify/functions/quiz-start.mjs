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

  let step = "formData解析";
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

    step = "Dify画像アップロード";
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
        JSON.stringify({ error: `画像アップロード失敗 (${uploadRes.status}): ${errText}` }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const uploadData = await uploadRes.json();

    step = "Netlify Blobs保存";
    const jobId = crypto.randomUUID();
    const store = createQuizStore();
    await store.setJSON(jobId, {
      status: "processing",
      createdAt: Date.now(),
      answer: null,
      error: null,
    });

    step = "バックグラウンド起動";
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
    console.error(`quiz-start エラー [${step}]:`, err);
    return new Response(
      JSON.stringify({ error: `[${step}] ${err?.message || "サーバー内部エラー"}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
