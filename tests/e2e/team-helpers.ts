import { expect } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";

/**
 * Publishing greets the master from «Команда Mesto». Read that welcome so a
 * test's unread counts and badges only reflect its own conversations.
 */
export async function readTeamWelcome(owner: SupabaseClient<Database>) {
  const team = await owner
    .from("chat_threads")
    .select("id, last_message_id")
    .eq("team", true)
    .single();
  expect(team.error).toBeNull();
  expect(team.data?.last_message_id).toBeTruthy();
  expect(
    (
      await owner.rpc("mark_chat_read", {
        target_thread: team.data!.id,
        message_id: team.data!.last_message_id!,
      })
    ).error,
  ).toBeNull();
  expect((await owner.rpc("chat_unread_count")).data).toBe(0);
}
