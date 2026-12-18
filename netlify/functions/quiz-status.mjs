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
  const url = new URL(req.url);
  const jobId = url.searchParams.get("jobId");

  if (!jobId) {
    return new Response(JSON.stringify({ error: "jobId が指定されていません。" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const store = createQuizStore();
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
    console.error("quiz-status エラー:", err);
    return new Response(JSON.stringify({ error: err?.message || "状態取得エラー" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
