export default async (req) => {
  const url = new URL(req.url);
  const jobId = url.searchParams.get("jobId");

  if (!jobId) {
    return new Response(JSON.stringify({ error: "jobId が指定されていません。" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(
    JSON.stringify({
      status: "processing",
      error: null,
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }
  );
};
