import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const staffRoles = new Set([
  "administrator",
  "petugas_pendaftaran",
  "perawat",
  "dokter",
  "apoteker",
  "billing",
  "kepala_klinik",
]);
const allowedOrigins = new Set(
  (Deno.env.get("APP_ORIGINS") ??
    "https://project-kelompok-2-salin.vercel.app,http://127.0.0.1:5500,http://localhost:5500,capacitor://localhost")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

function headersFor(origin: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
  if (origin && allowedOrigins.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] =
      "authorization, x-client-info, apikey, content-type";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
  }
  return headers;
}

function respond(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: headersFor(origin),
  });
}

function isActive(user: { banned_until?: string | null }): boolean {
  return !user.banned_until || Date.parse(user.banned_until) <= Date.now();
}

async function writeAudit(
  client: ReturnType<typeof createClient>,
  actor: { id: string; email?: string },
  action: string,
  targetId: string,
  detail: Record<string, unknown>,
) {
  const { error } = await client.from("audit_logs").insert({
    user_id: actor.id,
    user_name: actor.email ?? actor.id,
    action,
    table_name: "profiles",
    record_id: targetId,
    detail,
  });
  if (error) {
    throw new Error(`Perubahan tersimpan, tetapi audit log gagal: ${error.message}`);
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) {
    return new Response("Origin tidak diizinkan.", { status: 403 });
  }
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: headersFor(origin) });
  }
  if (request.method !== "POST") {
    return respond({ error: "Metode tidak didukung." }, 405, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond({ error: "Secret Supabase Function belum dikonfigurasi." }, 500, origin);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) {
    return respond({ error: "Sesi administrator tidak valid." }, 401, origin);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) {
      return respond({ error: "Sesi administrator tidak valid atau sudah berakhir." }, 401, origin);
    }

    const actor = authData.user;
    const { data: actorProfile, error: profileError } = await serviceClient
      .from("profiles")
      .select("role,aktif")
      .eq("id", actor.id)
      .single();
    if (profileError || actorProfile?.role !== "administrator" || !actorProfile.aktif) {
      return respond({ error: "Hanya administrator aktif yang dapat mengelola akun." }, 403, origin);
    }

    const body = await request.json();
    const action = body?.action;

    if (action === "list") {
      const users = [];
      for (let page = 1; page <= 50; page += 1) {
        const { data, error } = await serviceClient.auth.admin.listUsers({
          page,
          perPage: 200,
        });
        if (error) throw error;
        users.push(...data.users);
        if (data.users.length < 200) break;
      }

      const userIds = users.map((user) => user.id);
      if (userIds.length === 0) return respond({ users: [] }, 200, origin);
      const { data: profiles, error: profilesError } = await serviceClient
        .from("profiles")
        .select("id,email,nama,role,patient_id,aktif")
        .in("id", userIds);
      if (profilesError) throw profilesError;
      const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
      const rows = users.map((user) => {
        const profile = profileById.get(user.id);
        if (!profile) throw new Error(`Profil untuk akun ${user.email ?? user.id} tidak ditemukan.`);
        return {
          id: user.id,
          email: profile.email,
          name: profile.nama,
          role: profile.role,
          patientId: profile.patient_id,
          active: profile.aktif && isActive(user),
        };
      });
      rows.sort((a, b) => a.name.localeCompare(b.name, "id"));
      return respond({ users: rows }, 200, origin);
    }

    if (action === "invite_staff") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const name = String(body.name ?? "").trim();
      const role = String(body.role ?? "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || name.length > 120) {
        return respond({ error: "Nama atau alamat email tidak valid." }, 400, origin);
      }
      if (!staffRoles.has(role)) {
        return respond({ error: "Role staf tidak valid." }, 400, origin);
      }

      const { data, error } = await serviceClient.auth.admin.inviteUserByEmail(email, {
        data: { nama: name },
      });
      if (error) throw error;
      if (!data.user) throw new Error("Supabase tidak mengembalikan akun undangan.");

      const { error: saveProfileError } = await serviceClient.from("profiles").upsert({
        id: data.user.id,
        email,
        nama: name,
        role,
        aktif: true,
        patient_id: null,
      }, { onConflict: "id" });
      if (saveProfileError) {
        const { error: cleanupError } = await serviceClient.auth.admin.deleteUser(data.user.id);
        throw new Error(
          cleanupError
            ? `Profil gagal disimpan dan akun undangan gagal dibersihkan: ${saveProfileError.message}; ${cleanupError.message}`
            : `Profil gagal disimpan; akun undangan telah dibatalkan: ${saveProfileError.message}`,
        );
      }
      await writeAudit(serviceClient, actor, "STAFF_INVITED", data.user.id, { email, role });
      return respond({ success: true }, 200, origin);
    }

    if (action === "update_staff") {
      const targetId = String(body.userId ?? "");
      const name = String(body.name ?? "").trim();
      const role = String(body.role ?? "");
      if (!targetId || !name || name.length > 120 || !staffRoles.has(role)) {
        return respond({ error: "ID akun, nama, atau role tidak valid." }, 400, origin);
      }
      const { error } = await serviceClient.rpc("admin_update_user_profile", {
        p_actor_id: actor.id,
        p_target_id: targetId,
        p_role: role,
        p_active: null,
        p_name: name,
      });
      if (error) throw error;
      await writeAudit(serviceClient, actor, "STAFF_UPDATED", targetId, { role, name });
      return respond({ success: true }, 200, origin);
    }

    if (action === "set_active") {
      const targetId = String(body.userId ?? "");
      const active = body.active;
      if (!targetId || typeof active !== "boolean") {
        return respond({ error: "ID akun atau status tidak valid." }, 400, origin);
      }
      const { error: profileUpdateError } = await serviceClient.rpc(
        "admin_update_user_profile",
        {
          p_actor_id: actor.id,
          p_target_id: targetId,
          p_role: null,
          p_active: active,
          p_name: null,
        },
      );
      if (profileUpdateError) throw profileUpdateError;

      const { error: authUpdateError } = await serviceClient.auth.admin.updateUserById(
        targetId,
        { ban_duration: active ? "none" : "876000h" },
      );
      if (authUpdateError) {
        throw new Error(
          `Status profil telah diperbarui, tetapi status autentikasi gagal diperbarui: ${authUpdateError.message}`,
        );
      }
      await writeAudit(
        serviceClient,
        actor,
        active ? "STAFF_REACTIVATED" : "STAFF_DEACTIVATED",
        targetId,
        { active },
      );
      return respond({ success: true }, 200, origin);
    }

    return respond({ error: "Aksi tidak dikenal." }, 400, origin);
  } catch (error) {
    console.error("manage-staff-users failed:", error);
    return respond(
      { error: error instanceof Error ? error.message : "Permintaan gagal diproses." },
      500,
      origin,
    );
  }
});
