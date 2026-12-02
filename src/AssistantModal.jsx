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

export default function AssistantModal({ deck, onClose, onAddCards }) {
  const [mode, setMode] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [topic, setTopic] = useState(deck.name || deck.subject || "");
  const [language, setLanguage] = useState("English");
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
        language,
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
    <div className="modal-backdrop assistant-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card assistant-modal" role="dialog" aria-modal="true" aria-labelledby="assistant-title">
        <div className="modal-header">
          <div>
            <div className="eyebrow">TRỢ LÝ HỌC TẬP GEMINI</div>
            <h2 id="assistant-title">Cùng học với AI</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Đóng trợ lý"><X size={18} /></button>
        </div>
        <div className="assistant-deck-context"><BookOpen size={15} /><span>{deck.name}</span><small>{deck.cards.length} thẻ làm ngữ cảnh</small></div>
        <div className="assistant-tabs" role="tablist" aria-label="Chế độ trợ lý">
          <button role="tab" aria-selected={mode === "chat"} className={mode === "chat" ? "active" : ""} onClick={() => setMode("chat")}><MessageCircle size={15} /> Hỏi trợ lý</button>
          <button role="tab" aria-selected={mode === "vocabulary"} className={mode === "vocabulary" ? "active" : ""} onClick={() => setMode("vocabulary")}><Sparkles size={15} /> Gợi ý từ vựng</button>
        </div>

        {mode === "chat" ? (
          <div className="assistant-chat">
            <div className="assistant-conversation" ref={conversationRef} aria-live="polite">
              {!messages.length && <div className="assistant-welcome"><span><Sparkles size={18} /></span><strong>Hôm nay bạn muốn học gì?</strong><small>Hỏi về một từ, nhờ giải thích thẻ, hoặc yêu cầu ví dụ. Trợ lý sẽ tham khảo bộ thẻ này.</small></div>}
              {messages.map((item, index) => (
                <div className={`assistant-message ${item.role}`} key={`${item.role}-${index}`}>
                  <span>{item.role === "user" ? "Bạn" : "Gia sư AI"}</span>
                  <p>{item.content}</p>
                </div>
              ))}
              {chatBusy && <div className="assistant-message assistant"><span>Gia sư AI</span><p className="assistant-pending"><LoaderCircle size={14} /> Đang nghĩ câu trả lời...</p></div>}
            </div>
            {chatError && <p className="assistant-error" role="alert">{chatError}</p>}
            <form className="assistant-chat-form" onSubmit={sendMessage}>
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Nhập câu hỏi của bạn..." rows="2" maxLength={1200} aria-label="Câu hỏi cho trợ lý" />
              <button className="button button-dark" type="submit" disabled={!message.trim() || chatBusy} aria-label="Gửi câu hỏi">{chatBusy ? <LoaderCircle size={15} className="spinning" /> : <Send size={15} />}</button>
            </form>
            <small className="assistant-privacy">Nội dung gửi tới Gemini để tạo câu trả lời; hội thoại không được lưu trong ứng dụng.</small>
          </div>
        ) : (
          <form className="assistant-vocabulary" onSubmit={generateVocabulary}>
            <p className="assistant-mode-help">Tạo 5 từ hoặc cụm từ phù hợp chủ đề, trình độ và bộ thẻ hiện tại. Bạn có thể sửa trước khi lưu.</p>
            <label>Chủ đề<input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Ví dụ: du lịch, công nghệ, môi trường" maxLength={160} /></label>
            <div className="assistant-select-row">
              <label>Ngôn ngữ<select value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Japanese</option><option>Korean</option><option>French</option><option>Chinese</option></select></label>
              <label>Trình độ<select value={level} onChange={(event) => setLevel(event.target.value)}><option value="beginner">Cơ bản</option><option value="intermediate">Trung cấp</option><option value="advanced">Nâng cao</option></select></label>
            </div>
            <button className="button button-soft assistant-generate-button" type="submit" disabled={!topic.trim() || vocabularyBusy}>
              {vocabularyBusy ? <LoaderCircle size={15} className="spinning" /> : <Sparkles size={15} />}
              {vocabularyBusy ? "Đang tạo từ vựng..." : "Tạo gợi ý từ vựng"}
            </button>
            {vocabularyError && <p className="assistant-error" role="alert">{vocabularyError}</p>}
            {drafts.length > 0 && <div className="assistant-drafts">
              <div className="drafts-heading"><strong>{drafts.length} thẻ nháp</strong><small>Kiểm tra nghĩa và ví dụ trước khi thêm.</small></div>
              <div className="assistant-draft-list">{drafts.map((card, index) => (
                <div className="assistant-draft-card" key={card.id}>
                  <span className="preview-number">{String(index + 1).padStart(2, "0")}</span>
                  <div className="assistant-draft-fields">
                    <input aria-label={`Từ vựng ${index + 1}`} value={card.question} onChange={(event) => updateDraft(card.id, "question", event.target.value)} maxLength={220} />
                    <input aria-label={`Nghĩa ${index + 1}`} value={card.answer} onChange={(event) => updateDraft(card.id, "answer", event.target.value)} maxLength={300} />
                    <textarea aria-label={`Ví dụ ${index + 1}`} value={card.explanation} onChange={(event) => updateDraft(card.id, "explanation", event.target.value)} rows="2" maxLength={500} />
                  </div>
                  <button type="button" className="icon-button tiny danger-icon" onClick={() => setDrafts((current) => current.filter((item) => item.id !== card.id))} aria-label={`Xóa gợi ý ${index + 1}`}><Trash2 size={14} /></button>
                </div>
              ))}</div>
            </div>}
            <div className="modal-actions assistant-actions">
              <button type="button" className="button button-ghost" onClick={onClose}>Đóng</button>
              <button type="button" className="button button-dark" disabled={!validDrafts.length} onClick={() => onAddCards(validDrafts.map(({ id, ...card }) => ({ ...card, question: card.question.trim(), answer: card.answer.trim(), explanation: card.explanation.trim() })))}>Duyệt & thêm vào bộ thẻ <ArrowRight size={15} /></button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
