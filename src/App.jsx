import React, { useEffect, useMemo, useRef, useState } from "react";
import AssistantModal from "./AssistantModal.jsx";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookmarkCheck,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardPaste,
  Clock3,
  Edit3,
  FileText,
  Flame,
  FlipHorizontal2,
  Globe,
  Hand,
  Languages,
  Layers,
  LayoutDashboard,
  Lightbulb,
  LoaderCircle,
  MessageCircle,
  Pencil,
  Plane,
  Play,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Star,
  Timer,
  Trash2,
  User,
  Volume2,
  X,
  XCircle,
  Zap,
} from "lucide-react";

const DB_NAME = "memo-flashcards";
const STORE_NAME = "workspace";

const starterDecks = [
  {
    id: "starter-english",
    name: "Tiếng Anh giao tiếp",
    subject: "Giao tiếp",
    color: "primary",
    cards: [
      { id: "en-1", question: "accomplish", answer: "Hoàn thành, đạt được", explanation: "/əˈkʌm.plɪʃ/ (v) — She accomplished her goal ahead of schedule. (Cô ấy đã hoàn thành mục tiêu trước thời hạn.)" },
      { id: "en-2", question: "reliable", answer: "Đáng tin cậy", explanation: "/rɪˈlaɪ.ə.bəl/ (adj) — A reliable colleague is someone you can always count on. (Đồng nghiệp đáng tin cậy là người bạn luôn có thể trông cậy.)" },
      { id: "en-3", question: "How have you been?", answer: "Dạo này bạn thế nào?", explanation: "(phrase) — Cách hỏi thăm thân mật khi đã lâu không gặp ai đó." },
      { id: "en-4", question: "Could you give me a hand?", answer: "Bạn có thể giúp mình một tay không?", explanation: "(phrase) — Cách nhờ giúp đỡ lịch sự và tự nhiên trong giao tiếp hằng ngày." },
      { id: "en-5", question: "I'm looking forward to it.", answer: "Mình rất mong chờ điều đó.", explanation: "(phrase) — Dùng để thể hiện sự hào hứng về một sự kiện sắp tới." },
      { id: "en-6", question: "available", answer: "Có sẵn; rảnh", explanation: "/əˈveɪ.lə.bəl/ (adj) — Are you available for a quick call this afternoon? (Chiều nay bạn có rảnh gọi nhanh một cuộc không?)" },
    ],
  },
];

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

function speakEnglish(text) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

function MemoraLogoSvg({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="13" height="15" rx="3" fill="rgba(255,255,255,0.32)" />
      <rect x="7" y="3" width="14" height="16" rx="3.2" fill="#ffffff" />
      <path d="M10.5 8.5H17.5M10.5 12H15.5" stroke="#3525cd" strokeWidth="2" strokeLinecap="round" />
      <circle cx="17" cy="15" r="1.4" fill="#712ae2" />
    </svg>
  );
}

function deckTone(deck, index) {
  const map = { primary: "primary", secondary: "secondary", tertiary: "tertiary", mint: "primary", lavender: "secondary", peach: "tertiary", blue: "primary" };
  if (deck?.color && map[deck.color]) return map[deck.color];
  return ["primary", "secondary", "tertiary"][index % 3];
}

function DeckIconSvg({ subject, index }) {
  const lower = (subject || "").toLowerCase();
  if (lower.includes("công sở") || lower.includes("phỏng vấn") || lower.includes("business")) return <Briefcase size={20} />;
  if (lower.includes("du lịch") || lower.includes("travel")) return <Plane size={20} />;
  if (lower.includes("giao tiếp") || lower.includes("ngoại ngữ") || lower.includes("tiếng anh") || lower.includes("ielts")) return <Languages size={20} />;
  if (index % 3 === 1) return <Globe size={20} />;
  return <BookOpen size={20} />;
}

function computeUnresolvedWrongCards(decks, sessions) {
  const unresolved = new Map();
  [...sessions].reverse().forEach((session) => {
    const detailMap = new Map((session.wrongDetails || []).map((item) => [item.cardId, item.chosen]));
    (session.wrongCardIds || []).forEach((cardId) => {
      unresolved.set(cardId, {
        cardId,
        deckId: session.deckId,
        chosen: detailMap.get(cardId) || "",
      });
    });
    (session.correctCardIds || []).forEach((cardId) => {
      unresolved.delete(cardId);
    });
  });

  const items = [];
  decks.forEach((deck) => {
    deck.cards.forEach((card) => {
      const entry = unresolved.get(card.id);
      if (entry) {
        items.push({ card, deck, chosen: entry.chosen });
      }
    });
  });
  return items;
}

function computeStreakDays(sessions) {
  if (!sessions.length) return 1;
  const uniqueDays = new Set(sessions.map((s) => new Date(s.date).toISOString().slice(0, 10)));
  return Math.max(1, uniqueDays.size);
}

function formatTimer(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

function hash(value) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) result = ((result << 5) - result + value.charCodeAt(index)) | 0;
  return Math.abs(result);
}

async function postAiJson(url, payload) {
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
        const initial = saved ?? { decks: starterDecks, sessions: [] };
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

  const activeDeck = workspace?.decks.find((deck) => deck.id === activeDeckId) ?? workspace?.decks[0] ?? null;

  const wrongItems = useMemo(
    () => (workspace ? computeUnresolvedWrongCards(workspace.decks, workspace.sessions) : []),
    [workspace],
  );

  const metrics = useMemo(() => {
    if (!workspace) return { totalCards: 0, accuracy: 0, streak: 1 };
    const totalCards = workspace.decks.reduce((sum, deck) => sum + deck.cards.length, 0);
    const allTotal = workspace.sessions.reduce((sum, s) => sum + (s.total || 0), 0);
    const allCorrect = workspace.sessions.reduce((sum, s) => sum + (s.correctCardIds?.length || 0), 0);
    const accuracy = allTotal ? Math.round((allCorrect / allTotal) * 100) : 0;
    const streak = computeStreakDays(workspace.sessions);
    return { totalCards, accuracy, streak };
  }, [workspace]);

  function updateDeck(updatedDeck) {
    setWorkspace((current) => ({
      ...current,
      decks: current.decks.map((deck) => (deck.id === updatedDeck.id ? updatedDeck : deck)),
    }));
  }

  function addCardsToDeck(deckId, newCards, message) {
    setWorkspace((current) => ({
      ...current,
      decks: current.decks.map((deck) => (
        deck.id === deckId ? { ...deck, cards: [...deck.cards, ...newCards] } : deck
      )),
    }));
    setActiveDeckId(deckId);
    setToast(message || `Đã lưu ${newCards.length} thẻ từ vựng vào bộ thẻ.`);
  }

  function toggleCardFavorite(deckId, cardId) {
    setWorkspace((current) => ({
      ...current,
      decks: current.decks.map((deck) => (
        deck.id === deckId
          ? {
            ...deck,
            cards: deck.cards.map((card) => (
              card.id === cardId ? { ...card, favorite: !card.favorite } : card
            )),
          }
          : deck
      )),
    }));
  }

  function saveSession(deck, correctCardIds, wrongCardIds, { durationSec = 0, wrongDetails = [] } = {}) {
    const session = {
      id: makeId(),
      deckId: deck.id,
      deckName: deck.name,
      date: new Date().toISOString(),
      correctCardIds,
      wrongCardIds,
      wrongDetails,
      durationSec,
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

  function startStudy(deckId) {
    if (deckId) setActiveDeckId(deckId);
    setScreen("study");
  }

  function startQuiz(deckId, cardIds) {
    if (deckId) setActiveDeckId(deckId);
    if (cardIds && cardIds.length) {
      setScreen({ type: "reviewQuiz", cardIds });
    } else {
      setScreen("quiz");
    }
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="brand-svg-badge" style={{ width: 48, height: 48, borderRadius: 14 }}>
          <MemoraLogoSvg size={28} />
        </div>
        <span>Đang chuẩn bị không gian học từ vựng...</span>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="loading-screen">
        <div className="error-card">
          {saveError || "Không thể tải dữ liệu."} Hãy thử mở ứng dụng bằng trình duyệt hiện đại.
        </div>
      </div>
    );
  }

  const isStackScreen = screen === "study" || screen === "quiz" || screen === "deck" || (typeof screen === "object" && screen.type === "reviewQuiz");

  const headerTitle = screen === "home"
    ? "Bộ Thẻ"
    : screen === "ai-create"
      ? "AI Tạo Thẻ"
      : screen === "results"
        ? "Tiến Độ"
        : screen === "study"
          ? "Phiên Học Thẻ"
          : screen === "quiz" || (typeof screen === "object" && screen.type === "reviewQuiz")
            ? "Quiz Từ Vựng"
            : activeDeck?.name || "Chi Tiết Bộ Thẻ";

  const activeTab = screen === "home" || screen === "deck"
    ? "home"
    : screen === "study" || screen === "quiz" || (typeof screen === "object" && screen.type === "reviewQuiz")
      ? "study"
      : screen === "ai-create"
        ? "ai-create"
        : "results";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-left">
            {isStackScreen ? (
              <button
                className="header-back-btn"
                onClick={() => setScreen(screen === "deck" ? "home" : activeDeck ? "deck" : "home")}
                aria-label="Quay lại"
              >
                <ChevronLeft size={22} />
              </button>
            ) : null}
            <button className="brand-button" onClick={() => setScreen("home")} aria-label="Trang chủ Memora">
              <span className="brand-svg-badge">
                <MemoraLogoSvg size={20} />
              </span>
              <span className="header-titles">
                {!isStackScreen && <span className="header-subtitle">Memora Flashcards</span>}
                <span className="header-title">{headerTitle}</span>
              </span>
            </button>
          </div>
          <div className="header-right">
            {!isStackScreen && (
              <div className="streak-pill" title="Chuỗi ngày học tập">
                <Flame size={16} fill="#f59e0b" color="#d97706" />
                <span>{metrics.streak}</span>
              </div>
            )}
            <div className="avatar-ring" aria-label="Hồ sơ người học">
              <div className="avatar-circle">
                <User size={18} />
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className={`app-main ${isStackScreen ? "stack-main" : ""}`}>
        {saveError && (
          <div className="save-warning" role="alert">
            <span>{saveError}</span>
            <button onClick={() => setSaveError("")} aria-label="Đóng cảnh báo"><X size={16} /></button>
          </div>
        )}

        {screen === "home" && (
          <LibraryScreen
            workspace={workspace}
            metrics={metrics}
            wrongItems={wrongItems}
            onOpenDeck={openDeck}
            onStartStudy={startStudy}
            onOpenWrongReview={() => setScreen("results")}
            onOpenCreateDrawer={() => setModal({ type: "create-drawer" })}
          />
        )}

        {screen === "deck" && activeDeck && (
          <DeckDetailScreen
            deck={activeDeck}
            sessions={workspace.sessions.filter((s) => s.deckId === activeDeck.id)}
            wrongCards={wrongItems.filter((item) => item.deck.id === activeDeck.id)}
            onStudy={() => setScreen("study")}
            onQuiz={() => setScreen("quiz")}
            onReviewWrong={(cardIds) => startQuiz(activeDeck.id, cardIds)}
            onEdit={() => setModal({ type: "edit", deck: activeDeck })}
            onOpenAiCreate={() => setScreen("ai-create")}
            onOpenTutor={() => setModal({ type: "ai", deck: activeDeck })}
            onSpeak={(word) => {
              if (speakEnglish(word)) setToast(`Đang phát âm: ${word}`);
            }}
            onDelete={() => {
              if (!window.confirm(`Xóa bộ thẻ "${activeDeck.name}"? Thao tác này không thể hoàn tác.`)) return;
              const remaining = workspace.decks.filter((deck) => deck.id !== activeDeck.id);
              setWorkspace({ ...workspace, decks: remaining });
              setActiveDeckId(remaining[0]?.id ?? null);
              setScreen("home");
              setToast("Đã xóa bộ thẻ.");
            }}
          />
        )}

        {screen === "study" && activeDeck && (
          <StudyScreen
            deck={activeDeck}
            onSwitchQuiz={() => setScreen("quiz")}
            onToggleFavorite={(cardId) => {
              toggleCardFavorite(activeDeck.id, cardId);
              setToast("Đã cập nhật thẻ yêu thích.");
            }}
            onOpenTutor={(card) => setModal({
              type: "ai",
              deck: activeDeck,
              initialQuestion: `Giải thích chi tiết cách dùng và ví dụ cho từ "${card.question}"`,
            })}
            onFinish={(correctIds, wrongIds, meta) => saveSession(activeDeck, correctIds, wrongIds, meta)}
            onToast={setToast}
          />
        )}

        {screen === "quiz" && activeDeck && (
          <QuizScreen
            deck={activeDeck}
            onSwitchStudy={() => setScreen("study")}
            onFinish={(correctIds, wrongIds, meta) => saveSession(activeDeck, correctIds, wrongIds, meta)}
          />
        )}

        {typeof screen === "object" && screen.type === "reviewQuiz" && activeDeck && (
          <QuizScreen
            key={`review-${screen.cardIds.join("-")}`}
            deck={activeDeck}
            cardIds={screen.cardIds}
            onSwitchStudy={() => setScreen("study")}
            onFinish={(correctIds, wrongIds, meta) => saveSession(activeDeck, correctIds, wrongIds, meta)}
          />
        )}

        {screen === "ai-create" && (
          <AICreateScreen
            decks={workspace.decks}
            initialDeckId={activeDeck?.id || workspace.decks[0]?.id || ""}
            onSaveCards={(deckId, cards) => {
              addCardsToDeck(deckId, cards, `Đã lưu ${cards.length} từ vựng vào bộ thẻ.`);
              setScreen("deck");
            }}
            onCreateDeck={() => setModal({ type: "deck" })}
            onToast={setToast}
          />
        )}

        {screen === "results" && (
          <ResultsScreen
            sessions={workspace.sessions}
            decks={workspace.decks}
            wrongItems={wrongItems}
            onPracticeWrong={(items) => {
              if (!items.length) return;
              const firstDeckId = items[0].deck.id;
              const idsInDeck = items.filter((i) => i.deck.id === firstDeckId).map((i) => i.card.id);
              startQuiz(firstDeckId, idsInDeck);
            }}
            onOpenDeck={openDeck}
            onGoHome={() => setScreen("home")}
          />
        )}
      </main>

      {!isStackScreen && (
        <nav className="bottom-nav" aria-label="Điều hướng chính">
          <div className="bottom-nav-inner">
            <button className={`nav-tab ${activeTab === "home" ? "active" : ""}`} onClick={() => setScreen("home")}>
              <Layers size={22} />
              <span>Bộ thẻ</span>
            </button>
            <button
              className={`nav-tab ${activeTab === "study" ? "active" : ""}`}
              onClick={() => (activeDeck ? setScreen("study") : setModal({ type: "deck" }))}
            >
              <FlipHorizontal2 size={22} />
              <span>Ôn tập</span>
            </button>
            <button className={`nav-tab ${activeTab === "ai-create" ? "active" : ""}`} onClick={() => setScreen("ai-create")}>
              <span className="nav-ai-pill">
                <Sparkles size={16} />
                <span className="nav-ai-dot" />
              </span>
              <span>AI Tạo thẻ</span>
            </button>
            <button className={`nav-tab ${activeTab === "results" ? "active" : ""}`} onClick={() => setScreen("results")}>
              <BarChart3 size={22} />
              <span>Tiến độ</span>
            </button>
          </div>
        </nav>
      )}

      {modal?.type === "create-drawer" && (
        <div className="modal-backdrop drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <section className="modal-sheet" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
            <div className="modal-head">
              <div className="modal-head-left">
                <span className="modal-head-icon"><Plus size={18} /></span>
                <h3 id="drawer-title">Tạo bộ thẻ mới</h3>
              </div>
              <button className="icon-btn-round" onClick={() => setModal(null)} aria-label="Đóng"><X size={18} /></button>
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              <button
                className="drawer-option ai-opt"
                onClick={() => {
                  setModal(null);
                  setScreen("ai-create");
                }}
              >
                <span className="drawer-option-icon violet"><Sparkles size={22} /></span>
                <span className="drawer-option-copy">
                  <span className="drawer-option-title-row">
                    <strong>AI Tạo từ vựng siêu tốc</strong>
                    <span className="hot-badge">Hot</span>
                  </span>
                  <span>Dán danh sách từ, đoạn tiếng Anh hoặc chủ đề để AI tự tạo thẻ</span>
                </span>
              </button>
              <button className="drawer-option" onClick={() => setModal({ type: "deck" })}>
                <span className="drawer-option-icon indigo"><Edit3 size={22} /></span>
                <span className="drawer-option-copy">
                  <strong>Tạo thủ công từng thẻ</strong>
                  <span>Tự biên soạn từ tiếng Anh, nghĩa tiếng Việt và câu ví dụ</span>
                </span>
              </button>
            </div>
          </section>
        </div>
      )}

      {modal?.type === "ai" && (
        <AssistantModal
          key={modal.deck.id}
          deck={modal.deck}
          initialQuestion={modal.initialQuestion || ""}
          onClose={() => setModal(null)}
          onAddCards={(cards) => {
            addCardsToDeck(modal.deck.id, cards, `Đã thêm ${cards.length} từ vựng vào bộ thẻ.`);
            setModal(null);
          }}
        />
      )}

      {(modal?.type === "deck" || modal?.type === "edit") && (
        <DeckEditorModal
          modal={modal}
          decksCount={workspace.decks.length}
          onClose={() => setModal(null)}
          onSaveDeck={(deck) => {
            setWorkspace((current) => ({ ...current, decks: [...current.decks, deck] }));
            setActiveDeckId(deck.id);
            setModal(null);
            setScreen("deck");
            setToast("Đã tạo bộ thẻ mới.");
          }}
          onUpdateDeck={(deck) => {
            updateDeck(deck);
            setModal(null);
            setToast("Đã cập nhật bộ thẻ.");
          }}
        />
      )}

      {toast && (
        <div className="toast-capsule" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function LibraryScreen({ workspace, metrics, wrongItems, onOpenDeck, onStartStudy, onOpenWrongReview, onOpenCreateDrawer }) {
  const [query, setQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("Tất cả");
  const [sortMode, setSortMode] = useState("default");

  const subjects = useMemo(() => {
    const unique = Array.from(new Set(workspace.decks.map((d) => d.subject || "Tiếng Anh").filter(Boolean)));
    return ["Tất cả", ...unique];
  }, [workspace.decks]);

  const filteredDecks = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = workspace.decks.filter((deck) => {
      const matchSubject = selectedSubject === "Tất cả" || (deck.subject || "Tiếng Anh") === selectedSubject;
      const matchQuery = !q
        || deck.name.toLowerCase().includes(q)
        || (deck.subject || "").toLowerCase().includes(q)
        || deck.cards.some((c) => c.question.toLowerCase().includes(q) || c.answer.toLowerCase().includes(q));
      return matchSubject && matchQuery;
    });
    if (sortMode === "cards") list = [...list].sort((a, b) => b.cards.length - a.cards.length);
    if (sortMode === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name, "vi"));
    return list;
  }, [workspace.decks, query, selectedSubject, sortMode]);

  function cycleSort() {
    setSortMode((current) => (current === "default" ? "cards" : current === "cards" ? "name" : "default"));
  }

  const sortLabel = sortMode === "cards" ? "Nhiều thẻ nhất" : sortMode === "name" ? "Tên A-Z" : "Sắp xếp";
  const dueCount = Math.max(wrongItems.length, Math.min(metrics.totalCards, 20));
  const dailyGoal = Math.max(20, dueCount);

  return (
    <div className="page-stack">
      <section className="hero-card">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-content">
          <div className="hero-top-row">
            <span className="hero-streak-badge">
              <Flame size={14} fill="#fbbf24" color="#fbbf24" />
              Chuỗi {metrics.streak} ngày
            </span>
            <span className="hero-goal-label">Mục tiêu: {dailyGoal} từ</span>
          </div>
          <div>
            <h2>Hôm nay ôn tập</h2>
            <p>
              Bạn có <strong>{metrics.totalCards} từ vựng</strong> sẵn sàng để ghi nhớ!
            </p>
          </div>
          <button
            className="hero-cta"
            type="button"
            onClick={() => (workspace.decks[0] ? onStartStudy(workspace.decks[0].id) : onOpenCreateDrawer())}
          >
            <Play size={18} fill="currentColor" />
            <span>{workspace.decks[0] ? `Bắt đầu học ngay (${workspace.decks[0].cards.length} từ)` : "Tạo bộ thẻ đầu tiên"}</span>
          </button>
        </div>
      </section>

      <section className="quick-stats">
        <div className="stat-tile">
          <span className="stat-icon-circle violet"><Zap size={22} fill="currentColor" /></span>
          <div className="stat-copy">
            <span className="stat-number">{metrics.totalCards}</span>
            <span className="stat-caption">Từ vựng hiện có</span>
          </div>
        </div>
        <div className="stat-tile">
          <span className="stat-icon-circle emerald"><CheckCircle2 size={22} /></span>
          <div className="stat-copy">
            <span className="stat-number">{metrics.accuracy ? `${metrics.accuracy}%` : "—"}</span>
            <span className="stat-caption">Độ nhớ trung bình</span>
          </div>
        </div>
      </section>

      <section className="search-filter-block">
        <div className="search-box">
          <span className="search-icon"><Search size={18} /></span>
          <input
            className="search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bộ thẻ hoặc từ vựng tiếng Anh..."
          />
        </div>
        <div className="chip-row no-scrollbar">
          {subjects.map((subject) => (
            <button
              key={subject}
              type="button"
              className={`filter-chip ${selectedSubject === subject ? "active" : ""}`}
              onClick={() => setSelectedSubject(subject)}
            >
              {subject}
            </button>
          ))}
        </div>
      </section>

      <div className="section-header">
        <div className="section-header-left">
          <h3>Bộ thẻ của bạn</h3>
          <span className="count-badge">{filteredDecks.length} bộ</span>
        </div>
        <button className="sort-btn" type="button" onClick={cycleSort}>
          <span>{sortLabel}</span>
          <ChevronDown size={15} />
        </button>
      </div>

      <div className="deck-list">
        {wrongItems.length > 0 && (
          <div className="deck-row-card error-deck">
            <div className="deck-row-top">
              <div className="deck-row-main">
                <span className="deck-icon-box error"><AlertCircle size={22} /></span>
                <div className="deck-row-info">
                  <span className="deck-row-title">Bộ sưu tập câu hay sai</span>
                  <span className="deck-row-meta error-text">{wrongItems.length} từ cần ôn tập ngay</span>
                </div>
              </div>
              <button className="deck-action-btn error" type="button" onClick={onOpenWrongReview}>
                Ôn ngay
              </button>
            </div>
          </div>
        )}

        {filteredDecks.map((deck, index) => {
          const tone = deckTone(deck, index);
          const deckSessions = workspace.sessions.filter((s) => s.deckId === deck.id);
          const latest = deckSessions[0];
          const pct = latest && latest.total
            ? Math.round((latest.correctCardIds.length / latest.total) * 100)
            : deck.cards.length ? 25 : 0;
          const wrongInDeck = wrongItems.filter((item) => item.deck.id === deck.id).length;

          return (
            <div className="deck-row-card" key={deck.id}>
              <div className="deck-row-top">
                <button className="deck-row-main" type="button" onClick={() => onOpenDeck(deck.id)}>
                  <span className={`deck-icon-box ${tone}`}>
                    <DeckIconSvg subject={deck.subject} index={index} />
                  </span>
                  <div className="deck-row-info">
                    <span className="deck-row-title">{deck.name}</span>
                    <span className={`deck-row-meta ${wrongInDeck ? "warn-text" : ""}`}>
                      {wrongInDeck
                        ? `Cần ôn ${wrongInDeck} từ · ${deck.cards.length} từ`
                        : `${deck.cards.length} từ vựng${latest ? ` · ${pct}% chính xác` : ""}`}
                    </span>
                  </div>
                </button>
                <button
                  className={`deck-action-btn ${tone === "tertiary" ? "soft" : tone}`}
                  type="button"
                  onClick={() => (deck.cards.length ? onStartStudy(deck.id) : onOpenDeck(deck.id))}
                >
                  {wrongInDeck ? `Ôn ${wrongInDeck} từ` : "Học tiếp"}
                </button>
              </div>
              <div className="progress-track">
                <div className={`progress-fill ${tone}`} style={{ width: `${Math.max(8, pct)}%` }} />
              </div>
            </div>
          );
        })}

        {!filteredDecks.length && (
          <div className="empty-box">
            <span className="empty-icon-circle"><BookOpen size={24} /></span>
            <strong>Chưa tìm thấy bộ thẻ phù hợp</strong>
            <p>Thử từ khóa khác hoặc tạo ngay một bộ thẻ từ vựng tiếng Anh mới.</p>
          </div>
        )}
      </div>

      <div className="tip-banner">
        <span className="tip-banner-icon"><Lightbulb size={22} /></span>
        <div>
          <strong>Mẹo nhỏ ghi nhớ từ vựng</strong>
          <p>Chỉ cần ôn 10–15 phút mỗi ngày kết hợp nghe phát âm giúp nhớ từ lâu gấp 3 lần học dồn.</p>
        </div>
      </div>

      <div className="fab-wrap">
        <div className="fab-inner">
          <button className="fab-btn" type="button" onClick={onOpenCreateDrawer}>
            <Plus size={20} />
            <span>Tạo bộ thẻ mới</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function DeckDetailScreen({
  deck,
  sessions,
  wrongCards,
  onStudy,
  onQuiz,
  onReviewWrong,
  onEdit,
  onOpenAiCreate,
  onOpenTutor,
  onSpeak,
  onDelete,
}) {
  const latest = sessions[0];
  const latestPct = latest && latest.total ? Math.round((latest.correctCardIds.length / latest.total) * 100) : null;

  return (
    <div className="page-stack">
      <section className="deck-detail-hero">
        <div className="deck-detail-top">
          <div>
            <span className="deck-detail-badge">{deck.subject || "Tiếng Anh"}</span>
            <h2>{deck.name}</h2>
            <p className="deck-detail-sub">
              {deck.cards.length} từ vựng{latestPct !== null ? ` · Lần gần nhất ${latestPct}%` : ""}
            </p>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="icon-btn-round" onClick={onEdit} aria-label="Chỉnh sửa bộ thẻ" title="Chỉnh sửa bộ thẻ">
              <Edit3 size={18} />
            </button>
            <button className="icon-btn-round danger" onClick={onDelete} aria-label="Xóa bộ thẻ" title="Xóa bộ thẻ">
              <Trash2 size={18} />
            </button>
          </div>
        </div>

        <div className="action-grid-3">
          <button className="mode-tile primary" onClick={onStudy} disabled={!deck.cards.length}>
            <FlipHorizontal2 size={20} />
            <span>Lật thẻ 3D</span>
          </button>
          <button className="mode-tile secondary" onClick={onQuiz} disabled={deck.cards.length < 2}>
            <CircleHelp size={20} />
            <span>Làm Quiz</span>
          </button>
          <button
            className="mode-tile emerald"
            onClick={() => (wrongCards.length ? onReviewWrong(wrongCards.map((w) => w.card.id)) : onOpenAiCreate())}
          >
            {wrongCards.length ? <RotateCcw size={20} /> : <Sparkles size={20} />}
            <span>{wrongCards.length ? `Ôn ${wrongCards.length} từ sai` : "AI Thêm từ"}</span>
          </button>
        </div>
      </section>

      <button className="ai-banner-btn" onClick={onOpenTutor}>
        <span className="ai-banner-icon"><Sparkles size={20} /></span>
        <span className="ai-banner-copy">
          <strong>Hỏi Gia sư AI về bộ thẻ này</strong>
          <small>Giải thích cách dùng từ, ví dụ giao tiếp hoặc gợi ý thêm từ mới</small>
        </span>
        <ArrowRight size={18} />
      </button>

      <div className="section-header">
        <div className="section-header-left">
          <h3>Danh sách từ vựng</h3>
          <span className="count-badge">{deck.cards.length} từ</span>
        </div>
        <button className="sort-btn" onClick={onEdit}>
          <Plus size={15} /> Thêm / sửa
        </button>
      </div>

      <div className="vocab-list">
        {deck.cards.map((card, index) => (
          <div className="vocab-item" key={card.id}>
            <span className="vocab-index">{String(index + 1).padStart(2, "0")}</span>
            <div className="vocab-body">
              <div className="vocab-word">{card.question}</div>
              <div className="vocab-meaning">{card.answer}</div>
              {card.explanation && <div className="vocab-explain">{card.explanation}</div>}
            </div>
            <button
              className="card-tool-btn"
              onClick={() => onSpeak(card.question)}
              aria-label={`Phát âm ${card.question}`}
              title="Nghe phát âm"
            >
              <Volume2 size={17} />
            </button>
          </div>
        ))}
        {!deck.cards.length && (
          <div className="empty-box">
            <span className="empty-icon-circle"><BookOpen size={24} /></span>
            <strong>Bộ thẻ chưa có từ vựng</strong>
            <p>Dùng AI tạo từ vựng siêu tốc hoặc tự thêm từ đầu tiên nhé.</p>
            <button className="btn-primary-sm" onClick={onOpenAiCreate}>
              <Sparkles size={15} /> AI tạo từ vựng ngay
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function StudyScreen({ deck, onSwitchQuiz, onToggleFavorite, onOpenTutor, onFinish, onToast }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [ratings, setRatings] = useState({});

  useEffect(() => {
    const id = window.setInterval(() => setElapsed((sec) => sec + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const card = deck.cards[index];

  if (!card) {
    return (
      <div className="empty-box">
        <span className="empty-icon-circle"><BookOpen size={26} /></span>
        <strong>Bộ thẻ chưa có từ để ôn tập</strong>
        <p>Hãy thêm từ vựng vào bộ thẻ trước khi bắt đầu lật thẻ nhé.</p>
      </div>
    );
  }

  const progressPct = Math.round(((index + 1) / deck.cards.length) * 100);

  function go(delta) {
    setIndex((current) => (current + delta + deck.cards.length) % deck.cards.length);
    setFlipped(false);
    setShowHint(false);
  }

  function handleRate(tier) {
    const nextRatings = { ...ratings, [card.id]: tier };
    setRatings(nextRatings);

    if (tier === "again") onToast("Đã đánh dấu: Chưa thuộc (ôn lại sớm)");
    else if (tier === "hard") onToast("Đã ghi nhận: Tàm tạm (ôn sau 10 phút)");
    else onToast("Tuyệt vời! Đã thuộc làu (ôn sau 4 ngày)");

    if (index + 1 >= deck.cards.length) {
      const correctIds = deck.cards.filter((c) => nextRatings[c.id] !== "again").map((c) => c.id);
      const wrongIds = deck.cards.filter((c) => nextRatings[c.id] === "again").map((c) => c.id);
      onFinish(correctIds, wrongIds, { durationSec: elapsed });
      return;
    }

    setFlipped(false);
    setShowHint(false);
    window.setTimeout(() => setIndex((current) => current + 1), 160);
  }

  return (
    <div className="page-stack">
      <div className="mode-switch-bar">
        <button className="mode-switch-btn active" type="button">
          <FlipHorizontal2 size={16} /> Lật thẻ 3D
        </button>
        <button className="mode-switch-btn" type="button" onClick={onSwitchQuiz} disabled={deck.cards.length < 2}>
          <CircleHelp size={16} /> Quiz trắc nghiệm
        </button>
      </div>

      <div className="session-progress-block">
        <div className="session-meta-row">
          <div className="session-counter">
            <span className="session-counter-label">Tiến độ</span>
            <strong>Câu {index + 1}</strong>
            <span>/ {deck.cards.length}</span>
          </div>
          <div className="timer-pill">
            <Timer size={14} />
            <span>{formatTimer(elapsed)}</span>
          </div>
        </div>
        <div className="progress-track">
          <div className="progress-fill primary" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="card-3d-stage">
        <div className="card-ambient-glow" aria-hidden="true" />
        <div
          className={`card-3d-inner ${flipped ? "flipped" : ""}`}
          onClick={() => setFlipped((v) => !v)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setFlipped((v) => !v)}
          aria-label="Lật thẻ flashcard"
        >
          <div className="card-face">
            <div className="card-face-header">
              <span className="card-tag">{deck.subject || deck.name}</span>
              <div className="card-tool-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="card-tool-btn"
                  onClick={() => {
                    if (speakEnglish(card.question)) onToast(`Đang phát âm: ${card.question}`);
                    else onToast("Trình duyệt không hỗ trợ đọc giọng nói.");
                  }}
                  title="Phát âm tiếng Anh"
                  aria-label="Phát âm"
                >
                  <Volume2 size={18} />
                </button>
                <button
                  type="button"
                  className={`card-tool-btn ${card.favorite ? "active-star" : ""}`}
                  onClick={() => onToggleFavorite(card.id)}
                  title="Yêu thích"
                  aria-label="Đánh dấu yêu thích"
                >
                  <Star size={18} fill={card.favorite ? "#f59e0b" : "none"} />
                </button>
              </div>
            </div>

            <div className="card-front-center">
              <h2>{card.question}</h2>
              <p>Thử nhớ nghĩa tiếng Việt trước khi lật thẻ nhé.</p>
            </div>

            <div className="card-flip-cta">
              <Hand size={16} />
              <span>Chạm để lật xem đáp án</span>
            </div>
          </div>

          <div className="card-face card-face-back">
            <div className="card-face-header">
              <span className="card-tag answer-tag">ĐÁP ÁN</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--on-surface-variant)" }}>
                Thẻ {index + 1} / {deck.cards.length}
              </span>
            </div>

            <div className="card-back-body">
              <div className="answer-box">
                <div className="answer-box-label primary">Nghĩa tiếng Việt</div>
                <div className="answer-box-value">{card.answer}</div>
              </div>
              {card.explanation && (
                <div className="answer-box">
                  <div className="answer-box-label secondary">Phiên âm & ví dụ</div>
                  <div className="answer-box-text">{card.explanation}</div>
                </div>
              )}
            </div>

            <div className="card-flip-back-pill">
              <FlipHorizontal2 size={14} />
              <span>Chạm để xem lại mặt trước</span>
            </div>
          </div>
        </div>
      </div>

      <div className="study-helper-row">
        <button className="hint-pill-btn" type="button" onClick={() => setShowHint((v) => !v)}>
          <Lightbulb size={15} />
          <span>Gợi ý AI</span>
        </button>
        <div className="card-nav-mini">
          <button className="mini-nav-btn" type="button" onClick={() => go(-1)} aria-label="Thẻ trước">
            <ChevronLeft size={18} />
          </button>
          <button className="mini-nav-btn" type="button" onClick={() => go(1)} aria-label="Thẻ tiếp theo">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {showHint && (
        <div className="ai-hint-drawer">
          <div className="ai-hint-header">
            <span className="ai-hint-title">
              <Sparkles size={15} /> Mẹo ghi nhớ nhanh
            </span>
            <button onClick={() => setShowHint(false)} aria-label="Đóng gợi ý"><X size={15} /></button>
          </div>
          <p>
            {card.explanation
              ? card.explanation
              : `Hãy đọc to từ "${card.question}" 2 lần và tự đặt một câu ngắn gắn với cuộc sống hằng ngày.`}
          </p>
          <div>
            <button className="btn-outline-sm" type="button" onClick={() => onOpenTutor(card)}>
              <MessageCircle size={14} /> Hỏi sâu hơn với Gia sư AI
            </button>
          </div>
        </div>
      )}

      <div className="srs-section">
        <span className="srs-label">Bạn nhớ thẻ này thế nào?</span>
        <div className="srs-grid">
          <button className="srs-btn again" type="button" onClick={() => handleRate("again")}>
            <strong>Chưa thuộc</strong>
            <span>Ôn sau 1 phút</span>
          </button>
          <button className="srs-btn hard" type="button" onClick={() => handleRate("hard")}>
            <strong>Tàm tạm</strong>
            <span>Ôn sau 10 phút</span>
          </button>
          <button className="srs-btn easy" type="button" onClick={() => handleRate("easy")}>
            <strong>Thuộc làu</strong>
            <span>Ôn sau 4 ngày</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function QuizScreen({ deck, cardIds, onSwitchStudy, onFinish }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [answers, setAnswers] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setElapsed((sec) => sec + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const quizCards = cardIds ? deck.cards.filter((item) => cardIds.includes(item.id)) : deck.cards;
  const card = quizCards[index];

  const options = useMemo(() => {
    if (!card) return [];
    const others = deck.cards.filter((item) => item.id !== card.id);
    const shuffled = [...others].sort((a, b) => hash(card.id + a.id) - hash(card.id + b.id));
    return [card.answer, ...shuffled.slice(0, 3).map((item) => item.answer)].sort((a, b) => hash(card.id + a) - hash(card.id + b));
  }, [card, deck.cards]);

  if (!quizCards.length) {
    return (
      <div className="empty-box">
        <span className="empty-icon-circle"><CircleHelp size={26} /></span>
        <strong>Chưa đủ thẻ để làm quiz</strong>
        <p>Bộ thẻ cần tối thiểu 2 từ vựng để tạo câu hỏi trắc nghiệm.</p>
      </div>
    );
  }

  function choose(option) {
    if (submitted) return;
    setSelected(option);
    setSubmitted(true);
  }

  function next() {
    const nextAnswers = [...answers, { id: card.id, correct: selected === card.answer, chosen: selected }];
    if (index + 1 >= quizCards.length) {
      const correctIds = nextAnswers.filter((a) => a.correct).map((a) => a.id);
      const wrongIds = nextAnswers.filter((a) => !a.correct).map((a) => a.id);
      const wrongDetails = nextAnswers.filter((a) => !a.correct).map((a) => ({ cardId: a.id, chosen: a.chosen }));
      onFinish(correctIds, wrongIds, { durationSec: elapsed, wrongDetails });
      return;
    }
    setAnswers(nextAnswers);
    setIndex(index + 1);
    setSelected("");
    setSubmitted(false);
  }

  const pct = Math.round(((index + 1) / quizCards.length) * 100);

  return (
    <div className="page-stack">
      {!cardIds && (
        <div className="mode-switch-bar">
          <button className="mode-switch-btn" type="button" onClick={onSwitchStudy}>
            <FlipHorizontal2 size={16} /> Lật thẻ 3D
          </button>
          <button className="mode-switch-btn active" type="button">
            <CircleHelp size={16} /> Quiz trắc nghiệm
          </button>
        </div>
      )}

      <div className="session-progress-block">
        <div className="session-meta-row">
          <div className="session-counter">
            <span className="session-counter-label">{cardIds ? "Ôn câu sai" : "Trắc nghiệm"}</span>
            <strong>Câu {index + 1}</strong>
            <span>/ {quizCards.length}</span>
          </div>
          <div className="timer-pill">
            <Timer size={14} />
            <span>{formatTimer(elapsed)}</span>
          </div>
        </div>
        <div className="progress-track">
          <div className="progress-fill primary" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <section className="quiz-card">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span className="card-tag">Chọn nghĩa đúng</span>
          <button className="card-tool-btn" type="button" onClick={() => speakEnglish(card.question)} aria-label="Phát âm">
            <Volume2 size={18} />
          </button>
        </div>
        <div>
          <h2 className="quiz-question-title">{card.question}</h2>
          <p className="quiz-sub">Chọn nghĩa tiếng Việt đúng nhất của từ vựng trên.</p>
        </div>

        <div className="quiz-options">
          {options.map((option, optIndex) => {
            const isCorrect = option === card.answer;
            const isSelected = selected === option;
            const stateClass = submitted
              ? isCorrect
                ? "correct"
                : isSelected
                  ? "incorrect"
                  : ""
              : "";
            return (
              <button
                key={option}
                type="button"
                className={`quiz-option ${stateClass}`}
                onClick={() => choose(option)}
                disabled={submitted}
              >
                <span className="quiz-option-letter">{String.fromCharCode(65 + optIndex)}</span>
                <span className="quiz-option-text">{option}</span>
                {submitted && isCorrect && <CheckCircle2 size={18} />}
                {submitted && isSelected && !isCorrect && <XCircle size={18} />}
              </button>
            );
          })}
        </div>

        {submitted && (
          <div className={`quiz-feedback ${selected === card.answer ? "correct" : "wrong"}`}>
            {selected === card.answer ? <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} /> : <XCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} />}
            <div>
              <strong>{selected === card.answer ? "Chính xác!" : "Chưa chính xác."}</strong>
              {card.explanation && <span>{card.explanation}</span>}
            </div>
          </div>
        )}

        <button className="primary-solid-btn" type="button" disabled={!submitted} onClick={next}>
          <span>{index + 1 === quizCards.length ? "Xem báo cáo kết quả" : "Câu tiếp theo"}</span>
          <ArrowRight size={17} />
        </button>
      </section>
    </div>
  );
}

function AICreateScreen({ decks, initialDeckId, onSaveCards, onCreateDeck, onToast }) {
  const [tab, setTab] = useState("text");
  const [lesson, setLesson] = useState("");
  const [cardCount, setCardCount] = useState(5);
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("beginner");
  const [targetDeckId, setTargetDeckId] = useState(initialDeckId || decks[0]?.id || "");
  const [drafts, setDrafts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Inline Tutor Chat state
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (!targetDeckId && decks[0]?.id) setTargetDeckId(decks[0].id);
  }, [decks, targetDeckId]);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollTop = chatEndRef.current.scrollHeight;
  }, [chatMessages, chatBusy]);

  const selectedDeck = decks.find((d) => d.id === targetDeckId) ?? decks[0] ?? null;

  async function pasteClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setLesson(clip);
        onToast("Đã dán nội dung từ clipboard.");
      }
    } catch {
      onToast("Không thể đọc clipboard tự động — hãy bấm Ctrl + V vào ô nhập.");
    }
  }

  async function handleGenerateFromText() {
    const content = lesson.trim();
    if (!content) {
      setError("Hãy nhập danh sách từ, chủ đề hoặc đoạn tiếng Anh trước khi tạo.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const deckPayload = selectedDeck
        ? {
          name: selectedDeck.name,
          subject: selectedDeck.subject,
          cards: selectedDeck.cards.slice(-40).map(({ question, answer, explanation }) => ({ question, answer, explanation })),
        }
        : undefined;
      const result = await postAiJson("/api/ai/lesson-cards", {
        lesson: content,
        count: cardCount,
        deck: deckPayload,
      });
      if (!Array.isArray(result?.cards) || !result.cards.length) {
        throw new Error("AI chưa đề xuất được từ vựng nào. Hãy thử bổ sung nội dung rõ hơn.");
      }
      setDrafts(result.cards.map((c) => ({
        id: makeId(),
        question: c.question || "",
        answer: c.answer || "",
        explanation: c.explanation || "",
      })));
      setEditingId(null);
      onToast(`AI đã đề xuất ${result.cards.length} từ vựng — hãy kiểm tra trước khi lưu!`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateFromTopic() {
    if (!topic.trim()) {
      setError("Nhập chủ đề tiếng Anh bạn muốn học.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const deckPayload = selectedDeck
        ? {
          name: selectedDeck.name,
          subject: selectedDeck.subject,
          cards: selectedDeck.cards.slice(-40).map(({ question, answer, explanation }) => ({ question, answer, explanation })),
        }
        : undefined;
      const result = await postAiJson("/api/ai/vocabulary", {
        topic: topic.trim(),
        language: "English",
        level,
        deck: deckPayload,
      });
      if (!Array.isArray(result?.cards) || !result.cards.length) {
        throw new Error("AI chưa tạo được từ vựng. Hãy thử lại.");
      }
      setDrafts(result.cards.map((c) => ({
        id: makeId(),
        question: c.question || "",
        answer: c.answer || "",
        explanation: c.explanation || "",
      })));
      setEditingId(null);
      onToast(`AI đã tạo ${result.cards.length} từ vựng cho chủ đề "${topic.trim()}".`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSendChat(e) {
    e.preventDefault();
    const q = chatInput.trim();
    if (!q || chatBusy) return;
    const prev = chatMessages;
    setChatMessages((cur) => [...cur, { role: "user", content: q }]);
    setChatInput("");
    setChatError("");
    setChatBusy(true);
    try {
      const deckPayload = selectedDeck
        ? {
          name: selectedDeck.name,
          subject: selectedDeck.subject,
          cards: selectedDeck.cards.slice(-40).map(({ question, answer, explanation }) => ({ question, answer, explanation })),
        }
        : { name: "Tiếng Anh", subject: "Ngoại ngữ", cards: [] };
      const result = await postAiJson("/api/ai/tutor", {
        message: q,
        history: prev.slice(-10),
        deck: deckPayload,
      });
      setChatMessages((cur) => [...cur, { role: "assistant", content: result.reply }]);
    } catch (err) {
      setChatError(err.message);
    } finally {
      setChatBusy(false);
    }
  }

  function updateDraft(id, field, value) {
    setDrafts((cur) => cur.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  }

  function addManualDraft() {
    const newId = makeId();
    setDrafts((cur) => [...cur, { id: newId, question: "", answer: "", explanation: "" }]);
    setEditingId(newId);
  }

  function handleSaveAll() {
    if (!targetDeckId) {
      setError("Hãy tạo ít nhất một bộ thẻ trước khi lưu.");
      return;
    }
    const cleaned = drafts.map((d) => ({
      id: d.id,
      question: d.question.trim(),
      answer: d.answer.trim(),
      explanation: (d.explanation || "").trim(),
    }));
    if (!cleaned.length || cleaned.some((d) => !d.question || !d.answer)) {
      setError("Mỗi thẻ cần có đủ từ tiếng Anh và nghĩa tiếng Việt (hoặc xóa thẻ trống).");
      return;
    }
    onSaveCards(targetDeckId, cleaned);
  }

  return (
    <div className="page-stack">
      <div className="ai-hero-banner">
        <span className="ai-hero-circle"><Sparkles size={22} /></span>
        <div>
          <h1>Tạo thẻ từ vựng nhanh với AI</h1>
          <p>Dán từ tiếng Việt, đoạn tiếng Anh hoặc chọn chủ đề</p>
        </div>
      </div>

      <div className="pill-tabs-3" role="tablist">
        <button type="button" className={`pill-tab-btn ${tab === "text" ? "active" : ""}`} onClick={() => setTab("text")}>
          <FileText size={16} />
          <span>Văn bản</span>
        </button>
        <button type="button" className={`pill-tab-btn ${tab === "topic" ? "active" : ""}`} onClick={() => setTab("topic")}>
          <Sparkles size={16} />
          <span>Theo chủ đề</span>
        </button>
        <button type="button" className={`pill-tab-btn ${tab === "tutor" ? "active" : ""}`} onClick={() => setTab("tutor")}>
          <MessageCircle size={16} />
          <span>Gia sư AI</span>
        </button>
      </div>

      {tab === "text" && (
        <>
          <div className="context-card">
            <textarea
              className="context-textarea"
              value={lesson}
              onChange={(e) => setLesson(e.target.value)}
              placeholder="Dán danh sách từ tiếng Việt (ví dụ: đúng giờ, hạn chót, hợp tác...), đoạn bài đọc tiếng Anh hoặc ghi chú học tập..."
              maxLength={8000}
            />
            <div className="context-footer">
              <span className="context-status">
                <CheckCircle2 size={15} />
                <span>Chế độ: Từ tiếng Anh · Nghĩa tiếng Việt</span>
              </span>
              <button type="button" className="paste-btn" onClick={pasteClipboard}>
                <ClipboardPaste size={15} />
                <span>Dán mới</span>
              </button>
            </div>
          </div>

          <div className="tuning-card">
            <div className="tuning-row-head">
              <strong>Số lượng thẻ tạo</strong>
              <span>Tối ưu cho ôn tập</span>
            </div>
            <div className="count-pills">
              {[3, 5, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`count-pill-btn ${cardCount === n ? "active" : ""}`}
                  onClick={() => setCardCount(n)}
                >
                  {n} thẻ
                </button>
              ))}
            </div>
            <label className="field-group">
              <span className="field-label">Lưu vào bộ thẻ</span>
              {decks.length ? (
                <select className="field-select" value={targetDeckId} onChange={(e) => setTargetDeckId(e.target.value)}>
                  {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              ) : (
                <button type="button" className="btn-outline-sm" onClick={onCreateDeck}>
                  <Plus size={14} /> Tạo bộ thẻ trước
                </button>
              )}
            </label>
          </div>

          <button
            type="button"
            className="primary-gradient-btn"
            disabled={!lesson.trim() || busy}
            onClick={handleGenerateFromText}
          >
            {busy ? <LoaderCircle size={19} className="spinning" /> : <Sparkles size={19} />}
            <span>{busy ? "AI đang tạo thẻ từ vựng..." : "Bắt đầu tạo thẻ"}</span>
          </button>
        </>
      )}

      {tab === "topic" && (
        <>
          <div className="context-card">
            <label className="field-group">
              <span className="field-label">Chủ đề từ vựng tiếng Anh</span>
              <input
                className="field-input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ví dụ: Du lịch, Phỏng vấn xin việc, Quán cà phê, IELTS..."
                maxLength={160}
              />
            </label>
            <div className="field-grid-2">
              <label className="field-group">
                <span className="field-label">Trình độ</span>
                <select className="field-select" value={level} onChange={(e) => setLevel(e.target.value)}>
                  <option value="beginner">Cơ bản</option>
                  <option value="intermediate">Trung cấp</option>
                  <option value="advanced">Nâng cao</option>
                </select>
              </label>
              <label className="field-group">
                <span className="field-label">Lưu vào bộ thẻ</span>
                <select className="field-select" value={targetDeckId} onChange={(e) => setTargetDeckId(e.target.value)} disabled={!decks.length}>
                  {decks.length ? decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>) : <option value="">Chưa có bộ thẻ</option>}
                </select>
              </label>
            </div>
          </div>

          <button
            type="button"
            className="primary-gradient-btn"
            disabled={!topic.trim() || busy}
            onClick={handleGenerateFromTopic}
          >
            {busy ? <LoaderCircle size={19} className="spinning" /> : <Sparkles size={19} />}
            <span>{busy ? "AI đang gợi ý 5 từ vựng..." : "Gợi ý 5 từ vựng theo chủ đề"}</span>
          </button>
        </>
      )}

      {tab === "tutor" && (
        <div className="tutor-panel">
          <div className="tuning-row-head">
            <strong>Hỏi đáp cùng Gia sư Tiếng Anh</strong>
            <span>Ngữ cảnh: {selectedDeck?.name || "Chung"}</span>
          </div>
          <div className="tutor-messages" ref={chatEndRef} aria-live="polite">
            {!chatMessages.length && (
              <div className="tutor-empty">
                <span className="tutor-empty-icon"><Sparkles size={20} /></span>
                <strong>Hỏi bất kỳ điều gì về tiếng Anh</strong>
                <p>Phân biệt từ đồng nghĩa, cách đặt câu giao tiếp, hoặc giải thích từ trong bộ thẻ của bạn.</p>
              </div>
            )}
            {chatMessages.map((msg, idx) => (
              <div className={`chat-bubble ${msg.role}`} key={`${msg.role}-${idx}`}>
                <span className="chat-bubble-role">{msg.role === "user" ? "Bạn" : "Gia sư AI"}</span>
                {msg.content}
              </div>
            ))}
            {chatBusy && (
              <div className="chat-bubble assistant">
                <span className="chat-bubble-role">Gia sư AI</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <LoaderCircle size={14} className="spinning" /> Đang trả lời...
                </span>
              </div>
            )}
          </div>
          {chatError && <p className="form-error" role="alert">{chatError}</p>}
          <form className="chat-input-row" onSubmit={handleSendChat}>
            <textarea
              className="field-textarea"
              rows="2"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ví dụ: Phân biệt punctual và on time giúp mình..."
              maxLength={1200}
            />
            <button type="submit" className="chat-send-btn" disabled={!chatInput.trim() || chatBusy} aria-label="Gửi">
              {chatBusy ? <LoaderCircle size={18} className="spinning" /> : <Send size={18} />}
            </button>
          </form>
        </div>
      )}

      {error && tab !== "tutor" && <p className="form-error" role="alert">{error}</p>}

      {tab !== "tutor" && drafts.length > 0 && (
        <section className="ai-preview-list">
          <div className="section-header">
            <div className="section-header-left">
              <h3>Bản xem trước thẻ AI</h3>
              <span className="count-badge emerald">{drafts.length} thẻ đã tạo</span>
            </div>
          </div>

          {drafts.map((draft, idx) => {
            const isEditing = editingId === draft.id;
            return (
              <article className="ai-draft-card" key={draft.id}>
                <div className="ai-draft-head">
                  <span className="ai-draft-num">Thẻ {String(idx + 1).padStart(2, "0")}</span>
                  <div className="ai-draft-actions">
                    <button
                      type="button"
                      className={`draft-icon-btn ${isEditing ? "active" : ""}`}
                      onClick={() => setEditingId(isEditing ? null : draft.id)}
                      title={isEditing ? "Xong chỉnh sửa" : "Chỉnh sửa thẻ"}
                      aria-label={isEditing ? "Xong chỉnh sửa" : "Chỉnh sửa thẻ"}
                    >
                      {isEditing ? <Check size={16} /> : <Pencil size={16} />}
                    </button>
                    <button
                      type="button"
                      className="draft-icon-btn danger"
                      onClick={() => setDrafts((cur) => cur.filter((item) => item.id !== draft.id))}
                      title="Xóa thẻ"
                      aria-label="Xóa thẻ"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div style={{ display: "grid", gap: 8 }}>
                    <label className="field-group">
                      <span className="field-label">Từ / cụm từ tiếng Anh</span>
                      <input
                        className="field-input"
                        value={draft.question}
                        onChange={(e) => updateDraft(draft.id, "question", e.target.value)}
                        placeholder="Ví dụ: punctual"
                        maxLength={220}
                      />
                    </label>
                    <label className="field-group">
                      <span className="field-label">Nghĩa tiếng Việt</span>
                      <input
                        className="field-input"
                        value={draft.answer}
                        onChange={(e) => updateDraft(draft.id, "answer", e.target.value)}
                        placeholder="Ví dụ: Đúng giờ"
                        maxLength={300}
                      />
                    </label>
                    <label className="field-group">
                      <span className="field-label">Phiên âm & ví dụ</span>
                      <textarea
                        className="field-textarea"
                        rows="2"
                        value={draft.explanation}
                        onChange={(e) => updateDraft(draft.id, "explanation", e.target.value)}
                        placeholder="Phiên âm IPA và câu ví dụ kèm dịch"
                        maxLength={600}
                      />
                    </label>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <p className="ai-draft-word">{draft.question || "(Chưa có từ tiếng Anh)"}</p>
                      {draft.question && (
                        <button
                          type="button"
                          className="card-tool-btn"
                          onClick={() => speakEnglish(draft.question)}
                          aria-label={`Phát âm ${draft.question}`}
                        >
                          <Volume2 size={16} />
                        </button>
                      )}
                    </div>
                    <div className="ai-draft-meaning-box">
                      <CheckCircle2 size={18} />
                      <span>{draft.answer || "(Chưa có nghĩa tiếng Việt)"}</span>
                    </div>
                    {draft.explanation && (
                      <div className="ai-draft-explain-box">
                        <Sparkles size={16} />
                        <span>{draft.explanation}</span>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </section>
      )}

      {tab !== "tutor" && drafts.length > 0 && (
        <div className="sticky-save-dock">
          <div className="sticky-save-inner">
            <button type="button" className="sticky-add-btn" onClick={addManualDraft} title="Thêm thẻ thủ công" aria-label="Thêm thẻ thủ công">
              <Plus size={20} />
            </button>
            <button type="button" className="primary-solid-btn" disabled={!targetDeckId || busy} onClick={handleSaveAll}>
              <BookmarkCheck size={19} />
              <span>Lưu vào bộ thẻ ({drafts.length} thẻ)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ResultsScreen({ sessions, decks, wrongItems, onPracticeWrong, onOpenDeck, onGoHome }) {
  const [activeTab, setActiveTab] = useState("missed");

  const latest = sessions[0] ?? null;
  const allTotal = sessions.reduce((sum, s) => sum + (s.total || 0), 0);
  const allCorrect = sessions.reduce((sum, s) => sum + (s.correctCardIds?.length || 0), 0);

  const gaugeTotal = latest ? latest.total : allTotal;
  const gaugeCorrect = latest ? latest.correctCardIds.length : allCorrect;
  const gaugePct = gaugeTotal ? Math.round((gaugeCorrect / gaugeTotal) * 100) : 0;
  const circumference = 2 * Math.PI * 50;
  const dashOffset = circumference - (circumference * gaugePct) / 100;

  const avgSpeed = latest && latest.durationSec && latest.total
    ? `${Math.max(1, Math.round(latest.durationSec / latest.total))}s`
    : "—";

  return (
    <div className="page-stack">
      <section className="score-hero-card">
        <div className="score-gauge">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="50" fill="transparent" stroke="#e5eeff" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="transparent"
              stroke="#3525cd"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="score-gauge-center">
            <span className="score-gauge-pct">{gaugeTotal ? `${gaugePct}%` : "0%"}</span>
            <span className="score-gauge-ratio">{gaugeCorrect}/{gaugeTotal} Đúng</span>
          </div>
        </div>

        <h2 className="score-headline">
          <Award size={21} />
          <span>
            {!gaugeTotal
              ? "Sẵn sàng bắt đầu!"
              : gaugePct >= 80
                ? "Rất tốt!"
                : gaugePct >= 50
                  ? "Đang tiến bộ!"
                  : "Cần ôn thêm chút nữa"}
          </span>
        </h2>
        <p style={{ fontSize: 13, color: "var(--on-surface-variant)" }}>
          {wrongItems.length
            ? `Còn ${wrongItems.length} từ vựng chưa vững cần củng cố lại`
            : gaugeTotal
              ? "Tuyệt vời! Bạn đã nhớ hết các từ trong lượt học gần nhất."
              : "Hoàn thành một phiên lật thẻ hoặc Quiz để xem báo cáo tại đây."}
        </p>
      </section>

      <section className="metrics-row-3">
        <div className="metric-card">
          <span className="metric-label">Thời gian</span>
          <span className="metric-value">{latest?.durationSec ? formatTimer(latest.durationSec) : `${sessions.length}`}</span>
          {!latest?.durationSec && <span className="metric-unit">lần học</span>}
        </div>
        <div className="metric-card">
          <span className="metric-label">Tốc độ</span>
          <span className="metric-value">
            {avgSpeed}
            {avgSpeed !== "—" && <span className="metric-unit">/từ</span>}
          </span>
        </div>
        <div className="metric-card">
          <span className="metric-label error">Từ cần ôn</span>
          <span className="metric-value error">
            {wrongItems.length} <span className="metric-unit">từ</span>
          </span>
        </div>
      </section>

      {wrongItems.length > 0 && (
        <button className="primary-solid-btn" type="button" onClick={() => onPracticeWrong(wrongItems)}>
          <PlayCircle size={22} />
          <span>Ôn ngay {wrongItems.length} từ sai</span>
        </button>
      )}

      <div className="segment-tabs" role="tablist">
        <button type="button" className={`segment-tab ${activeTab === "missed" ? "active" : ""}`} onClick={() => setActiveTab("missed")}>
          <span>Từ trả lời sai</span>
          <span className="tab-pill-count error">{wrongItems.length}</span>
        </button>
        <button type="button" className={`segment-tab ${activeTab === "history" ? "active" : ""}`} onClick={() => setActiveTab("history")}>
          <span>Lịch sử ôn tập</span>
          <span className="tab-pill-count">{sessions.length}</span>
        </button>
      </div>

      {activeTab === "missed" ? (
        wrongItems.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {wrongItems.map(({ card, deck, chosen }, idx) => (
              <article className="review-card-item" key={card.id}>
                <div className="review-item-head">
                  <span className="review-card-num">Từ {String(idx + 1).padStart(2, "0")}</span>
                  <span className="review-card-deck">{deck.name}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <h3 className="review-card-question">{card.question}</h3>
                  <button type="button" className="card-tool-btn" onClick={() => speakEnglish(card.question)} aria-label="Phát âm">
                    <Volume2 size={17} />
                  </button>
                </div>

                {chosen && (
                  <div className="review-status-box wrong">
                    <XCircle size={17} />
                    <div>
                      <strong>Bạn chọn:</strong>
                      <span>{chosen}</span>
                    </div>
                  </div>
                )}

                <div className="review-status-box correct">
                  <CheckCircle2 size={17} />
                  <div>
                    <strong>Đáp án đúng:</strong>
                    <span>{card.answer}</span>
                  </div>
                </div>

                {card.explanation && (
                  <div className="ai-draft-explain-box">
                    <Sparkles size={16} />
                    <span><strong style={{ color: "var(--secondary)" }}>Lời giải:</strong> {card.explanation}</span>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-box">
            <span className="empty-icon-circle"><CheckCircle2 size={26} /></span>
            <strong>Không có từ trả lời sai</strong>
            <p>Tuyệt vời! Bạn đã nắm vững toàn bộ từ vựng đã ôn tập.</p>
          </div>
        )
      ) : sessions.length ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {sessions.map((session) => {
            const pct = session.total ? Math.round((session.correctCardIds.length / session.total) * 100) : 0;
            const deckExists = decks.some((d) => d.id === session.deckId);
            return (
              <div className="history-item" key={session.id}>
                <span className="history-icon"><Clock3 size={18} /></span>
                <div className="history-info">
                  <strong>{session.deckName}</strong>
                  <small>{formatDate(session.date)} · {session.total} từ</small>
                </div>
                <div className="history-score">
                  <strong>{pct}%</strong>
                  <small>{session.correctCardIds.length}/{session.total} đúng</small>
                </div>
                {deckExists && (
                  <button className="icon-btn-round" onClick={() => onOpenDeck(session.deckId)} aria-label="Mở bộ thẻ">
                    <ArrowRight size={16} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-box">
          <span className="empty-icon-circle"><Clock3 size={24} /></span>
          <strong>Chưa có lịch sử ôn tập</strong>
          <p>Bắt đầu lật thẻ hoặc làm Quiz để ghi nhận tiến độ của bạn.</p>
        </div>
      )}

      <button className="soft-solid-btn" type="button" onClick={onGoHome}>
        <LayoutDashboard size={18} />
        <span>Về trang chủ bộ thẻ</span>
      </button>
    </div>
  );
}

function DeckEditorModal({ modal, decksCount, onClose, onSaveDeck, onUpdateDeck }) {
  const [name, setName] = useState(modal.deck?.name ?? "");
  const [subject, setSubject] = useState(modal.deck?.subject ?? "Giao tiếp");
  const [cards, setCards] = useState(modal.deck?.cards ?? []);
  const [error, setError] = useState("");

  function addBlankCard() {
    setCards((cur) => [...cur, { id: makeId(), question: "", answer: "", explanation: "" }]);
  }

  function updateCard(id, key, value) {
    setCards((cur) => cur.map((card) => (card.id === id ? { ...card, [key]: value } : card)));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return setError("Hãy nhập tên bộ thẻ.");
    const cleaned = cards.map((card) => ({
      ...card,
      question: card.question.trim(),
      answer: card.answer.trim(),
      explanation: (card.explanation || "").trim(),
    }));
    if (cleaned.some((card) => !card.question || !card.answer)) {
      return setError("Mỗi thẻ cần có đủ từ tiếng Anh và nghĩa tiếng Việt.");
    }
    if (modal.type === "deck") {
      onSaveDeck({
        id: makeId(),
        name: name.trim(),
        subject: subject.trim() || "Tiếng Anh",
        color: ["primary", "secondary", "tertiary"][decksCount % 3],
        cards: cleaned,
      });
      return;
    }
    onUpdateDeck({
      ...modal.deck,
      name: name.trim(),
      subject: subject.trim() || "Tiếng Anh",
      cards: cleaned,
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal-sheet wide" role="dialog" aria-modal="true" aria-labelledby="editor-modal-title">
        <div className="modal-head">
          <div className="modal-head-left">
            <span className="modal-head-icon"><Edit3 size={18} /></span>
            <h3 id="editor-modal-title">{modal.type === "edit" ? "Chỉnh sửa bộ thẻ" : "Tạo bộ thẻ mới"}</h3>
          </div>
          <button className="icon-btn-round" onClick={onClose} aria-label="Đóng"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="field-grid-2">
            <label className="field-group">
              <span className="field-label">Tên bộ thẻ</span>
              <input className="field-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Tiếng Anh công sở" maxLength={70} />
            </label>
            <label className="field-group">
              <span className="field-label">Chủ đề</span>
              <input className="field-input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Ví dụ: Giao tiếp, Du lịch" maxLength={40} />
            </label>
          </div>

          <div className="section-header">
            <strong style={{ fontSize: 14 }}>Từ vựng ({cards.length})</strong>
            <button type="button" className="btn-outline-sm" onClick={addBlankCard}>
              <Plus size={14} /> Thêm từ mới
            </button>
          </div>

          <div className="editor-cards-list">
            {cards.map((card, index) => (
              <div className="editor-card-box" key={card.id}>
                <div className="ai-draft-head">
                  <span className="ai-draft-num">Từ {String(index + 1).padStart(2, "0")}</span>
                  <button type="button" className="draft-icon-btn danger" onClick={() => setCards((cur) => cur.filter((c) => c.id !== card.id))} aria-label="Xóa thẻ">
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="field-grid-2">
                  <input className="field-input" value={card.question} onChange={(e) => updateCard(card.id, "question", e.target.value)} placeholder="Từ / cụm từ tiếng Anh" maxLength={220} />
                  <input className="field-input" value={card.answer} onChange={(e) => updateCard(card.id, "answer", e.target.value)} placeholder="Nghĩa tiếng Việt" maxLength={300} />
                </div>
                <input className="field-input" value={card.explanation || ""} onChange={(e) => updateCard(card.id, "explanation", e.target.value)} placeholder="Phiên âm & ví dụ (không bắt buộc)" maxLength={400} />
              </div>
            ))}
            {!cards.length && (
              <div className="empty-box" style={{ padding: 18 }}>
                <p>Chưa có thẻ nào. Bạn có thể lưu bộ thẻ trước rồi dùng AI thêm từ sau.</p>
              </div>
            )}
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="modal-footer">
            <button type="button" className="btn-ghost" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-primary-sm">
              <span>{modal.type === "edit" ? "Lưu thay đổi" : "Tạo bộ thẻ"}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default App;
