import { describe, expect, it } from "vitest";
import {
  botUsername,
  linkCommand,
  renderMessageNotice,
} from "../../src/features/telegram/notices";

describe("telegram message notices", () => {
  it("reads only a well-formed link token or /stop", () => {
    const token = "0123456789abcdef0123456789abcdef";
    expect(linkCommand(`/start ${token}`)).toEqual({ kind: "start", token });
    expect(linkCommand(`/start@mesto_il_bot ${token}`)).toEqual({
      kind: "start",
      token,
    });
    expect(linkCommand("/start")).toBeNull();
    expect(linkCommand("/start ../../etc")).toBeNull();
    expect(linkCommand("/stop")).toEqual({ kind: "stop" });
    expect(linkCommand("hello")).toBeNull();
  });
  it("escapes the sender and text and links the conversation", () => {
    const text = renderMessageNotice(
      {
        id: 1,
        chat_id: 5,
        thread_id: "11111111-1111-4111-8111-111111111111",
        sender_name: "<b>Анна</b>",
        body: "Здравствуйте & <script>",
        locale: "ru",
      },
      "https://mesto.test",
    );
    expect(text).toContain("от <b>&lt;b&gt;Анна&lt;/b&gt;</b>");
    expect(text).toContain("«Здравствуйте &amp; &lt;script&gt;»");
    expect(text).toContain(
      "https://mesto.test/ru/messages/11111111-1111-4111-8111-111111111111",
    );
  });
  it("uses a safe bot name", () => {
    expect(botUsername({})).toBe("mesto_il_bot");
    expect(botUsername({ TELEGRAM_BOT_USERNAME: "@other_bot" })).toBe(
      "other_bot",
    );
    expect(botUsername({ TELEGRAM_BOT_USERNAME: "bad/name" })).toBe(
      "mesto_il_bot",
    );
  });
});
