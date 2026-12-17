export default async (req) => {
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

    // 2. Difyに問題を作成させる（inputs.files に配列で渡す）
    const fileItem = {
      type: "image",
      transfer_method: "local_file",
      upload_file_id: uploadData.id,
    };

    const chatRes = await fetch(`${DIFY_BASE_URL}/chat-messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DIFY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: {
          files: [fileItem],
        },
        query: "この画像から問題を作成してください",
        response_mode: "blocking",
        user: userId,
        files: [fileItem],
      }),
    });

    if (!chatRes.ok) {
      const errText = await chatRes.text();
      return new Response(
        JSON.stringify({ error: `問題作成API失敗: ${chatRes.status}`, detail: errText }),
        { status: chatRes.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const chatData = await chatRes.json();
    return new Response(JSON.stringify({ answer: chatData.answer }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "サーバー内部エラー" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
