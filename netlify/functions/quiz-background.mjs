import { getStore } from "@netlify/blobs";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const DIFY_API_KEY = process.env.DIFY_API_KEY;
  const DIFY_BASE_URL = process.env.DIFY_BASE_URL || "https://api.dify.ai/v1";
  const store = getStore("quiz-jobs");

  let jobId = null;

  try {
    const body = await req.json();
    jobId = body.jobId;
    const userId = body.userId || "web-user-01";
    const uploadFileId = body.uploadFileId;

    if (!jobId || !uploadFileId) {
      return new Response("Bad Request", { status: 400 });
    }

    const chatRes = await fetch(`${DIFY_BASE_URL}/chat-messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DIFY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: {},
        query: "この画像から問題を作成してください",
        response_mode: "blocking",
        user: userId,
        files: [
          {
            type: "image",
            transfer_method: "local_file",
            upload_file_id: uploadFileId,
          },
        ],
      }),
    });

    if (!chatRes.ok) {
      const errText = await chatRes.text();
      await store.setJSON(jobId, {
        status: "error",
        error: `問題作成API失敗 (${chatRes.status}): ${errText}`,
      });
      return new Response("Error saved", { status: 200 });
    }

    const chatData = await chatRes.json();

    await store.setJSON(jobId, {
      status: "completed",
      answer: chatData.answer,
      error: null,
      completedAt: Date.now(),
    });

    return new Response("OK", { status: 200 });
  } catch (err) {
    if (jobId) {
      await store.setJSON(jobId, {
        status: "error",
        error: err.message || "バックグラウンド処理中にエラーが発生しました。",
      });
    }
    return new Response("Error", { status: 500 });
  }
};
