// صندوق بريد صغير بين الجوال والشاشة الكبيرة، لما تمنع الشبكة الاتصال المباشر بينهم.
// كل جهاز له معرّف سري عشوائي (32 خانة) ما يعرفه إلا هو والشاشة، فما أحد يقدر يقرأ صندوق غيره.
// d: من الشاشة للجهاز، تكتبه الشاشة بس. u: من الجهاز للشاشة، يكتبه الجهاز بس.
import { getStore } from "@netlify/blobs";

const ID = /^[0-9a-f]{32}$/;
const no = status => new Response(null, { status });

export default async req => {
  const text = await req.text();
  if (text.length > 60000) return no(413);
  let b;
  try { b = JSON.parse(text); } catch { return no(400); }
  const box = getStore({ name: "relay", consistency: "strong", region: "eu-central-1" });
  const read = key => box.get(key, { type: "json" });
  let out;
  if (b?.ch && typeof b.ch === "object") {
    const list = Object.entries(b.ch);
    if (list.length > 16 || list.some(([id]) => !ID.test(id))) return no(400);
    out = Object.fromEntries(await Promise.all(list.map(async ([id, down]) => {
      if (down === 0) { await Promise.all([box.delete(id + "/d"), box.delete(id + "/u")]); return [id, null]; }
      const [up] = await Promise.all([read(id + "/u"), down && box.setJSON(id + "/d", down)]);
      return [id, up];
    })));
  } else {
    if (!ID.test(b?.id)) return no(400);
    const [down] = await Promise.all([read(b.id + "/d"), b.up && box.setJSON(b.id + "/u", b.up)]);
    out = down;
  }
  return Response.json(out ?? null, { headers: { "cache-control": "no-store" } });
};

export const config = {
  path: "/api/relay",
  method: "POST",
  rateLimit: { windowLimit: 900, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
