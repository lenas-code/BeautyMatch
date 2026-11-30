import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

export const sql = neon(process.env.DATABASE_URL!);
const authBase = process.env.VITE_NEON_AUTH_URL || "";
const jwksUrl = process.env.NEON_AUTH_JWKS_URL || (authBase ? `${authBase}/.well-known/jwks.json` : "");
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

export function send(res: any, status: number, body: unknown) {
  res.status(status).json(body);
}
export async function getUserId(req: any): Promise<string | null> {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !jwks) return null;
  try {
    const { payload } = await jwtVerify(token, jwks);
    const issuer = typeof payload.iss === "string" ? new URL(payload.iss) : null;
    const expected = authBase ? new URL(authBase) : null;
    if (!issuer || !expected || issuer.hostname !== expected.hostname) return null;
    if (typeof payload.sub !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub)) return null;
    return payload.sub;
  } catch { return null; }
}
export async function requireUser(req: any, res: any) {
  const id = await getUserId(req);
  if (!id) { send(res, 401, { error: "Faça login para continuar." }); return null; }
  return id;
}
