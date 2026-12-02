import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "./app.js";

async function startServer(t, app) {
  const server = app.listen(0);
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test("tutor endpoint rejects a blank message without calling Gemini", async (t) => {
  let calls = 0;
  const baseUrl = await startServer(t, createApp({
    answerTutor: async () => { calls += 1; return "reply"; },
  }));

  const response = await fetch(`${baseUrl}/api/ai/tutor`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "  ", deck: { name: "English" } }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "Nhập câu hỏi trước khi gửi.");
  assert.equal(calls, 0);
});

test("malformed JSON receives a concise JSON error response", async (t) => {
  const baseUrl = await startServer(t, createApp());
  const response = await fetch(`${baseUrl}/api/ai/tutor`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{",
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Dữ liệu gửi lên không hợp lệ." });
});

test("tutor endpoint passes bounded history and deck context to Gemini", async (t) => {
  let received;
  const baseUrl = await startServer(t, createApp({
    answerTutor: async (request) => { received = request; return "  Cùng ôn nhé!  "; },
  }));
  const history = Array.from({ length: 12 }, (_, index) => ({
    role: index % 2 ? "assistant" : "user",
    content: `Tin nhắn ${index}`,
  }));

  const response = await fetch(`${baseUrl}/api/ai/tutor`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      message: "Giải thích từ reliable",
      deck: { name: "Từ vựng", subject: "Tiếng Anh", cards: [{ question: "reliable", answer: "Đáng tin cậy" }] },
      history,
    }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { reply: "Cùng ôn nhé!" });
  assert.equal(received.message, "Giải thích từ reliable");
  assert.equal(received.deck.cards[0].question, "reliable");
  assert.equal(received.history.length, 10);
  assert.equal(received.history[0].content, "Tin nhắn 2");
});

test("vocabulary endpoint requires a topic", async (t) => {
  const baseUrl = await startServer(t, createApp({
    suggestVocabulary: async () => [{ question: "ecosystem", answer: "Hệ sinh thái", explanation: "" }],
  }));

  const response = await fetch(`${baseUrl}/api/ai/vocabulary`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ topic: " " }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "Nhập chủ đề cần học.");
});

test("vocabulary endpoint returns editable flashcards", async (t) => {
  let received;
  const cards = [{ question: "ecosystem", answer: "Hệ sinh thái", explanation: "A balanced ecosystem." }];
  const baseUrl = await startServer(t, createApp({
    suggestVocabulary: async (request) => { received = request; return cards; },
  }));

  const response = await fetch(`${baseUrl}/api/ai/vocabulary`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      topic: "Môi trường",
      language: "English",
      level: "intermediate",
      deck: { name: "Sinh học", cards: [] },
    }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { cards });
  assert.equal(received.topic, "Môi trường");
  assert.equal(received.deck.name, "Sinh học");
});

test("vocabulary endpoint rejects malformed model cards instead of saving them", async (t) => {
  const baseUrl = await startServer(t, createApp({
    suggestVocabulary: async () => [{ question: "ecosystem", answer: " " }],
  }));

  const response = await fetch(`${baseUrl}/api/ai/vocabulary`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ topic: "Môi trường" }),
  });

  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /thiếu câu hỏi hoặc đáp án/i);
});

test("provider failures return a safe, actionable error", async (t) => {
  const baseUrl = await startServer(t, createApp({
    answerTutor: async () => { throw new Error("private provider details"); },
  }));

  const response = await fetch(`${baseUrl}/api/ai/tutor`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Help", deck: { name: "English", cards: [] } }),
  });

  assert.equal(response.status, 502);
  const body = await response.json();
  assert.match(body.error, /Gemini/);
  assert.doesNotMatch(body.error, /private provider details/);
});

test("lesson-cards endpoint requires lesson content", async (t) => {
  const baseUrl = await startServer(t, createApp({
    generateLessonCards: async () => [{ question: "Q", answer: "A", explanation: "E" }],
  }));

  const response = await fetch(`${baseUrl}/api/ai/lesson-cards`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ lesson: "   " }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "Nhập nội dung bài học trước khi tạo thẻ.");
});

test("lesson-cards endpoint validates card count", async (t) => {
  const baseUrl = await startServer(t, createApp({
    generateLessonCards: async () => [{ question: "Q", answer: "A", explanation: "E" }],
  }));

  const response = await fetch(`${baseUrl}/api/ai/lesson-cards`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ lesson: "Quang hợp tạo chất hữu cơ.", count: 25 }),
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /Số lượng thẻ/i);
});

test("lesson-cards endpoint returns editable questions, answers, and explanations", async (t) => {
  let received;
  const cards = [
    {
      question: "Quang hợp diễn ra ở bào quan nào?",
      answer: "Lục lạp",
      explanation: "Lục lạp chứa diệp lục giúp hấp thụ ánh sáng mặt trời để tổng hợp chất hữu cơ.",
    },
  ];
  const baseUrl = await startServer(t, createApp({
    generateLessonCards: async (request) => { received = request; return cards; },
  }));

  const response = await fetch(`${baseUrl}/api/ai/lesson-cards`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      lesson: "Quang hợp diễn ra tại lục lạp của tế bào thực vật.",
      count: 4,
      deck: { name: "Sinh học 10", subject: "Sinh học", cards: [] },
    }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { cards });
  assert.equal(received.lesson, "Quang hợp diễn ra tại lục lạp của tế bào thực vật.");
  assert.equal(received.count, 4);
  assert.equal(received.deck.name, "Sinh học 10");
});
