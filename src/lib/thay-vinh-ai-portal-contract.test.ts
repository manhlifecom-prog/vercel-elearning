import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();
const proxy = read("src/app/api/ai/[...path]/route.ts");
const workspace = read("src/components/ThayVinhAiWorkspace.tsx");
const renderer = read("src/components/AiMessageBubble.tsx");
const shell = read("src/components/AppShell.tsx");
const workspaceNav = read("src/components/WorkspaceNav.tsx");

test("AI portal forwards only student chat endpoints with the signed-in Supabase bearer", () => {
  assert.match(proxy, /ALLOWED_AI_PATHS/);
  assert.match(proxy, /createServerSupabaseClient/);
  assert.match(proxy, /data\.session\?\.access_token/);
  assert.match(proxy, /Authorization: `Bearer \$\{accessToken\}`/);
  assert.match(proxy, /cache: "no-store"/);
  assert.match(proxy, /\^consent\$/);
  assert.match(proxy, /export async function PATCH/);
  assert.doesNotMatch(proxy, /service_role|SUPABASE_SERVICE_ROLE_KEY/);
});

test("AI workspace exposes a real streamed chat flow and visible navigation", () => {
  assert.match(workspaceNav, /href: "\/ai"/);
  assert.match(workspaceNav, /Thầy Vinh AI/);
  assert.match(shell, /community-nav/);
  assert.match(shell, /youtube\.com\/@thayvinhtoan9543/);
  assert.match(shell, /facebook\.com\/thayvinhtoansodo/);
  assert.match(shell, /tiktok\.com\/@thayvinhtoan/);
  assert.match(workspace, /\/messages/);
  assert.match(workspace, /text\/event-stream/);
  assert.match(workspace, /idempotencyKey: `portal:/);
  assert.match(workspace, /Gợi mở từng bước/);
  assert.match(workspace, /eligibilityMessage/);
  assert.match(workspace, /Chat không giới hạn/);
  assert.doesNotMatch(workspace, /type="date"|saveBirthDate|ai-birth-date-form/);
  assert.match(workspace, /method: "PATCH"/);
  assert.match(workspace, /tvt-free-secret-gifts/);
  assert.match(workspace, /setQuestion\(content\)/);
  assert.match(workspace, /message\.id !== assistantId && message\.id !== userMessage\.id/);
  assert.match(workspace, /SafeBrandImage/);
  assert.match(workspace, /alt=\{[^}]*"Thầy Vinh"[^}]*\}/);
  assert.match(renderer, /ReactMarkdown/);
  assert.match(renderer, /remarkMath/);
  assert.match(renderer, /rehypeKatex/);
  assert.match(renderer, /normalizeTutorMarkdown/);
  assert.match(workspace, /await onDelta/);
  assert.doesNotMatch(workspace, /await wait\(28\)/);
  assert.match(workspace, /Giao cho con một bài luyện tập/);
  assert.match(workspace, /Chấm và nhận xét bài làm của con/);
});

function read(relative: string) {
  return readFileSync(join(root, relative), "utf8");
}
