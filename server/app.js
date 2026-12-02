import express from "express";
import { rateLimit } from "express-rate-limit";
import path from "node:path";

const MAX_BODY_BYTES = "256kb";
const MAX_MESSAGE_LENGTH = 1200;
const MAX_LESSON_LENGTH = 8000;
const MAX_HISTORY_LENGTH = 10;
const MAX_DECK_CARDS = 80;
const MAX_GENERATED_CARDS = 10;

function requestError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function text(value, limit) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function normalizeDeck(deck) {
  if (!deck || typeof deck !== "object" || Array.isArray(deck) || !text(deck.name, 100)) {
    throw requestError(400, "Không tìm thấy thông tin bộ thẻ.");
  }
  if (deck.cards !== undefined && !Array.isArray(deck.cards)) {
    throw requestError(400, "Danh sách thẻ không hợp lệ.");
  }
  const cards = (deck.cards ?? []).slice(-MAX_DECK_CARDS).map((card) => ({
    question: text(card?.question, 220),
    answer: text(card?.answer, 300),
    explanation: text(card?.explanation, 300),
  })).filter((card) => card.question && card.answer);
  return {
    name: text(deck.name, 100),
    subject: text(deck.subject, 100),
    cards,
  };
}

function normalizeHistory(history) {
  if (history === undefined) return [];
  if (!Array.isArray(history) || history.length > 100) {
    throw requestError(400, "Lịch sử trò chuyện không hợp lệ.");
  }
  const recent = history.slice(-MAX_HISTORY_LENGTH);
  if (recent.some((message) => (
    !message
    || !["user", "assistant"].includes(message.role)
    || !text(message.content, MAX_MESSAGE_LENGTH)
    || message.content.length > MAX_MESSAGE_LENGTH
  ))) {
    throw requestError(400, "Lịch sử trò chuyện có nội dung không hợp lệ.");
  }
  return recent.map((message) => ({ role: message.role, content: text(message.content, MAX_MESSAGE_LENGTH) }));
}

function normalizeGeneratedCards(cards) {
  if (!Array.isArray(cards) || cards.length < 1 || cards.length > MAX_GENERATED_CARDS) {
    throw requestError(502, "Gemini không tạo được danh sách thẻ hợp lệ. Hãy thử lại.");
  }
  const normalized = cards.map((card) => ({
    question: text(card?.question, 220),
    answer: text(card?.answer, 300),
    explanation: text(card?.explanation, 600),
  }));
  if (normalized.some((card) => !card.question || !card.answer)) {
    throw requestError(502, "Gemini trả về thẻ thiếu câu hỏi hoặc đáp án. Hãy thử lại.");
  }
  return normalized;
}

function errorResponse(res, error) {
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "Nội dung gửi quá dài. Hãy rút gọn rồi thử lại." });
  }
  if ((error instanceof SyntaxError && error.status === 400) || error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Dữ liệu gửi lên không hợp lệ." });
  }
  if (error.rawResponse || error.body) {
    console.error("[ai] provider error:", error.statusCode || error.status || error.name || "Error");
    const status = error.statusCode || error.status;
    if (status === 401 || status === 403) {
      return res.status(502).json({ error: "API key Gemini không hợp lệ hoặc chưa được cấp quyền. Hãy kiểm tra file .env." });
    }
    if (status === 429) {
      return res.status(429).json({ error: "Đã chạm giới hạn yêu cầu Gemini. Hãy đợi một lát rồi thử lại." });
    }
    if (status === 503) {
      return res.status(503).json({ error: "Model Gemini đang quá tải tạm thời. Hãy thử lại sau vài giây." });
    }
    return res.status(502).json({ error: "Không thể kết nối Gemini lúc này. Hãy thử lại sau." });
  }
  if (error.statusCode) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  console.error("[ai] request failed:", error.name || "Error");
  return res.status(502).json({ error: "Không thể kết nối Gemini lúc này. Hãy thử lại sau." });
}

export function createApp({ answerTutor, suggestVocabulary, generateLessonCards, staticDirectory } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: MAX_BODY_BYTES }));
  app.use("/api/ai", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Bạn đã gửi nhiều yêu cầu AI. Hãy đợi một chút rồi thử lại." },
  }));

  app.post("/api/ai/tutor", async (req, res) => {
    try {
      if (typeof answerTutor !== "function") {
        throw requestError(503, "Trợ lý AI chưa được cấu hình.");
      }
      const message = text(req.body?.message, MAX_MESSAGE_LENGTH);
      if (!message) throw requestError(400, "Nhập câu hỏi trước khi gửi.");
      if (req.body.message.length > MAX_MESSAGE_LENGTH) {
        throw requestError(400, "Câu hỏi quá dài. Hãy giới hạn trong 1.200 ký tự.");
      }
      const reply = await answerTutor({
        message,
        deck: normalizeDeck(req.body.deck),
        history: normalizeHistory(req.body.history),
      });
      if (typeof reply !== "string" || !reply.trim()) {
        throw requestError(502, "Gemini chưa trả về câu trả lời. Hãy thử lại.");
      }
      return res.json({ reply: reply.trim() });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.post("/api/ai/vocabulary", async (req, res) => {
    try {
      if (typeof suggestVocabulary !== "function") {
        throw requestError(503, "Trợ lý AI chưa được cấu hình.");
      }
      const topic = text(req.body?.topic, 160);
      if (!topic) throw requestError(400, "Nhập chủ đề cần học.");
      if (req.body.topic.length > 160) {
        throw requestError(400, "Chủ đề quá dài. Hãy giới hạn trong 160 ký tự.");
      }
      const level = req.body.level ?? "beginner";
      if (!["beginner", "intermediate", "advanced"].includes(level)) {
        throw requestError(400, "Trình độ học không hợp lệ.");
      }
      const language = text(req.body.language || "English", 50);
      if (!language) throw requestError(400, "Chọn ngôn ngữ cần học.");
      const deck = req.body.deck ? normalizeDeck(req.body.deck) : { name: "", subject: "", cards: [] };
      const cards = normalizeGeneratedCards(await suggestVocabulary({ topic, level, language, deck }));
      return res.json({ cards });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.post("/api/ai/lesson-cards", async (req, res) => {
    try {
      if (typeof generateLessonCards !== "function") {
        throw requestError(503, "Trợ lý AI chưa được cấu hình.");
      }
      const lesson = text(req.body?.lesson, MAX_LESSON_LENGTH);
      if (!lesson) throw requestError(400, "Nhập nội dung bài học trước khi tạo thẻ.");
      if (req.body.lesson.length > MAX_LESSON_LENGTH) {
        throw requestError(400, "Nội dung bài học quá dài. Hãy giới hạn trong 8.000 ký tự.");
      }
      const rawCount = req.body?.count ?? 5;
      const count = Number(rawCount);
      if (!Number.isInteger(count) || count < 1 || count > MAX_GENERATED_CARDS) {
        throw requestError(400, "Số lượng thẻ đề xuất phải từ 1 đến 10.");
      }
      const deck = req.body.deck ? normalizeDeck(req.body.deck) : { name: "", subject: "", cards: [] };
      const cards = normalizeGeneratedCards(await generateLessonCards({ lesson, count, deck }));
      return res.json({ cards });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  if (staticDirectory) {
    app.use(express.static(staticDirectory));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
      return res.sendFile(path.join(staticDirectory, "index.html"));
    });
  }

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    return errorResponse(res, error);
  });

  return app;
}
