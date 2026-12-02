import assert from "node:assert/strict";
import test from "node:test";
import { createGeminiService } from "./gemini.js";

test("tutor requests are stateless and include the selected deck context", async () => {
  let request;
  const service = createGeminiService({
    apiKey: "test-key",
    model: "test-model",
    client: {
      interactions: {
        create: async (payload) => {
          request = payload;
          return { output_text: "  Here is a helpful explanation.  " };
        },
      },
    },
  });

  const reply = await service.answerTutor({
    message: "What does reliable mean?",
    deck: { name: "English", cards: [{ question: "reliable", answer: "Đáng tin cậy" }] },
    history: [{ role: "user", content: "Hello" }],
  });

  assert.equal(reply, "Here is a helpful explanation.");
  assert.equal(request.model, "test-model");
  assert.equal(request.store, false);
  assert.match(request.system_instruction, /trợ lý học tập/i);
  assert.match(request.input, /reliable/);
  assert.match(request.input, /What does reliable mean/);
});

test("vocabulary requests ask Gemini for structured flashcards", async () => {
  let request;
  const service = createGeminiService({
    apiKey: "test-key",
    model: "test-model",
    client: {
      interactions: {
        create: async (payload) => {
          request = payload;
          return {
            output_text: JSON.stringify({
              cards: [{ question: "ecosystem", answer: "Hệ sinh thái", explanation: "A balanced ecosystem." }],
            }),
          };
        },
      },
    },
  });

  const cards = await service.suggestVocabulary({
    topic: "Môi trường",
    language: "English",
    level: "intermediate",
    deck: { name: "Sinh học", cards: [] },
  });

  assert.equal(request.store, false);
  assert.equal(request.response_format.mime_type, "application/json");
  assert.match(request.input, /Môi trường/);
  assert.deepEqual(cards[0], {
    question: "ecosystem",
    answer: "Hệ sinh thái",
    explanation: "A balanced ecosystem.",
  });
});

test("vocabulary service rejects malformed model output", async () => {
  const service = createGeminiService({
    apiKey: "test-key",
    client: { interactions: { create: async () => ({ output_text: "not JSON" }) } },
  });

  await assert.rejects(
    service.suggestVocabulary({ topic: "Biology", language: "English", level: "beginner", deck: { cards: [] } }),
    /invalid format/,
  );
});

test("Gemini service reports missing API configuration instead of faking a result", async () => {
  const service = createGeminiService({ apiKey: "" });

  await assert.rejects(
    service.answerTutor({ message: "Hello", deck: { cards: [] }, history: [] }),
    (error) => error.statusCode === 503 && /GEMINI_API_KEY/.test(error.message),
  );
});

test("lesson card requests ask Gemini for structured English vocabulary cards", async () => {
  let request;
  const service = createGeminiService({
    apiKey: "test-key",
    model: "test-model",
    client: {
      interactions: {
        create: async (payload) => {
          request = payload;
          return {
            output_text: JSON.stringify({
              cards: [
                {
                  question: "punctual",
                  answer: "Đúng giờ",
                  explanation: "/ˈpʌŋk.tʃu.əl/ (adj). Ví dụ: She is always punctual. (Cô ấy luôn đúng giờ.)",
                },
              ],
            }),
          };
        },
      },
    },
  });

  const cards = await service.generateLessonCards({
    lesson: "Being punctual and reliable helps you earn trust from your colleagues.",
    count: 3,
    deck: { name: "Tiếng Anh công sở", subject: "Ngoại ngữ", cards: [{ question: "reliable" }] },
  });

  assert.equal(request.store, false);
  assert.equal(request.response_format.mime_type, "application/json");
  assert.match(request.system_instruction, /từ vựng tiếng Anh/i);
  assert.match(request.input, /punctual/);
  assert.match(request.input, /reliable/);
  assert.deepEqual(cards, [
    {
      question: "punctual",
      answer: "Đúng giờ",
      explanation: "/ˈpʌŋk.tʃu.əl/ (adj). Ví dụ: She is always punctual. (Cô ấy luôn đúng giờ.)",
    },
  ]);
});

test("lesson card service rejects malformed model output", async () => {
  const service = createGeminiService({
    apiKey: "test-key",
    client: { interactions: { create: async () => ({ output_text: "not JSON" }) } },
  });

  await assert.rejects(
    service.generateLessonCards({ lesson: "Nội dung bài học mẫu.", count: 3, deck: { cards: [] } }),
    /invalid format/,
  );
});
