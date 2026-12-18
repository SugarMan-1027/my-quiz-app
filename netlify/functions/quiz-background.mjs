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
    const rawCount = Number(body?.questionCount);
    const questionCount = Number.isFinite(rawCount)
      ? Math.min(40, Math.max(1, Math.round(rawCount)))
      : 20;

    if (!userId || !uploadFileId) {
      return new Response("Bad Request", { status: 400 });
    }

    const promptText = [
      `添付された画像の内容をもとに、4択クイズを必ずちょうど${questionCount}問作成してください。`,
      `問題数を省略したり少なくしたりせず、第1問から第${questionCount}問まで漏れなく出力してください。`,
      "正解の選択肢番号（1・2・3・4）は全問題で均等になるようにランダムに分散させてください。すべて同じ番号に偏らないようにしてください。",
      "解説は各問題につき1〜2文で簡潔にまとめてください。",
      "出力はJSON形式で、各問題に問題文・選択肢・正解・解説を含めてください。",
    ].join("\n");

    const chatRes = await fetch(`${DIFY_BASE_URL}/chat-messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DIFY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: {},
        query: promptText,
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
