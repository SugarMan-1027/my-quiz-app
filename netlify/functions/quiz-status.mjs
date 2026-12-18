import { getStore } from "@netlify/blobs";

export default async (req) => {
  const url = new URL(req.url);
  const jobId = url.searchParams.get("jobId");

  if (!jobId) {
    return new Response(JSON.stringify({ error: "jobId が指定されていません。" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const store = getStore("quiz-jobs");
    const job = await store.get(jobId, { type: "json" });

    if (!job) {
      return new Response(JSON.stringify({ error: "該当するジョブが見つかりません。" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(job), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || "状態取得エラー" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
