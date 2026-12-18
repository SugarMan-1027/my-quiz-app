export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const DIFY_API_KEY = process.env.DIFY_API_KEY;
  const DIFY_BASE_URL = process.env.DIFY_BASE_URL || "https://api.dify.ai/v1";

  if (!DIFY_API_KEY) {
    console.error("DIFY_API_KEY が未設定です。");
    return new Response("Missing API Key", { status: 500 });
  }

  try {
    const body = await req.json();
    const { userId, uploadFileId } = body;

    if (!userId || !uploadFileId) {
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
      console.error(`Dify chat-messages 失敗 (${chatRes.status}):`, errText);
      return new Response("Dify Error", { status: 200 });
    }

    return new Response("OK", { status: 200 });
  } catch (err) {
    console.error("quiz-background 例外:", err);
    return new Response("Error", { status: 500 });
  }
};
