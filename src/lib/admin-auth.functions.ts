import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, useSession } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "node:crypto";

type AdminSession = { isAdmin?: boolean };

function sessionConfig() {
  const password = process.env.SESSION_SECRET;
  if (!password) throw new Error("SESSION_SECRET is not set");
  const origin = getRequestHeader("origin") ?? "";
  const host = getRequestHeader("x-forwarded-host") ?? getRequestHeader("host") ?? "";
  const isLocalDev =
    origin.startsWith("http://localhost") ||
    origin.startsWith("http://127.0.0.1") ||
    (!origin && (host.startsWith("localhost") || host.startsWith("127.0.0.1")));
  return {
    password,
    name: "p2t-admin",
    maxAge: 60 * 60 * 24 * 7,
    cookie: {
      httpOnly: true,
      secure: !isLocalDev,
      sameSite: isLocalDev ? ("lax" as const) : ("none" as const),
      path: "/",
    },
  };
}

function matches(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((data: { username: string; password: string }) => data)
  .handler(async ({ data }) => {
    const expectedPassword = process.env.ADMIN_PASSWORD;
    const expectedUsername = process.env.ADMIN_USERNAME;
    if (!expectedPassword) throw new Error("ADMIN_PASSWORD is not set");
    if (!expectedUsername) throw new Error("ADMIN_USERNAME is not set");
    const userOk = matches((data.username ?? "").trim(), expectedUsername.trim());
    const passOk = matches(data.password ?? "", expectedPassword);
    if (!userOk || !passOk) {
      return { ok: false as const };
    }
    const session = await useSession<AdminSession>(sessionConfig());
    await session.update({ isAdmin: true });
    return { ok: true as const };
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  await session.clear();
  return { ok: true as const };
});

export const checkAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  return { isAdmin: !!session.data.isAdmin };
});
