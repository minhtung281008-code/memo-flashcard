import React, { useEffect, useMemo, useState } from "react";
import AssistantModal from "./AssistantModal.jsx";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Layers3,
  Lightbulb,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

const DB_NAME = "memo-flashcards";
const STORE_NAME = "workspace";

const starterDeck = {
  id: "starter-english",
  name: "Tiếng Anh giao tiếp",
  subject: "Ngoại ngữ",
  color: "mint",
  cards: [
    { id: "en-1", question: "accomplish", answer: "Hoàn thành, đạt được", explanation: "Thường dùng khi nói về việc hoàn thành mục tiêu hoặc nhiệm vụ." },
    { id: "en-2", question: "reliable", answer: "Đáng tin cậy", explanation: "A reliable person is someone you can trust." },
    { id: "en-3", question: "How have you been?", answer: "Dạo này bạn thế nào?", explanation: "Cách hỏi thăm thân mật khi đã lâu không gặp." },
    { id: "en-4", question: "Could you give me a hand?", answer: "Bạn có thể giúp mình một tay không?", explanation: "Cách nhờ giúp đỡ lịch sự, thân thiện." },
    { id: "en-5", question: "I’m looking forward to it.", answer: "Mình rất mong chờ điều đó.", explanation: "Dùng để diễn tả sự hào hứng về một việc sắp diễn ra." },
    { id: "en-6", question: "available", answer: "Có sẵn; rảnh", explanation: "Tùy ngữ cảnh, từ này có thể nói về đồ vật hoặc thời gian." },
  ],
};

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readWorkspace() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get("app");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db.close();
      resolve(request.result?.data ?? null);
    };
  });
}

async function writeWorkspace(data) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put({ id: "app", data });
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error ?? new Error("Không thể lưu dữ liệu."));
    };
  });
}

const makeId = () => crypto.randomUUID();

function App() {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState("");
  const [activeDeckId, setActiveDeckId] = useState(null);
  const [screen, setScreen] = useState("home");
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    readWorkspace()
      .then(async (saved) => {
        const initial = saved ?? { decks: [starterDeck], sessions: [] };
        if (!saved) await writeWorkspace(initial);
        if (active) {
          setWorkspace(initial);
          setActiveDeckId(initial.decks[0]?.id ?? null);
        }
      })
      .catch(() => {
        if (active) setSaveError("Không thể mở kho dữ liệu trên thiết bị này.");
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!workspace || loading) return;
    writeWorkspace(workspace).catch(() => setSaveError("Lưu dữ liệu thất bại. Vui lòng kiểm tra dung lượng trình duyệt."));
  }, [workspace, loading]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const activeDeck = workspace?.decks.find((deck) => deck.id === activeDeckId) ?? null;
  const totals = useMemo(() => ({
    cards: workspace?.decks.reduce((sum, deck) => sum + deck.cards.length, 0) ?? 0,
    sessions: workspace?.sessions.length ?? 0,
    wrong: workspace?.sessions.reduce((sum, session) => sum + session.wrongCardIds.length, 0) ?? 0,
  }), [workspace]);

  function updateDeck(updatedDeck) {
    setWorkspace((current) => ({
      ...current,
      decks: current.decks.map((deck) => deck.id === updatedDeck.id ? updatedDeck : deck),
    }));
  }

  function saveSession(deck, correctCardIds, wrongCardIds) {
    const session = {
      id: makeId(),
      deckId: deck.id,
      deckName: deck.name,
      date: new Date().toISOString(),
      correctCardIds,
      wrongCardIds,
      total: correctCardIds.length + wrongCardIds.length,
    };
    setWorkspace((current) => ({ ...current, sessions: [session, ...current.sessions] }));
    setToast("Đã lưu kết quả ôn tập.");
    setScreen("results");
  }

  function openDeck(deckId) {
    setActiveDeckId(deckId);
    setScreen("deck");
  }

  if (loading) return <div className="loading-screen"><div className="brand-mark">m</div><span>Đang chuẩn bị góc học tập...</span></div>;
  if (!workspace) return <div className="loading-screen"><div className="error-card">{saveError || "Không thể tải dữ liệu."} Hãy thử mở ứng dụng bằng trình duyệt hiện đại.</div></div>;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setScreen("home")} aria-label="Về trang chủ">
          <span className="brand-mark">m</span><span>memo<span className="brand-dot">.</span></span>
        </button>
        <div className="sidebar-label">KHÔNG GIAN HỌC</div>
        <nav className="nav-list">
          <button className={`nav-item ${screen === "home" ? "selected" : ""}`} onClick={() => setScreen("home")}><Layers3 size={18} /> Tổng quan</button>
          <button className={`nav-item ${screen === "results" ? "selected" : ""}`} onClick={() => setScreen("results")}><ListChecks size={18} /> Lịch sử ôn tập</button>
        </nav>
        <div className="sidebar-section-heading">
          <span>BỘ THẺ CỦA BẠN</span>
          <button className="icon-button small" onClick={() => setModal({ type: "deck" })} aria-label="Tạo bộ thẻ"><Plus size={16} /></button>
        </div>
        <div className="deck-nav-list">
          {workspace.decks.map((deck) => (
            <button key={deck.id} className={`deck-nav-item ${activeDeckId === deck.id && screen === "deck" ? "selected" : ""}`} onClick={() => openDeck(deck.id)}>
              <span className={`deck-mini-icon ${deck.color || "mint"}`}><BookOpen size={15} /></span>
              <span className="deck-nav-copy"><strong>{deck.name}</strong><small>{deck.cards.length} thẻ</small></span>
              <ChevronRight className="deck-chevron" size={15} />
            </button>
          ))}
          {workspace.decks.length === 0 && <p className="sidebar-empty">Tạo bộ thẻ đầu tiên nhé.</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="study-tip"><div className="tip-icon"><Lightbulb size={17} /></div><strong>Mẹo nhỏ</strong><p>Ôn tập mỗi ngày một chút giúp kiến thức ở lại lâu hơn.</p></div>
          <div className="profile"><div className="avatar">A</div><div><strong>Người học</strong><small>Góc học tập cá nhân</small></div><ChevronDown size={16} /></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Không gian học</span><ChevronRight size={14} /><strong>{screen === "home" ? "Tổng quan" : screen === "results" ? "Lịch sử ôn tập" : activeDeck?.name ?? "Bộ thẻ"}</strong></div>
          <div className="topbar-right"><span className="local-save"><span className="status-dot" /> Đã lưu trên thiết bị</span><button className="avatar top-avatar" aria-label="Tài khoản">A</button></div>
        </header>
        {saveError && <div className="save-warning" role="alert">{saveError}<button onClick={() => setSaveError("")} aria-label="Đóng"><X size={15} /></button></div>}
        {screen === "home" && <HomeScreen
          workspace={workspace} totals={totals} onOpenDeck={openDeck}
          onCreate={() => setModal({ type: "deck" })}
          onGenerate={() => setModal({ type: "generate", deckId: activeDeckId })}
          onResults={() => setScreen("results")}
        />}
        {screen === "deck" && activeDeck && <DeckScreen
          deck={activeDeck} sessions={workspace.sessions.filter((session) => session.deckId === activeDeck.id)}
          onBack={() => setScreen("home")} onEdit={() => setModal({ type: "edit", deck: activeDeck })}
          onStudy={() => setScreen("study")} onQuiz={() => setScreen("quiz")}
          onReview={() => setScreen("review")} onGenerate={() => setModal({ type: "generate", deckId: activeDeck.id })}
          onOpenAssistant={() => setModal({ type: "ai", deck: activeDeck })}
          onDelete={() => {
            if (!window.confirm(`Xóa bộ thẻ “${activeDeck.name}”? Thao tác này không thể hoàn tác.`)) return;
            const decks = workspace.decks.filter((deck) => deck.id !== activeDeck.id);
            setWorkspace({ ...workspace, decks });
            setActiveDeckId(decks[0]?.id ?? null);
            setScreen("home");
          }}
        />}
        {screen === "study" && activeDeck && <StudyScreen deck={activeDeck} onBack={() => setScreen("deck")} onStartQuiz={() => setScreen("quiz")} />}
        {screen === "quiz" && activeDeck && <QuizScreen deck={activeDeck} onBack={() => setScreen("deck")} onFinish={(correct, wrong) => saveSession(activeDeck, correct, wrong)} />}
        {screen === "review" && activeDeck && <ReviewScreen deck={activeDeck} sessions={workspace.sessions} onBack={() => setScreen("deck")} onStartQuiz={(ids) => setScreen({ type: "reviewQuiz", cardIds: ids })} />}
        {typeof screen === "object" && screen.type === "reviewQuiz" && activeDeck && <QuizScreen key={`review-${screen.cardIds.join("-")}`} deck={activeDeck} cardIds={screen.cardIds} onBack={() => setScreen("review")} onFinish={(correct, wrong) => saveSession(activeDeck, correct, wrong)} />}
        {screen === "results" && <ResultsScreen sessions={workspace.sessions} decks={workspace.decks} onOpenDeck={openDeck} onReview={(deckId) => { setActiveDeckId(deckId); setScreen("review"); }} />}
      </main>
      {modal?.type === "ai" ? <AssistantModal
        key={modal.deck.id}
        deck={modal.deck}
        onClose={() => setModal(null)}
        onAddCards={(cards) => {
          setWorkspace((current) => ({
            ...current,
            decks: current.decks.map((deck) => deck.id === modal.deck.id
              ? { ...deck, cards: [...deck.cards, ...cards] }
              : deck),
          }));
          setModal(null);
          setToast(`Đã thêm ${cards.length} thẻ từ vựng vào bộ thẻ.`);
        }}
      /> : modal && <Modal
        modal={modal} decks={workspace.decks} onClose={() => setModal(null)}
        onSaveDeck={(deck) => {
          setWorkspace((current) => ({ ...current, decks: [...current.decks, deck] }));
          setActiveDeckId(deck.id);
          setModal(null);
          setScreen("deck");
          setToast("Đã tạo bộ thẻ mới.");
        }}
        onUpdateDeck={(deck) => { updateDeck(deck); setModal(null); setToast("Đã cập nhật bộ thẻ."); }}
        onAddCards={(deckId, cards) => {
          const deck = workspace.decks.find((item) => item.id === deckId);
          if (deck) updateDeck({ ...deck, cards: [...deck.cards, ...cards] });
          setModal(null);
          setToast(`Đã thêm ${cards.length} thẻ vào bộ thẻ.`);
        }}
      />}
      {toast && <div className="toast"><Check size={16} />{toast}</div>}
    </div>
  );
}

function HomeScreen({ workspace, totals, onOpenDeck, onCreate, onGenerate, onResults }) {
  const recent = workspace.sessions[0];
  return (
    <div className="page home-page">
      <div className="welcome-row">
        <div><div className="eyebrow"><span className="sparkle">✳</span> THỨ HAI, NGÀY MỚI</div><h1>Học một chút,<br /><span>tiến xa hơn.</span></h1><p className="welcome-subtitle">Mỗi lần ôn tập là một bước gần hơn đến mục tiêu của bạn.</p></div>
        <div className="hero-illustration" aria-hidden="true"><div className="hero-sun" /><div className="hero-book book-back" /><div className="hero-book book-front"><span>memo</span><i>✳</i></div><div className="hero-spark spark-one">✦</div><div className="hero-spark spark-two">✳</div><div className="hero-orbit" /></div>
      </div>
      <div className="stats-grid">
        <StatCard icon={<Layers3 size={19} />} label="Bộ thẻ của bạn" value={workspace.decks.length} suffix="bộ thẻ" tint="lavender" />
        <StatCard icon={<BookOpen size={19} />} label="Thẻ ghi nhớ" value={totals.cards} suffix="thẻ cần nhớ" tint="peach" />
        <StatCard icon={<Clock3 size={19} />} label="Lần ôn tập" value={totals.sessions} suffix="lần đã học" tint="blue" />
      </div>
      <section className="section-block">
        <div className="section-title-row"><div><div className="eyebrow">BẮT ĐẦU HỌC</div><h2>Bộ thẻ của bạn <span className="count-pill">{workspace.decks.length}</span></h2></div><button className="text-button" onClick={onCreate}><Plus size={16} /> Tạo bộ thẻ</button></div>
        <div className="deck-grid">
          {workspace.decks.map((deck, index) => <DeckCard key={deck.id} deck={deck} index={index} onClick={() => onOpenDeck(deck.id)} />)}
          <button className="create-card" onClick={onCreate}><span className="create-plus"><Plus size={20} /></span><strong>Tạo bộ thẻ mới</strong><span>Bắt đầu với chủ đề bạn đang học</span></button>
          {workspace.decks.length === 0 && <div className="empty-state"><BookOpen size={24} /><strong>Chưa có bộ thẻ nào</strong><span>Tạo bộ thẻ đầu tiên để bắt đầu ôn tập.</span></div>}
        </div>
      </section>
      <section className="bottom-grid">
        <div className="quick-start-panel"><div className="panel-copy"><div className="eyebrow">HỌC LINH HOẠT</div><h3>Một bài học nhỏ<br />mỗi ngày.</h3><p>Lật thẻ để ghi nhớ hoặc thử sức với bài quiz ngắn.</p><button className="button button-dark" onClick={() => workspace.decks[0] ? onOpenDeck(workspace.decks[0].id) : onCreate()}>{workspace.decks.length ? "Chọn bộ thẻ" : "Tạo bộ thẻ"}<ArrowRight size={16} /></button></div><div className="quick-art"><div className="quick-circle">✦</div><div className="quick-card qcard-back" /><div className="quick-card qcard-front"><span>01</span><i>?</i></div></div></div>
        <div className="recent-panel"><div className="panel-heading"><div><div className="eyebrow">TIẾN ĐỘ CỦA BẠN</div><h3>Tiếp tục hành trình</h3></div><button className="icon-button" onClick={onResults} aria-label="Xem lịch sử"><ArrowRight size={17} /></button></div>{recent ? <button className="recent-session" onClick={onResults}><span className="recent-icon"><Clock3 size={18} /></span><span className="recent-copy"><strong>{recent.deckName}</strong><small>{formatDate(recent.date)} · {recent.total} câu</small></span><span className="recent-score">{recent.total ? Math.round((recent.correctCardIds.length / recent.total) * 100) : 0}%</span></button> : <div className="recent-empty"><span className="empty-check"><Check size={18} /></span><span><strong>Hành trình bắt đầu từ đây</strong><small>Hoàn thành bài ôn tập đầu tiên của bạn.</small></span></div>}<button className="review-link" onClick={onGenerate}><Sparkles size={15} /> Tạo thẻ từ nội dung bài học <ArrowRight size={14} /></button></div>
      </section>
      <div className="home-footnote"><span><span className="status-dot" /> Dữ liệu được lưu riêng trên thiết bị của bạn</span><button onClick={onResults}>Xem báo cáo ôn tập <ArrowRight size={14} /></button></div>
    </div>
  );
}

function StatCard({ icon, label, value, suffix, tint }) {
  return <div className="stat-card"><div className={`stat-icon ${tint}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}<span>{suffix}</span></div><div className="stat-line"><i style={{ width: `${Math.min(100, 25 + value * 7)}%` }} /></div></div>;
}

function DeckCard({ deck, index, onClick }) {
  const shades = ["mint", "lavender", "peach", "blue"];
  return <button className={`deck-card ${shades[index % shades.length]}`} onClick={onClick}><div className="deck-card-top"><span className="deck-subject">{deck.subject || "Chưa phân loại"}</span><span className="deck-card-icon"><BookOpen size={19} /></span></div><strong className="deck-card-name">{deck.name}</strong><div className="deck-card-footer"><span>{deck.cards.length} thẻ</span><span className="deck-open">Mở bộ thẻ <ArrowRight size={14} /></span></div><div className="deck-decoration deco-a" /><div className="deck-decoration deco-b" /></button>;
}

function DeckScreen({ deck, sessions, onBack, onEdit, onStudy, onQuiz, onReview, onGenerate, onOpenAssistant, onDelete }) {
  const lastSession = sessions[0];
  return <div className="page subpage">
    <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Tất cả bộ thẻ</button>
    <div className="deck-detail-header"><div><div className="eyebrow">{deck.subject || "BỘ THẺ ÔN TẬP"}</div><h1>{deck.name}</h1><p>{deck.cards.length} thẻ ghi nhớ · Cập nhật nội dung bất cứ lúc nào</p></div><div className="header-actions"><button className="button button-outline" onClick={onEdit}>Chỉnh sửa</button><button className="icon-button danger-icon" onClick={onDelete} aria-label="Xóa bộ thẻ"><Trash2 size={17} /></button></div></div>
    <div className="study-actions"><button className="study-action primary-action" onClick={onStudy}><span className="action-icon"><RotateCcw size={20} /></span><span><strong>Lật thẻ</strong><small>Ôn tập theo nhịp độ của bạn</small></span><ArrowRight size={18} /></button><button className="study-action quiz-action" onClick={onQuiz} disabled={deck.cards.length < 2}><span className="action-icon"><CircleHelp size={21} /></span><span><strong>Làm quiz</strong><small>Kiểm tra kiến thức nhanh</small></span><ArrowRight size={18} /></button><button className="study-action review-action" onClick={onReview}><span className="action-icon"><RotateCcw size={20} /></span><span><strong>Ôn câu sai</strong><small>Nhớ lâu hơn qua luyện tập</small></span><ArrowRight size={18} /></button></div>
    <button className="assistant-launch-card" onClick={onOpenAssistant}><span className="assistant-launch-icon"><Sparkles size={19} /></span><span><strong>Trợ lý AI học tập</strong><small>Hỏi đáp theo bộ thẻ hoặc tạo từ vựng theo chủ đề</small></span><ArrowRight size={17} /></button>
    <div className="detail-columns"><section className="content-panel card-list-panel"><div className="panel-heading"><div><div className="eyebrow">NỘI DUNG</div><h3>Thẻ ghi nhớ <span className="count-pill">{deck.cards.length}</span></h3></div><button className="text-button" onClick={onEdit}><Plus size={16} /> Thêm thẻ</button></div><div className="preview-list">{deck.cards.slice(0, 5).map((card, index) => <div className="preview-card" key={card.id}><span className="preview-number">{String(index + 1).padStart(2, "0")}</span><div><strong>{card.question}</strong><small>{card.answer}</small></div><ChevronRight size={16} /></div>)}{deck.cards.length > 5 && <div className="more-cards">và {deck.cards.length - 5} thẻ khác</div>}{deck.cards.length === 0 && <div className="empty-state compact">Bộ thẻ chưa có nội dung. Hãy thêm thẻ đầu tiên.</div>}</div></section>
      <aside className="content-panel progress-panel"><div className="eyebrow">TIẾN ĐỘ GẦN ĐÂY</div><h3>Học đều mỗi ngày</h3>{lastSession ? <><div className="progress-ring" style={{ "--progress": `${lastSession.total ? Math.round(lastSession.correctCardIds.length / lastSession.total * 100) : 0}%` }}><div><strong>{lastSession.total ? Math.round(lastSession.correctCardIds.length / lastSession.total * 100) : 0}%</strong><small>chính xác</small></div></div><p className="progress-date">Lần gần nhất · {formatDate(lastSession.date)}</p><button className="button button-soft full-button" onClick={onReview}>Ôn lại câu sai <ArrowRight size={15} /></button></> : <><div className="progress-placeholder"><BookOpen size={26} /></div><p className="progress-empty">Bạn chưa có kết quả nào. Sẵn sàng cho lượt học đầu tiên?</p><button className="button button-soft full-button" onClick={onQuiz}>Bắt đầu quiz <ArrowRight size={15} /></button></>}<button className="text-button generate-inline" onClick={onGenerate}><Sparkles size={15} /> Tạo thẻ từ bài học</button></aside></div>
  </div>;
}

function StudyScreen({ deck, onBack, onStartQuiz }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = deck.cards[index];
  if (!card) return <div className="page subpage"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Quay lại bộ thẻ</button><div className="empty-state"><BookOpen size={28} /><strong>Chưa có thẻ để ôn tập</strong><span>Thêm nội dung vào bộ thẻ trước nhé.</span></div></div>;
  function move(amount) {
    setIndex((current) => (current + amount + deck.cards.length) % deck.cards.length);
    setFlipped(false);
  }
  return <div className="page study-page"><div className="study-topline"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Thoát ôn tập</button><span className="study-deck-name">{deck.name}</span><button className="button button-soft compact-button" onClick={onStartQuiz}>Chuyển sang quiz <ArrowRight size={15} /></button></div><div className="study-progress"><span>THẺ {String(index + 1).padStart(2, "0")} <i>/ {String(deck.cards.length).padStart(2, "0")}</i></span><div><i style={{ width: `${((index + 1) / deck.cards.length) * 100}%` }} /></div><span>{Math.round(((index + 1) / deck.cards.length) * 100)}%</span></div><div className="study-center"><div className="eyebrow">{flipped ? "ĐÁP ÁN" : "MẶT TRƯỚC"}</div><button className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(!flipped)} aria-label="Lật thẻ"><span className="flashcard-corner">MEMO / {String(index + 1).padStart(2, "0")}</span><span className="flashcard-content"><strong>{flipped ? card.answer : card.question}</strong>{flipped && card.explanation && <small>{card.explanation}</small>}</span><span className="flip-hint"><RotateCcw size={15} /> Nhấn để lật thẻ</span><span className="flashcard-spark">✳</span></button><div className="study-controls"><button className="round-control" onClick={() => move(-1)} aria-label="Thẻ trước"><ChevronLeft size={20} /></button><span>{index + 1} <i>/</i> {deck.cards.length}</span><button className="round-control next-control" onClick={() => move(1)} aria-label="Thẻ tiếp theo"><ChevronRight size={20} /></button></div><p className="study-helper">Thử nhớ câu trả lời trước khi lật thẻ nhé.</p></div></div>;
}

function QuizScreen({ deck, cardIds, onBack, onFinish }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [answers, setAnswers] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const quizCards = cardIds ? deck.cards.filter((item) => cardIds.includes(item.id)) : deck.cards;
  const card = quizCards[index];
  const options = useMemo(() => {
    if (!card) return [];
    const others = deck.cards.filter((item) => item.id !== card.id);
    const shuffled = [...others].sort((a, b) => hash(card.id + a.id) - hash(card.id + b.id));
    return [card.answer, ...shuffled.slice(0, 3).map((item) => item.answer)].sort((a, b) => hash(card.id + a) - hash(card.id + b));
  }, [card, deck.cards]);
  if (!quizCards.length) return <div className="page subpage"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Quay lại</button><div className="empty-state"><CircleHelp size={28} /><strong>Chưa có thẻ để làm quiz</strong></div></div>;
  function choose(option) {
    if (submitted) return;
    setSelected(option);
    setSubmitted(true);
  }
  function next() {
    const nextAnswers = [...answers, { id: card.id, correct: selected === card.answer }];
    if (index + 1 >= quizCards.length) {
      onFinish(nextAnswers.filter((answer) => answer.correct).map((answer) => answer.id), nextAnswers.filter((answer) => !answer.correct).map((answer) => answer.id));
      return;
    }
    setAnswers(nextAnswers);
    setIndex(index + 1);
    setSelected("");
    setSubmitted(false);
  }
  return <div className="page quiz-page"><div className="study-topline"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Thoát quiz</button><span className="study-deck-name">{deck.name}</span><span className="quiz-progress-copy">{index + 1} / {quizCards.length}</span></div><div className="quiz-progress"><i style={{ width: `${((index + 1) / quizCards.length) * 100}%` }} /></div><div className="quiz-content"><div className="eyebrow">CÂU HỎI {String(index + 1).padStart(2, "0")}</div><h1>{card.question}</h1><p>Chọn đáp án đúng nhất mà bạn nhớ được.</p><div className="option-list">{options.map((option, optionIndex) => {const correct = option === card.answer; const isSelected = selected === option; return <button key={option} className={`quiz-option ${submitted && correct ? "correct" : ""} ${submitted && isSelected && !correct ? "incorrect" : ""}`} onClick={() => choose(option)}><span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span>{submitted && correct && <Check size={17} />}{submitted && isSelected && !correct && <X size={17} />}</button>;})}</div>{submitted && <div className={`answer-feedback ${selected === card.answer ? "is-correct" : "is-wrong"}`}><strong>{selected === card.answer ? "Chính xác!" : "Chưa đúng rồi."}</strong>{card.explanation && <span>{card.explanation}</span>}</div>}<button className="button button-dark quiz-next" disabled={!submitted} onClick={next}>{index + 1 === quizCards.length ? "Xem kết quả" : "Câu tiếp theo"} <ArrowRight size={16} /></button></div></div>;
}

function ReviewScreen({ deck, sessions, onBack, onStartQuiz }) {
  const unresolvedIds = new Set();
  [...sessions].reverse().forEach((session) => {
    session.wrongCardIds.forEach((id) => unresolvedIds.add(id));
    session.correctCardIds.forEach((id) => unresolvedIds.delete(id));
  });
  const wrongCards = deck.cards.filter((card) => unresolvedIds.has(card.id));
  return <div className="page subpage"><button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Quay lại bộ thẻ</button><div className="review-header"><div className="eyebrow">LUYỆN TẬP CÓ TRỌNG TÂM</div><h1>Ôn lại câu sai<span>.</span></h1><p>Những thẻ bạn từng trả lời chưa đúng sẽ được gom lại ở đây.</p></div>{wrongCards.length ? <><div className="review-summary"><span className="review-summary-icon"><RotateCcw size={19} /></span><span><strong>{wrongCards.length} thẻ cần ôn thêm</strong><small>Trả lời đúng trong lượt quiz tiếp theo để luyện tập lại nhé.</small></span><button className="button button-dark" onClick={() => onStartQuiz(wrongCards.map((card) => card.id))}>Bắt đầu ôn <ArrowRight size={15} /></button></div><div className="content-panel review-list">{wrongCards.map((card, index) => <div className="preview-card" key={card.id}><span className="preview-number">{String(index + 1).padStart(2, "0")}</span><div><strong>{card.question}</strong><small>{card.answer}</small></div><span className="wrong-tag">Cần ôn lại</span></div>)}</div></> : <div className="empty-state review-empty"><span className="success-illustration"><Check size={25} /></span><strong>Chưa có câu trả lời sai</strong><span>Tuyệt vời! Làm quiz để theo dõi những kiến thức cần ôn thêm nhé.</span><button className="button button-dark" onClick={onBack}>Quay lại bộ thẻ</button></div>}</div>;
}

function ResultsScreen({ sessions, decks, onOpenDeck, onReview }) {
  const allQuestions = sessions.reduce((sum, session) => sum + session.total, 0);
  const allCorrect = sessions.reduce((sum, session) => sum + session.correctCardIds.length, 0);
  return <div className="page subpage results-page"><div className="eyebrow">BÁO CÁO HỌC TẬP</div><h1>Lịch sử ôn tập<span>.</span></h1><p className="results-intro">Theo dõi tiến độ và quay lại những phần cần luyện thêm.</p><div className="result-stats"><StatCard icon={<Clock3 size={18} />} label="Lần ôn tập" value={sessions.length} suffix="lần" tint="lavender" /><StatCard icon={<ListChecks size={18} />} label="Câu đã trả lời" value={allQuestions} suffix="câu" tint="peach" /><StatCard icon={<Check size={18} />} label="Tỷ lệ chính xác" value={allQuestions ? `${Math.round(allCorrect / allQuestions * 100)}%` : "—"} suffix="trung bình" tint="blue" /></div>{sessions.length ? <div className="content-panel history-panel"><div className="panel-heading"><div><div className="eyebrow">GẦN ĐÂY</div><h3>Các lượt ôn tập</h3></div></div><div className="history-list">{sessions.map((session) => {const score = session.total ? Math.round(session.correctCardIds.length / session.total * 100) : 0; const deckExists = decks.some((deck) => deck.id === session.deckId); return <div className="history-row" key={session.id}><span className="history-date"><Clock3 size={17} /></span><div className="history-copy"><strong>{session.deckName}</strong><small>{formatDate(session.date)} · {session.total} câu hỏi</small></div><div className="history-score"><strong>{score}%</strong><small>{session.correctCardIds.length}/{session.total} đúng</small></div>{session.wrongCardIds.length > 0 && <button className="review-link" onClick={() => onReview(session.deckId)}>Ôn {session.wrongCardIds.length} câu sai</button>}{session.wrongCardIds.length === 0 && deckExists && <button className="icon-button" onClick={() => onOpenDeck(session.deckId)} aria-label="Mở bộ thẻ"><ArrowRight size={17} /></button>}</div>;})}</div></div> : <div className="empty-state history-empty"><span className="empty-check"><Clock3 size={19} /></span><strong>Chưa có dữ liệu ôn tập</strong><span>Hoàn thành quiz để xem báo cáo của bạn tại đây.</span><button className="button button-dark" onClick={() => decks[0] && onOpenDeck(decks[0].id)}>Chọn bộ thẻ</button></div>}</div>;
}

function Modal({ modal, decks, onClose, onSaveDeck, onUpdateDeck, onAddCards }) {
  const [name, setName] = useState(modal.deck?.name ?? "");
  const [subject, setSubject] = useState(modal.deck?.subject ?? "");
  const [cards, setCards] = useState(modal.deck?.cards ?? []);
  const [lesson, setLesson] = useState("");
  const [drafts, setDrafts] = useState([]);
  const [targetDeckId, setTargetDeckId] = useState(modal.deckId ?? decks[0]?.id ?? "");
  const [error, setError] = useState("");

  function addBlankCard() {
    setCards((current) => [...current, { id: makeId(), question: "", answer: "", explanation: "" }]);
  }
  function updateCard(id, key, value) {
    setCards((current) => current.map((card) => card.id === id ? { ...card, [key]: value } : card));
  }
  function submitDeck(event) {
    event.preventDefault();
    const validCards = cards.filter((card) => card.question.trim() && card.answer.trim()).map((card) => ({ ...card, question: card.question.trim(), answer: card.answer.trim(), explanation: card.explanation.trim() }));
    if (!name.trim()) return setError("Hãy nhập tên bộ thẻ.");
    if (validCards.length !== cards.length) return setError("Mỗi thẻ cần có cả câu hỏi và đáp án.");
    if (modal.type === "deck") {
      onSaveDeck({ id: makeId(), name: name.trim(), subject: subject.trim() || "Chưa phân loại", color: ["mint", "lavender", "peach", "blue"][decks.length % 4], cards: validCards });
      return;
    }
    onUpdateDeck({ ...modal.deck, name: name.trim(), subject: subject.trim() || "Chưa phân loại", cards: validCards });
  }
  function createDrafts() {
    const lines = lesson.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const parsed = lines.map((line) => {
      const match = line.match(/^(.+?)\s*(?::|：|—|–|\s-\s)\s*(.+)$/);
      if (!match) return null;
      return { id: makeId(), question: match[1].trim(), answer: match[2].trim(), explanation: "" };
    }).filter(Boolean);
    setDrafts(parsed);
    setError(parsed.length ? "" : "Chưa tìm thấy cặp nội dung. Mỗi dòng nên có dạng “Câu hỏi: Đáp án”.");
  }
  function updateDraft(id, key, value) {
    setDrafts((current) => current.map((draft) => draft.id === id ? { ...draft, [key]: value } : draft));
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className={`modal-card ${modal.type === "edit" ? "editor-modal" : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div className="modal-header"><div><div className="eyebrow">{modal.type === "generate" ? "TRỢ LÝ TẠO THẺ" : modal.type === "edit" ? "CHỈNH SỬA NỘI DUNG" : "BẮT ĐẦU HỌC"}</div><h2 id="modal-title">{modal.type === "generate" ? "Tạo bản nháp từ bài học" : modal.type === "edit" ? "Chỉnh sửa bộ thẻ" : "Tạo bộ thẻ mới"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Đóng"><X size={18} /></button></div>
    {modal.type !== "generate" ? <form onSubmit={submitDeck} className="modal-form"><label>Tên bộ thẻ<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Sinh học tế bào" maxLength={70} /></label><label>Môn học hoặc chủ đề<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Ví dụ: Sinh học" maxLength={40} /></label><div className="editor-section-head"><div><strong>Thẻ ghi nhớ</strong><span>Viết câu hỏi và đáp án ngắn gọn</span></div><button type="button" className="button button-outline small-button" onClick={addBlankCard}><Plus size={15} /> Thêm thẻ</button></div><div className="editor-cards">{cards.map((card, index) => <div className="editor-card" key={card.id}><div className="editor-card-title"><span>THẺ {String(index + 1).padStart(2, "0")}</span><button type="button" className="icon-button tiny danger-icon" onClick={() => setCards((current) => current.filter((item) => item.id !== card.id))} aria-label="Xóa thẻ"><Trash2 size={15} /></button></div><div className="editor-fields"><label>Câu hỏi<textarea value={card.question} onChange={(event) => updateCard(card.id, "question", event.target.value)} placeholder="Mặt trước của thẻ" rows="2" maxLength={220} /></label><label>Đáp án<textarea value={card.answer} onChange={(event) => updateCard(card.id, "answer", event.target.value)} placeholder="Mặt sau của thẻ" rows="2" maxLength={300} /></label></div><label className="explanation-field">Giải thích (không bắt buộc)<input value={card.explanation || ""} onChange={(event) => updateCard(card.id, "explanation", event.target.value)} placeholder="Thêm gợi ý để dễ ghi nhớ" maxLength={300} /></label></div>)}{!cards.length && <div className="editor-empty">Chưa có thẻ. Bạn có thể lưu bộ thẻ trước rồi thêm sau.</div>}</div>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose}>Hủy</button><button className="button button-dark" type="submit">{modal.type === "edit" ? "Lưu thay đổi" : "Tạo bộ thẻ"} <ArrowRight size={15} /></button></div></form> :
      <div className="generate-form"><div className="ai-notice"><Sparkles size={17} /><span><strong>Bản demo tạo nháp cục bộ</strong><small>Chưa kết nối dịch vụ AI. Nhập nội dung theo cặp “Câu hỏi: Đáp án”, mỗi cặp trên một dòng.</small></span></div><label>Nội dung bài học<textarea value={lesson} onChange={(event) => setLesson(event.target.value)} placeholder={"Ví dụ:\nQuang hợp là gì: Quá trình thực vật chuyển ánh sáng thành năng lượng hóa học\nLục lạp có chức năng gì: Nơi diễn ra quá trình quang hợp"} rows="6" /></label><button className="button button-soft generate-button" onClick={createDrafts}><Sparkles size={16} /> Tạo bản nháp có thể chỉnh sửa</button>{drafts.length > 0 && <><div className="drafts-heading"><strong>{drafts.length} bản nháp</strong><small>Kiểm tra và chỉnh sửa trước khi thêm vào bộ thẻ.</small></div><label>Thêm vào bộ thẻ<select value={targetDeckId} onChange={(event) => setTargetDeckId(event.target.value)}>{decks.map((deck) => <option value={deck.id} key={deck.id}>{deck.name}</option>)}</select></label><div className="draft-list">{drafts.map((draft, index) => <div className="draft-item" key={draft.id}><span className="preview-number">{String(index + 1).padStart(2, "0")}</span><div className="draft-inputs"><input value={draft.question} aria-label="Câu hỏi bản nháp" onChange={(event) => updateDraft(draft.id, "question", event.target.value)} /><input value={draft.answer} aria-label="Đáp án bản nháp" onChange={(event) => updateDraft(draft.id, "answer", event.target.value)} /></div></div>)}</div></>}{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button className="button button-ghost" onClick={onClose}>Đóng</button><button className="button button-dark" disabled={!drafts.length || !targetDeckId} onClick={() => {const valid = drafts.filter((draft) => draft.question.trim() && draft.answer.trim());if (!valid.length) return setError("Hãy giữ lại ít nhất một bản nháp có đủ câu hỏi và đáp án.");onAddCards(targetDeckId, valid);}}>Kiểm tra & thêm thẻ <ArrowRight size={15} /></button></div></div>}
  </section></div>;
}

function hash(value) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) result = ((result << 5) - result + value.charCodeAt(index)) | 0;
  return Math.abs(result);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export default App;
