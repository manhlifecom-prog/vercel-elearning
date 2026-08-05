#!/usr/bin/env node

import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const PUBLIC_TABLES = [
  "elearning_profiles",
  "elearning_courses",
  "elearning_sections",
  "elearning_lessons",
  "elearning_video_assets",
  "elearning_enrollments",
  "elearning_active_sessions",
  "elearning_access_events",
  "elearning_progress",
];

const SOURCE_CONFIG = process.env.ELEARNING_SOURCE_CONFIG || "/tmp/onthi-source-api.json";
const TARGET_CONFIG = process.env.ELEARNING_TARGET_CONFIG || "/tmp/crm-target-api.json";
const AUTH_EXPORT = process.env.ELEARNING_AUTH_EXPORT || "/tmp/onthi-auth-export.json";
const BACKUP_PATH = process.env.ELEARNING_BACKUP_PATH || "/tmp/onthi-public-backup.json";
const AUTH_SQL_PATH = process.env.ELEARNING_AUTH_SQL_PATH || "/tmp/onthi-auth-import.sql";

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function chunks(rows, size = 200) {
  const result = [];
  for (let index = 0; index < rows.length; index += size) {
    result.push(rows.slice(index, index + size));
  }
  return result;
}

async function readConfig(path) {
  const parsed = JSON.parse(await readFile(path, "utf8"));
  if (!parsed.url || !parsed.secret) {
    throw new Error(`Cấu hình ${path} thiếu URL hoặc server key.`);
  }
  return parsed;
}

function adminClient(config) {
  return createClient(config.url, config.secret, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

async function allRows(client, table) {
  const result = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await client
      .from(table)
      .select("*")
      .range(start, start + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    result.push(...(data || []));
    if ((data || []).length < 1000) return result;
  }
}

async function allAuthUsers(client) {
  const result = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) throw error;
    result.push(...data.users);
    if (data.users.length < 1000) return result;
  }
}

async function sourceSnapshot(source) {
  const tables = {};
  for (const table of PUBLIC_TABLES) {
    tables[table] = await allRows(source, table);
  }
  return {
    capturedAt: new Date().toISOString(),
    sourceProject: "ftmuxwkpwpisfreiayyz",
    tables,
  };
}

function publicCounts(snapshot) {
  return Object.fromEntries(
    Object.entries(snapshot.tables).map(([table, rows]) => [table, rows.length]),
  );
}

async function audit(source, target) {
  const [snapshot, sourceUsers, targetUsers] = await Promise.all([
    sourceSnapshot(source),
    allAuthUsers(source),
    allAuthUsers(target),
  ]);
  const targetByEmail = new Map(
    targetUsers.map((user) => [normalizeEmail(user.email), user]),
  );
  const targetById = new Map(targetUsers.map((user) => [user.id, user]));
  const emailOverlaps = sourceUsers.filter((user) =>
    targetByEmail.has(normalizeEmail(user.email)),
  );
  const idConflicts = sourceUsers.filter((user) => {
    const targetUser = targetById.get(user.id);
    return targetUser &&
      normalizeEmail(targetUser.email) !== normalizeEmail(user.email);
  });
  const duplicateSourceEmails = Array.from(
    sourceUsers.reduce((counts, user) => {
      const email = normalizeEmail(user.email);
      counts.set(email, (counts.get(email) || 0) + 1);
      return counts;
    }, new Map()),
  ).filter(([, count]) => count > 1);

  await writeFile(BACKUP_PATH, JSON.stringify(snapshot), {
    encoding: "utf8",
    mode: 0o600,
  });

  return {
    snapshot,
    sourceUsers,
    targetUsers,
    summary: {
      sourceCounts: publicCounts(snapshot),
      sourceAuthUsers: sourceUsers.length,
      targetAuthUsers: targetUsers.length,
      authEmailOverlaps: emailOverlaps.length,
      authIdConflicts: idConflicts.length,
      duplicateSourceEmails: duplicateSourceEmails.length,
      backupPath: BACKUP_PATH,
    },
  };
}

function sqlJsonLiteral(value) {
  const serialized = JSON.stringify(value);
  let tag = "$elearning_auth$";
  while (serialized.includes(tag)) tag = `$elearning_auth_${tag.length}$`;
  return `${tag}${serialized}${tag}`;
}

async function generateAuthSql(target) {
  const payload = JSON.parse(await readFile(AUTH_EXPORT, "utf8"));
  const targetUsers = await allAuthUsers(target);
  const targetByEmail = new Map(
    targetUsers.map((user) => [normalizeEmail(user.email), user]),
  );
  const targetById = new Map(targetUsers.map((user) => [user.id, user]));

  const missingUsers = (payload.users || []).filter((sourceUser) => {
    const email = normalizeEmail(sourceUser.email);
    const idOwner = targetById.get(sourceUser.id);
    if (idOwner && normalizeEmail(idOwner.email) !== email) {
      throw new Error(`Auth ID conflict for source user ${sourceUser.id}.`);
    }
    return !targetByEmail.has(email);
  });
  const requestedLimit = Math.trunc(
    Number(process.env.ELEARNING_AUTH_IMPORT_LIMIT || 0),
  );
  const users = requestedLimit > 0
    ? missingUsers.slice(0, requestedLimit)
    : missingUsers;
  const importedIds = new Set(users.map((user) => user.id));
  const identities = (payload.identities || []).filter((identity) =>
    importedIds.has(identity.user_id),
  );

  const importPayload = { users, identities };
  const payloadHash = createHash("sha256")
    .update(JSON.stringify(importPayload))
    .digest("hex");
  const tempTableName = `tmp_elearning_auth_${payloadHash.slice(0, 12)}`;

  const sql = `begin;

select pg_advisory_xact_lock(hashtextextended('merge-elearning-auth-20260728', 0));

drop table if exists ${tempTableName};

create temporary table ${tempTableName} (
  payload jsonb not null
) on commit drop;

insert into ${tempTableName}(payload)
values (${sqlJsonLiteral(importPayload)}::jsonb);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  created_at,
  updated_at,
  phone,
  phone_confirmed_at,
  phone_change,
  phone_change_token,
  email_change_token_current,
  email_change_confirm_status,
  banned_until,
  reauthentication_token,
  is_sso_user,
  deleted_at,
  is_anonymous
)
select
  coalesce(
    (select instance_id from auth.users order by created_at limit 1),
    '00000000-0000-0000-0000-000000000000'::uuid
  ),
  (item ->> 'id')::uuid,
  nullif(item ->> 'aud', ''),
  nullif(item ->> 'role', ''),
  nullif(item ->> 'email', ''),
  nullif(item ->> 'encrypted_password', ''),
  nullif(item ->> 'email_confirmed_at', '')::timestamptz,
  '',
  '',
  '',
  '',
  nullif(item ->> 'last_sign_in_at', '')::timestamptz,
  coalesce(item -> 'raw_app_meta_data', '{}'::jsonb),
  coalesce(item -> 'raw_user_meta_data', '{}'::jsonb),
  nullif(item ->> 'is_super_admin', '')::boolean,
  nullif(item ->> 'created_at', '')::timestamptz,
  nullif(item ->> 'updated_at', '')::timestamptz,
  nullif(item ->> 'phone', ''),
  nullif(item ->> 'phone_confirmed_at', '')::timestamptz,
  '',
  '',
  '',
  0,
  nullif(item ->> 'banned_until', '')::timestamptz,
  '',
  coalesce((item ->> 'is_sso_user')::boolean, false),
  nullif(item ->> 'deleted_at', '')::timestamptz,
  coalesce((item ->> 'is_anonymous')::boolean, false)
from ${tempTableName},
  jsonb_array_elements(payload -> 'users') item
on conflict (id) do nothing;

insert into auth.identities (
  provider_id,
  id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  item ->> 'provider_id',
  (item ->> 'id')::uuid,
  (item ->> 'user_id')::uuid,
  coalesce(item -> 'identity_data', '{}'::jsonb),
  item ->> 'provider',
  nullif(item ->> 'last_sign_in_at', '')::timestamptz,
  nullif(item ->> 'created_at', '')::timestamptz,
  nullif(item ->> 'updated_at', '')::timestamptz
from ${tempTableName},
  jsonb_array_elements(payload -> 'identities') item
where exists (
  select 1
  from auth.users u
  where u.id = (item ->> 'user_id')::uuid
)
on conflict (provider_id, provider) do nothing;

do $verify$
declare
  missing_users integer;
  missing_identities integer;
begin
  select count(*)
  into missing_users
  from ${tempTableName},
    jsonb_array_elements(payload -> 'users') item
  where not exists (
    select 1
    from auth.users u
    where u.id = (item ->> 'id')::uuid
      and lower(u.email) = lower(item ->> 'email')
  );

  select count(*)
  into missing_identities
  from ${tempTableName},
    jsonb_array_elements(payload -> 'identities') item
  where not exists (
    select 1
    from auth.identities i
    where i.provider_id = item ->> 'provider_id'
      and i.provider = item ->> 'provider'
      and i.user_id = (item ->> 'user_id')::uuid
  );

  if missing_users <> 0 or missing_identities <> 0 then
    raise exception 'Auth import verification failed: users %, identities %',
      missing_users,
      missing_identities;
  end if;
end
$verify$;

commit;
`;

  await writeFile(AUTH_SQL_PATH, sql, {
    encoding: "utf8",
    mode: 0o600,
  });
  return {
    authSqlPath: AUTH_SQL_PATH,
    usersToImport: users.length,
    identitiesToImport: identities.length,
    existingEmailMatches: (payload.users || []).length - missingUsers.length,
    limitedOut: missingUsers.length - users.length,
    payloadHash,
  };
}

async function upsertRows(client, table, rows, options = {}) {
  if (!rows.length) return;
  for (const batch of chunks(rows)) {
    const { error } = await client
      .from(table)
      .upsert(batch, options);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

async function targetCourseBackup(target, sourceSnapshotValue) {
  const sourceCourseIds = new Set(
    sourceSnapshotValue.tables.elearning_courses.map((row) => row.id),
  );
  const targetTables = {};
  for (const table of [
    "elearning_courses",
    "elearning_sections",
    "elearning_lessons",
    "elearning_video_assets",
    "elearning_enrollments",
    "elearning_progress",
  ]) {
    targetTables[table] = await allRows(target, table);
  }
  const conflictingCourseIds = targetTables.elearning_courses
    .map((row) => row.id)
    .filter((id) => sourceCourseIds.has(id));
  const conflicts = new Set(conflictingCourseIds);
  const backup = {
    capturedAt: new Date().toISOString(),
    conflictingCourseIds,
    tables: {
      elearning_courses: targetTables.elearning_courses.filter((row) =>
        conflicts.has(row.id)
      ),
      elearning_sections: targetTables.elearning_sections.filter((row) =>
        conflicts.has(row.course_id)
      ),
      elearning_lessons: targetTables.elearning_lessons.filter((row) =>
        conflicts.has(row.course_id)
      ),
      elearning_video_assets: targetTables.elearning_video_assets.filter((row) =>
        conflicts.has(row.course_id)
      ),
      elearning_enrollments: targetTables.elearning_enrollments.filter((row) =>
        conflicts.has(row.course_id)
      ),
      elearning_progress: targetTables.elearning_progress.filter((row) =>
        conflicts.has(row.course_id)
      ),
    },
  };
  const path = "/tmp/crm-elearning-conflict-backup.json";
  await writeFile(path, JSON.stringify(backup), {
    encoding: "utf8",
    mode: 0o600,
  });
  return { backup, path };
}

async function deleteConflictingCourses(target, courseIds) {
  if (!courseIds.length) return;
  const { error } = await target
    .from("elearning_courses")
    .delete()
    .in("id", courseIds);
  if (error) throw new Error(`elearning_courses cleanup: ${error.message}`);
}

async function migratePublicData(source, target) {
  const snapshot = await sourceSnapshot(source);
  const targetUsers = await allAuthUsers(target);
  const targetByEmail = new Map(
    targetUsers.map((user) => [normalizeEmail(user.email), user]),
  );
  const sourceProfileById = new Map(
    snapshot.tables.elearning_profiles.map((profile) => [profile.id, profile]),
  );
  const targetIdBySourceId = new Map();

  for (const profile of snapshot.tables.elearning_profiles) {
    const targetUser = targetByEmail.get(normalizeEmail(profile.email));
    if (!targetUser) {
      throw new Error(`Target Auth is missing E-learning profile ${profile.id}.`);
    }
    targetIdBySourceId.set(profile.id, targetUser.id);
  }

  const conflictBackup = await targetCourseBackup(target, snapshot);
  await deleteConflictingCourses(
    target,
    conflictBackup.backup.conflictingCourseIds,
  );

  await upsertRows(target, "elearning_courses", snapshot.tables.elearning_courses, {
    onConflict: "id",
  });
  await upsertRows(target, "elearning_sections", snapshot.tables.elearning_sections, {
    onConflict: "id",
  });

  const initialAssets = snapshot.tables.elearning_video_assets.map((row) => ({
    ...row,
    lesson_id: null,
  }));
  await upsertRows(target, "elearning_video_assets", initialAssets, {
    onConflict: "id",
  });
  await upsertRows(target, "elearning_lessons", snapshot.tables.elearning_lessons, {
    onConflict: "id",
  });
  await upsertRows(
    target,
    "elearning_video_assets",
    snapshot.tables.elearning_video_assets,
    { onConflict: "id" },
  );

  const mappedProfiles = snapshot.tables.elearning_profiles.map((row) => ({
    ...row,
    id: targetIdBySourceId.get(row.id),
  }));
  await upsertRows(target, "elearning_profiles", mappedProfiles, {
    onConflict: "id",
  });

  const mappedEnrollments = snapshot.tables.elearning_enrollments.map((row) => {
    const sourceProfile = row.user_id
      ? sourceProfileById.get(row.user_id)
      : null;
    const mappedUserId = row.user_id
      ? targetIdBySourceId.get(row.user_id)
      : targetByEmail.get(normalizeEmail(row.email))?.id || null;
    if (row.user_id && (!sourceProfile || !mappedUserId)) {
      throw new Error(`Cannot map enrollment ${row.id}.`);
    }
    return { ...row, user_id: mappedUserId };
  });
  const preservedTargetEnrollments =
    conflictBackup.backup.tables.elearning_enrollments;
  await upsertRows(
    target,
    "elearning_enrollments",
    [...mappedEnrollments, ...preservedTargetEnrollments],
    { onConflict: "email,course_id" },
  );

  const mappedEvents = snapshot.tables.elearning_access_events.map((row) => ({
    ...row,
    user_id: row.user_id ? targetIdBySourceId.get(row.user_id) || null : null,
  }));
  await upsertRows(target, "elearning_access_events", mappedEvents, {
    onConflict: "id",
  });

  const mappedProgress = snapshot.tables.elearning_progress.map((row) => {
    const userId = targetIdBySourceId.get(row.user_id);
    if (!userId) throw new Error(`Cannot map progress ${row.id}.`);
    return { ...row, user_id: userId };
  });
  await upsertRows(target, "elearning_progress", mappedProgress, {
    onConflict: "id",
  });

  const mappedTargetIds = Array.from(targetIdBySourceId.values());
  if (mappedTargetIds.length) {
    const { error } = await target
      .from("elearning_active_sessions")
      .delete()
      .in("user_id", mappedTargetIds);
    if (error) throw new Error(`elearning_active_sessions: ${error.message}`);
  }

  return {
    sourceCounts: publicCounts(snapshot),
    conflictBackupPath: conflictBackup.path,
    conflictingCourseIds: conflictBackup.backup.conflictingCourseIds,
    mappedProfiles: mappedProfiles.length,
    importedEnrollments: mappedEnrollments.length,
    preservedTargetEnrollments: preservedTargetEnrollments.length,
  };
}

async function verifyTarget(source, target) {
  const [sourceData, targetData, sourceUsers, targetUsers] = await Promise.all([
    sourceSnapshot(source),
    sourceSnapshot(target),
    allAuthUsers(source),
    allAuthUsers(target),
  ]);
  const targetAuthEmails = new Set(
    targetUsers.map((user) => normalizeEmail(user.email)),
  );
  const missingAuthEmails = sourceUsers
    .map((user) => normalizeEmail(user.email))
    .filter((email) => !targetAuthEmails.has(email));

  const keyFor = {
    elearning_profiles: (row) => normalizeEmail(row.email),
    elearning_enrollments: (row) =>
      `${normalizeEmail(row.email)}|${row.course_id}`,
    elearning_courses: (row) => row.id,
    elearning_sections: (row) => row.id,
    elearning_lessons: (row) => row.id,
    elearning_video_assets: (row) => row.id,
    elearning_access_events: (row) => row.id,
    elearning_progress: (row) => row.id,
  };
  const missing = {};
  for (const [table, key] of Object.entries(keyFor)) {
    const targetKeys = new Set(targetData.tables[table].map(key));
    missing[table] = sourceData.tables[table]
      .map(key)
      .filter((value) => !targetKeys.has(value))
      .length;
  }
  const failedTables = Object.entries(missing).filter(([, count]) => count > 0);
  if (missingAuthEmails.length || failedTables.length) {
    throw new Error(
      `Verification failed: auth=${missingAuthEmails.length}, tables=${JSON.stringify(missing)}`,
    );
  }
  return {
    sourceCounts: publicCounts(sourceData),
    targetCounts: publicCounts(targetData),
    sourceAuthUsers: sourceUsers.length,
    targetAuthUsers: targetUsers.length,
    missing,
  };
}

async function main() {
  const phase = process.argv[2] || "audit";
  const [sourceConfig, targetConfig] = await Promise.all([
    readConfig(SOURCE_CONFIG),
    readConfig(TARGET_CONFIG),
  ]);
  const source = adminClient(sourceConfig);
  const target = adminClient(targetConfig);

  if (phase === "audit") {
    const result = await audit(source, target);
    console.log(JSON.stringify(result.summary, null, 2));
    return;
  }
  if (phase === "generate-auth-sql") {
    console.log(JSON.stringify(await generateAuthSql(target), null, 2));
    return;
  }
  if (phase === "copy") {
    console.log(JSON.stringify(await migratePublicData(source, target), null, 2));
    return;
  }
  if (phase === "verify") {
    console.log(JSON.stringify(await verifyTarget(source, target), null, 2));
    return;
  }
  throw new Error(`Unknown phase: ${phase}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
