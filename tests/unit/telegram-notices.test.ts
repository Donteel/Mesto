import { describe, expect, it } from "vitest";
import {
  botUsername,
  linkCommand,
  renderMessageNotice,
  renderQuestionNotice,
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
  it("lists new questions in one message and counts the rest", () => {
    const question = (n: number) => ({
      slug: `q-${n}`,
      title: `Вопрос <${n}>`,
    });
    const notice = (count: number) => ({
      notice_ids: [1],
      chat_id: 5,
      locale: "ru",
      questions: Array.from({ length: count }, (_, i) => question(i + 1)),
    });
    const one = renderQuestionNotice(notice(1), "https://mesto.test");
    expect(one).toContain("Новый вопрос по вашей теме");
    expect(one).toContain("<b>Вопрос &lt;1&gt;</b>");
    expect(one).toContain("https://mesto.test/ru/questions/q-1");
    const many = renderQuestionNotice(notice(5), "https://mesto.test");
    expect(many).toContain("И ещё 2");
    expect(many).not.toContain("q-4");
    expect(renderQuestionNotice(notice(0), "https://mesto.test")).toBeNull();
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
