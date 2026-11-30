export default async function handler(req: any, res: any) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error("FX");
    }

    const data = await response.json();
    const rate = Number(data?.rates?.BRL);

    if (!(rate > 0)) {
      throw new Error("rate");
    }

    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json({
      usdToBrl: rate,
      updatedAt: data.time_last_update_utc,
    });
  } catch {
    return res.status(200).json({ usdToBrl: 5.56, rates: { USD: 1, EUR: 0.92, GBP: 0.79, CAD: 1.36 }, estimated: true });
  }
}
