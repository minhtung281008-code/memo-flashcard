import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  LoaderCircle,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

function requestDeckContext(deck) {
  return {
    name: deck.name,
    subject: deck.subject,
    cards: deck.cards.slice(-40).map(({ question, answer, explanation }) => ({
      question,
      answer,
      explanation,
    })),
  };
}

async function postJson(url, payload) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Không kết nối được máy chủ AI. Hãy kiểm tra ứng dụng đang chạy bằng npm run dev.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || "Yêu cầu AI thất bại. Hãy thử lại.");
  }
  return result;
}

export default function AssistantModal({ deck, initialQuestion = "", onClose, onAddCards }) {
  const [mode, setMode] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState(initialQuestion);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [topic, setTopic] = useState(deck.name || deck.subject || "");
  const [level, setLevel] = useState("beginner");
  const [drafts, setDrafts] = useState([]);
  const [vocabularyBusy, setVocabularyBusy] = useState(false);
  const [vocabularyError, setVocabularyError] = useState("");
  const conversationRef = useRef(null);

  useEffect(() => {
    if (conversationRef.current) {
      conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
    }
  }, [messages, chatBusy]);

  async function sendMessage(event) {
    event.preventDefault();
    const question = message.trim();
    if (!question || chatBusy) return;

    const previousMessages = messages;
    setMessages((current) => [...current, { role: "user", content: question }]);
    setMessage("");
    setChatError("");
    setChatBusy(true);
    try {
      const result = await postJson("/api/ai/tutor", {
        message: question,
        history: previousMessages.slice(-10),
        deck: requestDeckContext(deck),
      });
      if (typeof result.reply !== "string" || !result.reply.trim()) {
        throw new Error("Trợ lý chưa trả về câu trả lời. Hãy thử lại.");
      }
      setMessages((current) => [...current, { role: "assistant", content: result.reply.trim() }]);
    } catch (error) {
      setChatError(error.message);
    } finally {
      setChatBusy(false);
    }
  }

  async function generateVocabulary(event) {
    event.preventDefault();
    if (!topic.trim() || vocabularyBusy) return;

    setVocabularyError("");
    setVocabularyBusy(true);
    try {
      const result = await postJson("/api/ai/vocabulary", {
        topic: topic.trim(),
        language: "English",
        level,
        deck: requestDeckContext(deck),
      });
      if (!Array.isArray(result.cards) || result.cards.length === 0) {
        throw new Error("AI chưa tạo được thẻ từ vựng. Hãy thử lại.");
      }
      setDrafts(result.cards.map((card) => ({
        id: crypto.randomUUID(),
        question: card.question,
        answer: card.answer,
        explanation: card.explanation || "",
      })));
    } catch (error) {
      setVocabularyError(error.message);
    } finally {
      setVocabularyBusy(false);
    }
  }

  function updateDraft(id, field, value) {
    setDrafts((current) => current.map((card) => card.id === id ? { ...card, [field]: value } : card));
  }

  const validDrafts = drafts.filter((card) => card.question.trim() && card.answer.trim());

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-sheet wide" role="dialog" aria-modal="true" aria-labelledby="assistant-title">
        <div className="modal-head">
          <div className="modal-head-left">
            <span className="modal-head-icon"><Sparkles size={18} /></span>
            <div>
              <h3 id="assistant-title">Trợ lý Gia sư AI</h3>
              <span style={{ fontSize: 12, color: "var(--on-surface-variant)", display: "inline-flex", alignItems: "center", gap: 5 }}>
                <BookOpen size={13} /> {deck.name} · {deck.cards.length} từ
              </span>
            </div>
          </div>
          <button className="icon-btn-round" onClick={onClose} aria-label="Đóng trợ lý"><X size={18} /></button>
        </div>

        <div className="mode-switch-bar" role="tablist" aria-label="Chế độ trợ lý">
          <button role="tab" aria-selected={mode === "chat"} className={`mode-switch-btn ${mode === "chat" ? "active" : ""}`} onClick={() => setMode("chat")}>
            <MessageCircle size={15} /> Hỏi gia sư
          </button>
          <button role="tab" aria-selected={mode === "vocabulary"} className={`mode-switch-btn ${mode === "vocabulary" ? "active" : ""}`} onClick={() => setMode("vocabulary")}>
            <Sparkles size={15} /> Gợi ý từ vựng
          </button>
        </div>

        {mode === "chat" ? (
          <div className="tutor-panel" style={{ border: 0, padding: 0, boxShadow: "none" }}>
            <div className="tutor-messages" ref={conversationRef} aria-live="polite">
              {!messages.length && (
                <div className="tutor-empty">
                  <span className="tutor-empty-icon"><Sparkles size={20} /></span>
                  <strong>Hôm nay bạn muốn học từ nào?</strong>
                  <p>Hỏi cách phân biệt từ, cách phát âm hoặc nhờ AI đặt thêm ví dụ từ bộ thẻ này.</p>
                </div>
              )}
              {messages.map((item, index) => (
                <div className={`chat-bubble ${item.role}`} key={`${item.role}-${index}`}>
                  <span className="chat-bubble-role">{item.role === "user" ? "Bạn" : "Gia sư AI"}</span>
                  {item.content}
                </div>
              ))}
              {chatBusy && (
                <div className="chat-bubble assistant">
                  <span className="chat-bubble-role">Gia sư AI</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <LoaderCircle size={14} className="spinning" /> Đang suy nghĩ...
                  </span>
                </div>
              )}
            </div>
            {chatError && <p className="form-error" role="alert">{chatError}</p>}
            <form className="chat-input-row" onSubmit={sendMessage}>
              <textarea
                className="field-textarea"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Nhập câu hỏi về từ vựng tiếng Anh..."
                rows="2"
                maxLength={1200}
                aria-label="Câu hỏi cho trợ lý"
              />
              <button className="chat-send-btn" type="submit" disabled={!message.trim() || chatBusy} aria-label="Gửi câu hỏi">
                {chatBusy ? <LoaderCircle size={18} className="spinning" /> : <Send size={18} />}
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={generateVocabulary} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="field-grid-2">
              <label className="field-group">
                <span className="field-label">Chủ đề tiếng Anh</span>
                <input className="field-input" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Ví dụ: Travel, Job interview" maxLength={160} />
              </label>
              <label className="field-group">
                <span className="field-label">Trình độ</span>
                <select className="field-select" value={level} onChange={(event) => setLevel(event.target.value)}>
                  <option value="beginner">Cơ bản</option>
                  <option value="intermediate">Trung cấp</option>
                  <option value="advanced">Nâng cao</option>
                </select>
              </label>
            </div>
            <button className="primary-gradient-btn" type="submit" disabled={!topic.trim() || vocabularyBusy}>
              {vocabularyBusy ? <LoaderCircle size={18} className="spinning" /> : <Sparkles size={18} />}
              {vocabularyBusy ? "Đang tạo 5 từ vựng..." : "Tạo 5 từ vựng tiếng Anh"}
            </button>
            {vocabularyError && <p className="form-error" role="alert">{vocabularyError}</p>}
            {drafts.length > 0 && (
              <div className="editor-cards-list">
                {drafts.map((card, index) => (
                  <div className="editor-card-box" key={card.id}>
                    <div className="ai-draft-head">
                      <span className="ai-draft-num">Từ {String(index + 1).padStart(2, "0")}</span>
                      <button type="button" className="draft-icon-btn danger" onClick={() => setDrafts((current) => current.filter((item) => item.id !== card.id))} aria-label={`Xóa từ ${index + 1}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="field-grid-2">
                      <input className="field-input" value={card.question} onChange={(event) => updateDraft(card.id, "question", event.target.value)} placeholder="Từ tiếng Anh" maxLength={220} />
                      <input className="field-input" value={card.answer} onChange={(event) => updateDraft(card.id, "answer", event.target.value)} placeholder="Nghĩa tiếng Việt" maxLength={300} />
                    </div>
                    <textarea className="field-textarea" value={card.explanation} onChange={(event) => updateDraft(card.id, "explanation", event.target.value)} placeholder="Phiên âm & ví dụ" rows="2" maxLength={500} />
                  </div>
                ))}
              </div>
            )}
            <div className="modal-footer">
              <button type="button" className="btn-ghost" onClick={onClose}>Đóng</button>
              <button
                type="button"
                className="btn-primary-sm"
                disabled={!validDrafts.length}
                onClick={() => onAddCards(validDrafts.map(({ id, ...card }) => ({
                  id: crypto.randomUUID(),
                  question: card.question.trim(),
                  answer: card.answer.trim(),
                  explanation: card.explanation.trim(),
                })))}
              >
                Lưu {validDrafts.length} từ vào bộ thẻ <ArrowRight size={15} />
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
