/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  FileText,
  Settings,
  AlertCircle,
  Activity,
  Clock,
  Briefcase,
  Play,
  RotateCcw,
  Sparkles,
  Search,
  BookOpen,
  Plus,
  X,
  PlusCircle,
  ArrowRight,
  Database,
  History,
  Languages,
  ArrowUpRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TRANSCRIPT_TEMPLATES, TranscriptTemplate } from "./data/templates";
import { MeetingMinutesData } from "./types";
import SavedMinutesList from "./components/SavedMinutesList";
import MinutesView from "./components/MinutesView";

export default function App() {
  const [transcript, setTranscript] = useState("");
  const [tone, setTone] = useState<"formal" | "noun_bullet">("formal");
  const [preservedTerms, setPreservedTerms] = useState<string[]>(["SLA", "NDA", "REST API", "GCP", "CAC", "ROAS"]);
  const [termInput, setTermInput] = useState("");
  const [customRules, setCustomRules] = useState("");

  // Tracking API states
  const [analyzing, setAnalyzing] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeMinutes, setActiveMinutes] = useState<MeetingMinutesData | null>(null);

  // Stored list state
  const [savedMinutes, setSavedMinutes] = useState<MeetingMinutesData[]>([]);

  // Real-time audio mode states
  const [activeTabLeft, setActiveTabLeft] = useState<"text" | "live">("text");
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedTime, setElapsedTime] = useState("00:00");
  const [recordingStartTime, setRecordingStartTime] = useState<number | null>(null);
  const [liveUtterances, setLiveUtterances] = useState<Array<{
    id: string;
    timestamp: string;
    speaker: string;
    text: string;
  }>>([]);
  const [activeSpeaker, setActiveSpeaker] = useState("PM 강민수");
  const [participatingPeople, setParticipatingPeople] = useState<string[]>(["PM 강민수", "개발 장우진", "보안팀 이영희"]);
  const [newPersonInput, setNewPersonInput] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [mockIntervalId, setMockIntervalId] = useState<any>(null);
  const [micSupported, setMicSupported] = useState(true);

  // Manual utterance entry states
  const [manualSpeaker, setManualSpeaker] = useState("PM 강민수");
  const [manualText, setManualText] = useState("");

  const mockTranscriptScript = [
    { speaker: "PM 강민수", text: "여러분 안녕하세요. 오늘 프로젝트 Launch 일정이 코앞이라, 남은 핵심 API 스케줄을 점검하고 배포 마일스톤을 최종 점검하고자 합니다." },
    { speaker: "개발 장우진", text: "네 PM님. React 프론트엔드 대시보드의 메인 화면은 전부 설계가 끝났습니다. 다만, Vite 빌드 시 HMR(Hot Module Replacement) 이슈가 일부 감지되어 로컬 리프레시를 수동 보완하는 버그가 있습니다." },
    { speaker: "PM 강민수", text: "아, 그 이슈는 로컬 테스트 지연을 유발할 수 있겠네요. 혹시 이번 주말까지 해결이 가능하시겠습니까?" },
    { speaker: "개발 장우진", text: "네, esbuild와 tsx 트랜스파일 종속성을 재조정하여 내일 금요일 영업시간 내에 완벽히 조치하겠습니다. 관련 소스코드는 깃헙 Dev 브랜치에 올려 두겠습니다." },
    { speaker: "보안팀 이영희", text: "보안팀 이슈도 있습니다. GCP Cloud Run 컨테이너 환경으로 올리기 전에, 솔루션 연동 취약점 점검과 NDA 합의 문서 최종 검토를 끝마쳐야 합니다." },
    { speaker: "PM 강민수", text: "맞습니다. NDA 서명은 클라이언트 기업과 협의 완료되었나요?" },
    { speaker: "보안팀 이영희", text: "이번 주 화요일에 최종 날인 처리 완료했습니다. 다만 REST API 단의 인증 헤더 무결성 서명 검수가 모레 주말 전에 통과되어야 합니다." },
    { speaker: "개발 장우진", text: "인증 무결성 검증은 제가 내일 오전 10시까지 테스트 배포 후, 영희님께 바로 연동 확인 메일을 발송해 드리겠습니다." },
    { speaker: "보안팀 이영희", text: "좋습니다. 검토한 후 즉시 GCP에 정식 릴리즈 가능 마크 승인을 기재하겠습니다." },
    { speaker: "PM 강민수", text: "완벽합니다. 화요일 자정에 정식 론칭하고, 마케팅 광고 집행 CTR을 확인하며 DAU가 오르는 동향을 모니터링하겠습니다. 모두 수고하셨습니다." }
  ];

  // Step-by-step reassurance tracking steps
  const analysisSteps = [
    { title: "회의 데이터 확인 부스", desc: "사용자 스크립트 무결성 검증 및 음성 패턴 분석" },
    { title: "비즈니스 지표 보존화", desc: "지정된 CAC, LTV, NDA 등 고유 어휘 패턴 분리 및 이중 보존 적용" },
    { title: "회의록 소음 정화 (Noise Filter)", desc: "추임새, 의미 없는 사담, 오인식 문맥 및 중복 데이터 완벽 정제" },
    { title: "화자 및 안건 매핑 (Diarization)", desc: "발언 관계 분석 및 목소리 주체별 기여도/역할 정밀 구조화" },
    { title: "핵심 의사결정 엄격 심사", desc: "제안 사항과 확정 합의 사항을 완벽히 필터링 및 근거 교환" },
    { title: "실행 계획 및 과제 기한 수립", desc: "담당자(Owner)와 기한(Deadline)의 사실 기반 투명 연동 점검" },
    { title: "잠재적 리스크 및 위협 산출", desc: "인프라, 대외협력, 공기 일정 및 실 무가성 한계 이슈 사전 예측" },
    { title: "최종 문서 정렬 및 신뢰도 마킹", desc: "신뢰도 고저에 따른 UNCERTAIN 경고 수록 및 최종 검수 문서화" }
  ];

  // Check microphone speech recognition support on mount
  useEffect(() => {
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionClass) {
      setMicSupported(false);
    }
  }, []);

  // Running timer for live transcription
  useEffect(() => {
    let timer: any;
    if (isRecording && recordingStartTime) {
      timer = setInterval(() => {
        const diff = Date.now() - recordingStartTime;
        const secs = Math.floor(diff / 1000) % 60;
        const mins = Math.floor(diff / 60000);
        setElapsedTime(`${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`);
      }, 1000);
    } else {
      setElapsedTime("00:00");
    }
    return () => clearInterval(timer);
  }, [isRecording, recordingStartTime]);

  // SpeechRecognition loop
  useEffect(() => {
    let recognition: any = null;
    if (isRecording) {
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognitionClass) {
        recognition = new SpeechRecognitionClass();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "ko-KR";

        recognition.onresult = (event: any) => {
          let finalTranscript = "";
          let interim = "";

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            } else {
              interim += event.results[i][0].transcript;
            }
          }

          if (interim) {
            setInterimTranscript(interim);
          }

          if (finalTranscript.trim()) {
            const timeStr = recordingStartTime 
              ? (() => {
                  const diff = Date.now() - recordingStartTime;
                  const secs = Math.floor(diff / 1000) % 60;
                  const mins = Math.floor(diff / 60000);
                  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
                })()
              : "00:00";

            setLiveUtterances((prev) => [
              ...prev,
              {
                id: "utt_" + Math.random().toString(36).substr(2, 9),
                timestamp: timeStr,
                speaker: activeSpeaker,
                text: finalTranscript.trim()
              }
            ]);
            setInterimTranscript("");
          }
        };

        recognition.onend = () => {
          if (isRecording) {
            try {
              recognition.start();
            } catch (err) {
              console.warn("Speech recognition restart failed:", err);
            }
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
        };

        try {
          recognition.start();
        } catch (err) {
          console.error("Speech recognition start issue:", err);
        }
      }
    }

    return () => {
      if (recognition) {
        try {
          recognition.onend = null;
          recognition.stop();
        } catch (e) {
          console.warn("Speech recognition stop issue:", e);
        }
      }
    };
  }, [isRecording, activeSpeaker, recordingStartTime]);

  // Toggle live recording state
  const handleToggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      setRecordingStartTime(null);
    } else {
      stopSimulation();
      setLiveUtterances([]);
      setInterimTranscript("");
      setIsRecording(true);
      setRecordingStartTime(Date.now());
    }
  };

  // Run AI minutes calculation based on the cumulative real-time conversation utterances
  const startLiveAnalysis = async (customUtterances?: typeof liveUtterances) => {
    const listToCompile = customUtterances || liveUtterances;
    if (listToCompile.length === 0) {
      setErrorMessage("기록된 실시간 음성 속기 내용이 존재하지 않습니다. 마이크 녹음 혹은 시뮬레이션을 시작하십시오.");
      return;
    }

    setAnalyzing(true);
    setErrorMessage("");
    setActiveMinutes(null);

    // Format transcript into required real-time structured string
    const compiled = listToCompile
      .map((item) => `[${item.timestamp}] ${item.speaker}: ${item.text}`)
      .join("\n");

    try {
      const response = await fetch("/api/analyze-meeting", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transcript: compiled,
          tone: tone,
          preservedTerms: preservedTerms,
          customRules: customRules.trim() || undefined,
        }),
      });

      const resultData = await response.json();

      if (!response.ok) {
        throw new Error(resultData.error || resultData.details || "알 수 없는 전산 서버 응답 오류");
      }

      const newList = [resultData, ...savedMinutes];
      saveToLocalStorage(newList);
      setActiveMinutes(resultData);
    } catch (err: any) {
      console.error("실시간 속기 분석 오류:", err);
      setErrorMessage(err.message || "실시간 속기 분할 가공 과정에 응답 지연 오류가 발생했습니다.");
    } finally {
      setAnalyzing(false);
    }
  };

  // Run simulations
  const startSimulation = () => {
    if (mockIntervalId) {
      clearInterval(mockIntervalId);
    }
    setIsRecording(false);
    setRecordingStartTime(null);
    setInterimTranscript("");

    // Push the first block immediately
    const firstObj = {
      id: "utt_0",
      timestamp: "00:01",
      speaker: mockTranscriptScript[0].speaker,
      text: mockTranscriptScript[0].text
    };
    
    setLiveUtterances([firstObj]);
    let index = 1;
    setErrorMessage("");
    setActiveMinutes(null);

    const interval = setInterval(() => {
      if (index < mockTranscriptScript.length) {
        const item = mockTranscriptScript[index];
        const nextSecs = 1 + index * 14;
        const mins = Math.floor(nextSecs / 60);
        const secs = nextSecs % 60;
        const timestampStr = `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;

        setLiveUtterances((prev) => [
          ...prev,
          {
            id: "utt_" + index,
            timestamp: timestampStr,
            speaker: item.speaker,
            text: item.text
          }
        ]);
        index++;
      } else {
        clearInterval(interval);
        setMockIntervalId(null);
        // Completed - auto run analysis on final cumulative stream
        setLiveUtterances((curr) => {
          startLiveAnalysis(curr);
          return curr;
        });
      }
    }, 4000);

    setMockIntervalId(interval);
  };

  const stopSimulation = () => {
    if (mockIntervalId) {
      clearInterval(mockIntervalId);
      setMockIntervalId(null);
    }
  };

  const handleAddLivePerson = () => {
    const name = newPersonInput.trim();
    if (name && !participatingPeople.includes(name)) {
      setParticipatingPeople([...participatingPeople, name]);
      setNewPersonInput("");
      setActiveSpeaker(name);
    }
  };

  const handleDeleteUtterance = (id: string) => {
    setLiveUtterances(liveUtterances.filter(u => u.id !== id));
  };

  const handleUpdateUtteranceText = (id: string, newText: string) => {
    setLiveUtterances(liveUtterances.map(u => u.id === id ? { ...u, text: newText } : u));
  };

  const handleUpdateUtteranceSpeaker = (id: string, newSpk: string) => {
    setLiveUtterances(liveUtterances.map(u => u.id === id ? { ...u, speaker: newSpk } : u));
  };

  const handleAddManualUtterance = () => {
    if (!manualText.trim()) return;
    const timeNow = new Date().toLocaleTimeString("ko-KR", { hour12: false });
    setLiveUtterances((prev) => [
      ...prev,
      {
        id: "utt_manual_" + Date.now().toString(36),
        timestamp: timeNow,
        speaker: manualSpeaker,
        text: manualText.trim()
      }
    ]);
    setManualText("");
  };

  // Load history on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("aistudio_meeting_minutes");
      if (stored) {
        setSavedMinutes(JSON.parse(stored));
      }
    } catch (e) {
      console.error("데이터 로드 중 예외가 감출되었습니다", e);
    }
  }, []);

  // Cleanup simulation interval on unmount
  useEffect(() => {
    return () => {
      if (mockIntervalId) {
        clearInterval(mockIntervalId);
      }
    };
  }, [mockIntervalId]);

  // Save changes helper
  const saveToLocalStorage = (list: MeetingMinutesData[]) => {
    localStorage.setItem("aistudio_meeting_minutes", JSON.stringify(list));
    setSavedMinutes(list);
  };

  // Step carousel intervals during generation
  useEffect(() => {
    let interval: any;
    if (analyzing) {
      interval = setInterval(() => {
        setActiveStep((prev) => (prev < analysisSteps.length - 1 ? prev + 1 : prev));
      }, 3500);
    } else {
      setActiveStep(0);
    }
    return () => clearInterval(interval);
  }, [analyzing]);

  const handleApplyPreset = (preset: TranscriptTemplate) => {
    setTranscript(preset.transcript);
    setPreservedTerms(preset.preservedTerms);
    setErrorMessage("");
    // Focus or smooth scroll to editor
    const editorEl = document.getElementById("transcript-text-editor");
    editorEl?.scrollIntoView({ behavior: "smooth" });
  };

  const handleAddTerm = () => {
    const term = termInput.trim();
    if (term && !preservedTerms.includes(term)) {
      setPreservedTerms([...preservedTerms, term]);
      setTermInput("");
    }
  };

  const handleRemoveTerm = (term: string) => {
    setPreservedTerms(preservedTerms.filter((t) => t !== term));
  };

  const handleKeyPressTerm = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddTerm();
    }
  };

  const startAnalysis = async () => {
    if (!transcript.trim()) {
      setErrorMessage("회의 원본 텍스트 또는 통화 전사본을 먼저 입력하거나 하단 견본 템플릿을 선택해 주세요.");
      return;
    }

    setAnalyzing(true);
    setErrorMessage("");
    setActiveMinutes(null);

    try {
      const response = await fetch("/api/analyze-meeting", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transcript: transcript.trim(),
          tone: tone,
          preservedTerms: preservedTerms,
          customRules: customRules.trim() || undefined,
        }),
      });

      const resultData = await response.json();

      if (!response.ok) {
        throw new Error(resultData.error || resultData.details || "알 수 없는 전산 서버 응답 오류");
      }

      // Add back to locally stored listing
      const newList = [resultData, ...savedMinutes];
      saveToLocalStorage(newList);
      setActiveMinutes(resultData);
    } catch (err: any) {
      console.error("분석 에러:", err);
      setErrorMessage(err.message || "회의 정제 및 회의록 데이터 수립 중 일시 오류가 발생했습니다.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDeleteMinutes = (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const filtered = savedMinutes.filter((m) => m.id !== id);
    saveToLocalStorage(filtered);
    if (activeMinutes?.id === id) {
      setActiveMinutes(null);
    }
  };

  const handleRenameMinutes = (id: string, newTitle: string) => {
    const updated = savedMinutes.map((item) => {
      if (item.id === id) {
        return {
          ...item,
          overview: {
            ...item.overview,
            title: newTitle,
          },
        };
      }
      return item;
    });
    saveToLocalStorage(updated);
    if (activeMinutes?.id === id) {
      setActiveMinutes({
        ...activeMinutes,
        overview: {
          ...activeMinutes.overview,
          title: newTitle,
        },
      });
    }
  };

  const handleUpdateActiveMinutes = (updated: MeetingMinutesData) => {
    setActiveMinutes(updated);
    const updatedList = savedMinutes.map((m) => (m.id === updated.id ? updated : m));
    saveToLocalStorage(updatedList);
  };

  const startNewSession = () => {
    setTranscript("");
    setCustomRules("");
    setActiveMinutes(null);
    setErrorMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-transparent font-sans text-slate-100 pb-16">
      
      {/* Brand Top Header */}
      <header className="backdrop-blur-md bg-slate-950/40 border-b border-white/10 py-4 px-6 sticky top-0 z-30 shadow-lg select-none">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 text-white p-2 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/30">
              <Sparkles className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <h1 id="brand-main-heading" className="text-base font-bold text-white tracking-tight leading-none">회의록 전략가 <span className="text-blue-400 text-[10px] font-normal tracking-wider ml-1.5 uppercase">Professional AI</span></h1>
              <p className="text-[10px] text-slate-400 uppercase tracking-tighter mt-1">12-Year Senior Strategist Engine for High Precision Insights</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs self-start sm:self-auto font-mono text-slate-400 border-l border-white/10 pl-4 sm:border-l sm:pl-4">
            <Clock className="w-4 h-4 text-slate-500" />
            <span>KST: {new Date().toLocaleDateString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-8">
        
        {/* Step Loader Carousel overlay / full banner */}
        {analyzing && (
          <div className="glass-panel text-white rounded-2xl p-8 py-14 max-w-2xl mx-auto text-center space-y-6">
            <div className="relative w-16 h-16 mx-auto">
              <div className="absolute inset-0 rounded-full border-4 border-white/10"></div>
              <div className="absolute inset-0 rounded-full border-4 border-blue-500 border-t-transparent animate-spin"></div>
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-white">전문 비즈니스 정보 정제 및 가공 중</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                가독성이 흐트러진 스크립트를 정밀 스캔하여 12년차 분석 전문가의 지침에 맞게 정렬하고 있습니다. 약 15~30초 가량 소요됩니다.
              </p>
            </div>

            {/* Steps indicator */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-left max-w-md mx-auto relative overflow-hidden">
              <div className="absolute top-0 left-0 bottom-0 bg-blue-500/10" style={{ width: `${((activeStep + 1) / analysisSteps.length) * 100}%`, transition: "width 0.5s ease" }}></div>
              <div className="relative z-10 flex items-start gap-3">
                <span className="text-[11px] bg-blue-600 text-white font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                  {activeStep + 1}
                </span>
                <div>
                  <h4 className="text-xs font-bold text-white">{analysisSteps[activeStep].title}</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">{analysisSteps[activeStep].desc}</p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 font-mono tracking-wider">
              {analysisSteps.map((_, i) => (
                <span key={i} className={`w-1.5 h-1.5 rounded-full transition-colors ${i <= activeStep ? "bg-blue-500" : "bg-white/10"}`} />
              ))}
            </div>
          </div>
        )}

        {/* Content Panel */}
        {!analyzing && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Action / Inputs Shell (If not viewing active resultado or can toggle) */}
            <div className={`space-y-6 lg:col-span-8 ${activeMinutes ? "hidden lg:block lg:col-span-4" : ""}`}>
              
              {/* Core Content Box */}
              <div className="glass-panel rounded-2xl overflow-hidden shadow-2xl">
                
                {/* Advanced Tab Controller */}
                <div className="p-3 border-b border-white/10 bg-white/[0.02] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex bg-white/5 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setActiveTabLeft("text")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        activeTabLeft === "text"
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      텍스트 전본 분석
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTabLeft("live")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 relative ${
                        activeTabLeft === "live"
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Activity className={`w-3.5 h-3.5 text-emerald-400 ${isRecording || mockIntervalId ? "animate-pulse" : ""}`} />
                      실시간 음성 기록 & 동시 분석
                      {(isRecording || mockIntervalId) && (
                        <span className="absolute top-1 right-1 w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span>
                      )}
                    </button>
                  </div>
                  {activeMinutes && (
                    <button
                      onClick={startNewSession}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-white tracking-tight transition-colors self-end sm:self-auto cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      초기화
                    </button>
                  )}
                </div>

                <div className="p-5 space-y-5">
                  {/* Traditional Text Mode */}
                  {activeTabLeft === "text" && (
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">회의 녹취 텍스트 또는 전사 데이터</label>
                        <textarea
                          id="transcript-text-editor"
                          rows={14}
                          className="w-full text-xs font-sans border border-white/10 rounded-xl p-3 focus:outline-hidden focus:border-blue-500/85 focus:bg-white/10 bg-white/5 text-slate-100 placeholder-slate-400/50"
                          placeholder="다중 이견이 존재하고 중복이나 잡음이 섞인 다양한 회의 원본 스크립트를 입력하십시오. 우측/하단의 상황별 핵심 회의 견본 템플릿을 로드해 볼 수 있으며, 화자 정보 등이 누락되어 있어도 정밀하게 추론 및 보완 처리해 줍니다."
                          value={transcript}
                          onChange={(e) => {
                            setTranscript(e.target.value);
                            if (errorMessage) setErrorMessage("");
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Interactive Live Voice Mode */}
                  {activeTabLeft === "live" && (
                    <div className="space-y-4 font-sans">
                      
                      {/* Active State Header Banner */}
                      <div className="flex items-center justify-between p-3 rounded-xl border border-white/15 bg-white/[0.02]">
                        <div className="flex items-center gap-2">
                          <span className={`relative flex h-3 w-3 ${isRecording || mockIntervalId ? "block" : "hidden"}`}>
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                          </span>
                          {!isRecording && !mockIntervalId && (
                            <span className="w-3 h-3 rounded-full bg-slate-500"></span>
                          )}
                          <span className="text-xs font-bold text-slate-100 uppercase tracking-tight">
                            {isRecording ? "마이크 속기 캡처 중..." : mockIntervalId ? "회의 진행 시뮬레이션 중..." : "속기 대기 중 (Idle)"}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-blue-400 font-bold bg-blue-500/10 px-2.5 py-1 rounded-md border border-blue-500/20 flex items-center gap-1.5 select-none animate-pulse">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{elapsedTime}</span>
                        </div>
                      </div>

                      {/* Browser support warning */}
                      {!micSupported && (
                        <div className="p-3 bg-amber-950/25 border border-amber-500/30 rounded-xl text-[11px] text-amber-200 leading-relaxed leading-tighter space-y-1">
                          <p className="font-bold flex items-center gap-1 text-amber-300">
                            <AlertCircle className="w-3.5 h-3.5" /> 웹 스피치 마이크 감지 한계 사항
                          </p>
                          <p>현재 브라우저 환경에서 마이크 직접 음성 전사를 지원하지 않을 수 있습니다. <b>우측 하단의 [속기 시뮬레이터 구동]</b>을 클릭하면 실제 대화를 간격별로 가공 전사하여 뛰어난 회의록 생성 효과를 즉시 경험해 보실 수 있습니다.</p>
                        </div>
                      )}

                      {/* Active room participants management */}
                      <div className="space-y-1.5 p-3 rounded-xl border border-white/10 bg-white/[0.01]">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">현장 참석자 목록 (마우스로 화자 스위칭)</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 items-center">
                          {participatingPeople.map((person) => (
                            <button
                              key={person}
                              type="button"
                              onClick={() => setActiveSpeaker(person)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border transition-all ${
                                activeSpeaker === person
                                  ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/30 scale-105"
                                  : "bg-white/5 text-slate-300 border-white/5 hover:bg-white/10"
                              }`}
                            >
                              👤 {person}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-1.5 mt-2">
                          <input
                            type="text"
                            className="flex-1 text-xs border border-white/10 rounded p-1.5 focus:outline-hidden focus:border-blue-500 bg-white/5 text-slate-100 placeholder-slate-500"
                            placeholder="신규 참석자 추가 (예: 디자이너 수현)"
                            value={newPersonInput}
                            onChange={(e) => setNewPersonInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddLivePerson();
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleAddLivePerson}
                            className="bg-white/10 hover:bg-white/20 text-white text-xs px-3 rounded-lg flex items-center justify-center font-bold font-sans cursor-pointer transition-colors"
                          >
                            추가
                          </button>
                        </div>
                      </div>

                      {/* Live transcription scroll timeline */}
                      <div className="space-y-1.5">
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">속기 진행 스트림 타임라인 (Live Timeline)</span>
                        <div className="border border-white/10 rounded-xl bg-slate-950/40 p-4 min-h-[220px] max-h-[350px] overflow-y-auto space-y-3 scroll-smooth">
                          {liveUtterances.map((utt) => (
                            <div key={utt.id} className="p-2.5 rounded-lg bg-white/5 border border-white/5 hover:border-white/10 transition-all space-y-2 relative group/item">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-mono text-slate-500 bg-white/5 px-1.5 py-0.5 rounded border border-white/5">{utt.timestamp}</span>
                                  
                                  {/* Speaker Selector */}
                                  <select
                                    value={utt.speaker}
                                    onChange={(e) => handleUpdateUtteranceSpeaker(utt.id, e.target.value)}
                                    className="bg-transparent text-[11px] font-bold text-slate-300 focus:outline-hidden border-b border-dashed border-slate-500 cursor-pointer"
                                  >
                                    {participatingPeople.map((p) => (
                                      <option key={p} value={p} className="bg-slate-950 text-slate-100">{p}</option>
                                    ))}
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUtterance(utt.id)}
                                  className="text-slate-500 hover:text-red-400 p-0.5 rounded opacity-0 group-hover:item:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              
                              {/* Editable speech text box */}
                              <input
                                type="text"
                                value={utt.text}
                                onChange={(e) => handleUpdateUtteranceText(utt.id, e.target.value)}
                                className="w-full text-xs bg-transparent border-0 p-0 text-slate-200 focus:text-white focus:outline-hidden leading-relaxed font-sans"
                              />
                            </div>
                          ))}

                          {/* Live Interim feedback when talking */}
                          {interimTranscript && (
                            <div className="p-2 rounded-lg bg-emerald-500/5 border border-emerald-500/10 text-emerald-300 italic text-xs animate-pulse flex items-start gap-1.5">
                              <span className="shrink-0 mt-0.5">🎙️</span>
                              <span>
                                <b>{activeSpeaker}</b>: "{interimTranscript}"
                              </span>
                            </div>
                          )}

                          {liveUtterances.length === 0 && !interimTranscript && (
                            <div className="h-44 flex flex-col items-center justify-center text-center text-slate-500 space-y-2">
                              <p className="text-xs italic">음성 스트리밍 데이터가 비어 있습니다.</p>
                              <p className="text-[10px] max-w-sm leading-relaxed leading-tighter">
                                아래 [마이크 녹음 시작] 버튼으로 직접 발화를 필터링하거나, [시뮬레이션 가동]을 클릭하여 가상의 전문 회의 흐름을 롤백해서 체험하십시오!
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Manual text block injection form */}
                      <div className="p-3 bg-white/[0.01] border border-white/5 rounded-xl space-y-2.5">
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">대화 수동 직접 기재 (음성인식 보완)</span>
                        <div className="flex gap-2 items-center">
                          <select
                            value={manualSpeaker}
                            onChange={(e) => setManualSpeaker(e.target.value)}
                            className="bg-white/5 border border-white/10 rounded p-1.5 text-xs text-slate-200 cursor-pointer min-w-[90px]"
                          >
                            {participatingPeople.map((p) => (
                              <option key={p} value={p} className="bg-slate-950 text-slate-200">{p}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={manualText}
                            onChange={(e) => setManualText(e.target.value)}
                            className="flex-1 text-xs border border-white/10 rounded p-1.5 focus:outline-hidden focus:border-blue-500 bg-white/5 text-slate-100 placeholder-slate-400"
                            placeholder="직접 속기 텍스트 기재 (예: 그 부분은 제가 오늘 최종 수립 완료했습니다.)"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddManualUtterance();
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={handleAddManualUtterance}
                            className="bg-blue-600 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg cursor-pointer hover:bg-blue-500 hover:shadow-md transition-all shrink-0"
                          >
                            등록
                          </button>
                        </div>
                      </div>

                      {/* Control console row */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/10">
                        {/* Mic state toggle button */}
                        <button
                          type="button"
                          onClick={handleToggleRecording}
                          disabled={!micSupported}
                          className={`py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border cursor-pointer transition-all ${
                            isRecording
                              ? "bg-red-600 text-white border-red-650 hover:bg-red-500 shadow-lg shadow-red-600/30"
                              : "bg-emerald-600/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-600/25 disabled:opacity-40"
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full bg-current ${isRecording ? "animate-ping" : ""}`}></span>
                          {isRecording ? "마이크 속기 정지" : "마이크 녹음 시작"}
                        </button>

                        {/* Simulator state toggle button */}
                        <button
                          type="button"
                          onClick={mockIntervalId ? stopSimulation : startSimulation}
                          className={`py-2 px-3 text-xs font-bold rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                            mockIntervalId
                              ? "bg-amber-600 text-white border-amber-650 hover:bg-amber-500 shadow-lg shadow-amber-600/30"
                              : "bg-white/5 text-slate-250 border-white/10 hover:bg-white/10"
                          }`}
                        >
                          <span>🔄</span>
                          {mockIntervalId ? "시뮬레이터 중지" : "속기 시뮬레이터 구동"}
                        </button>
                      </div>

                    </div>
                  )}

                  {/* Strategic controls panel */}
                  <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-4">
                    <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                      <Settings className="w-3.5 h-3.5 text-blue-400" />
                      회의록 커스텀 스타일 및 조건 튜닝
                    </span>

                    {/* Style register selector */}
                    <div className="space-y-1.5">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">최종 문서 종결 한글 어조</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setTone("formal")}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                            tone === "formal"
                              ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/30"
                              : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10"
                          }`}
                        >
                          합쇼체 (~하십시오)
                        </button>
                        <button
                          type="button"
                          onClick={() => setTone("noun_bullet")}
                          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                            tone === "noun_bullet"
                              ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/30"
                              : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10"
                          }`}
                        >
                          명사형 종결체 (~함)
                        </button>
                      </div>
                    </div>

                    {/* Preserved high-priority technical terms */}
                    <div className="space-y-1.5">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">보존 처리될 기술/비즈니스 명칭 가이드 (Preserved Terms)</span>
                      
                      <div className="flex flex-wrap gap-1.5 p-2 bg-white/5 rounded-lg border border-white/10 min-h-[44px]">
                        {preservedTerms.map((term) => (
                          <span key={term} className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/10 border border-white/10 text-slate-200 px-2 py-0.5 rounded-md">
                            {term}
                            <button
                              type="button"
                              onClick={() => handleRemoveTerm(term)}
                              className="text-slate-400 hover:text-white transition-colors animate-fade-in"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        {preservedTerms.length === 0 && (
                          <span className="text-slate-400 text-[11px] italic self-center pl-1">보존 가이드 명칭이 없습니다.</span>
                        )}
                      </div>

                      <div className="flex gap-1.5 mt-1">
                        <input
                          type="text"
                          className="flex-1 text-xs border border-white/10 rounded p-1.5 focus:outline-hidden focus:border-blue-500 bg-white/5 text-slate-100 placeholder-slate-400/50"
                          placeholder="새 보존 명사 추가 (예: LTV, OceanBridge, AWS)"
                          value={termInput}
                          onChange={(e) => setTermInput(e.target.value)}
                          onKeyDown={handleKeyPressTerm}
                        />
                        <button
                          type="button"
                          onClick={handleAddTerm}
                          className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 rounded-lg flex items-center justify-center font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Directives prompts */}
                    <div className="space-y-1">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">수석 보좌관에게 주는 추가 배경지식 및 지침 (선택)</span>
                      <textarea
                        rows={2}
                        className="w-full text-xs border border-white/10 rounded-lg p-2 bg-white/5 text-slate-100 focus:outline-hidden focus:border-blue-500 font-sans placeholder-slate-400/50"
                        placeholder="예: 민수는 외주 프론트 개발 리드이고, 철수는 인하우스 PM입니다. SSR 이슈를 가장 엄격하게 리스크 섹션에 명시해 주세요."
                        value={customRules}
                        onChange={(e) => setCustomRules(e.target.value)}
                      />
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="p-3 bg-red-950/25 border border-red-500/30 rounded-xl text-xs text-red-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {activeTabLeft === "text" ? (
                    <button
                      onClick={startAnalysis}
                      disabled={analyzing}
                      className="w-full bg-blue-600 border border-blue-600 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 hover:bg-blue-500 active:bg-blue-700 hover:border-blue-500 transition-all cursor-pointer shadow-lg shadow-blue-600/20 disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4 text-blue-250 animate-pulse" />
                      <span>회의록 정밀 분석 및 한국어 변환 시작</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => startLiveAnalysis()}
                      disabled={analyzing || liveUtterances.length === 0}
                      className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 border border-emerald-600 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 hover:from-emerald-500 hover:to-teal-500 transition-all cursor-pointer shadow-lg shadow-emerald-600/20 disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4 text-emerald-200 animate-pulse" />
                      <span>실시간 음성회의 AI 한국어 회의록 생성</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Saved History Listing Column */}
              <div className="glass-panel rounded-2xl p-5">
                <div className="flex items-center gap-1.5 mb-4 pb-2 border-b border-white/10">
                  <Database className="w-4 h-4 text-blue-400" />
                  <h3 className="text-xs font-bold text-white uppercase tracking-tight">저장된 회의록 기록 보관소 ({savedMinutes.length})</h3>
                </div>

                <SavedMinutesList
                  items={savedMinutes}
                  selectedId={activeMinutes?.id || null}
                  onSelect={(item) => {
                    setActiveMinutes(item);
                    // Load into raw input as well for tweak fallback but keep overview
                    setTranscript(item.overview.title); // or fallback
                    window.scrollTo({ top: 380, behavior: "smooth" });
                  }}
                  onDelete={handleDeleteMinutes}
                  onRename={handleRenameMinutes}
                />
              </div>

            </div>

            {/* Right Active Dashboard Workspace Output */}
            <div className={`lg:col-span-8 ${activeMinutes ? "lg:col-span-8" : "hidden lg:block lg:col-span-4"}`}>
              {activeMinutes ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium font-mono">
                      <History className="w-4 h-4 text-blue-400" />
                      <span>HEALTH ACTIVE WORKSPACE DASHBOARD</span>
                    </div>
                    
                    <button
                      onClick={startNewSession}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-blue-600 text-white hover:bg-blue-500 rounded-lg font-bold transition-all cursor-pointer print:hidden shadow-lg shadow-blue-600/30"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      새 회의록 작성
                    </button>
                  </div>

                  <MinutesView
                    data={activeMinutes}
                    onUpdate={handleUpdateActiveMinutes}
                  />
                </div>
              ) : (
                /* Preset Cards / Guidelines dashboard when empty */
                <div className="space-y-6">
                  <div className="p-5 bg-white/5 border border-white/10 text-white rounded-2xl relative overflow-hidden backdrop-blur-xl">
                    <div className="absolute -bottom-8 -right-8 w-44 h-44 bg-blue-500 rounded-full blur-3xl opacity-20"></div>
                    <div className="relative z-10 space-y-2">
                      <div className="inline-flex items-center gap-1 text-[10px] font-mono tracking-widest text-blue-300 uppercase bg-white/5 border border-white/10 rounded-full px-2 py-0.5">
                        <Languages className="w-3 h-3" /> auto-check-in active
                      </div>
                      <h3 className="text-base font-bold text-white tracking-tight leading-snug">
                        사전 제작된 업무 협업 상황 프리셋 목록
                      </h3>
                      <p className="text-xs text-slate-400 max-w-lg leading-relaxed font-sans">
                        처음이신가요? 밑의 세 가지 실제 비즈니스 시나리오 중 하나를 클릭해 즉시 정교한 수준의 AI 한국어 회의록 가공 효과를 확인해 볼 수 있습니다.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    {TRANSCRIPT_TEMPLATES.map((preset) => (
                      <div
                        key={preset.id}
                        onClick={() => handleApplyPreset(preset)}
                        className="group border border-white/10 rounded-2xl bg-white/5 backdrop-blur-md p-5 cursor-pointer text-left hover:border-blue-500/80 hover:bg-white/10 transition-all relative overflow-hidden"
                      >
                        <div className="flex justify-between items-start gap-3">
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-white/10 text-slate-300 font-sans border border-white/5">
                              {preset.category}
                            </span>
                            <h4 className="text-sm font-bold text-slate-100 group-hover:text-white transition-colors">
                              {preset.title}
                            </h4>
                            <p className="text-xs text-slate-400 leading-relaxed max-w-xl font-sans">
                              {preset.description}
                            </p>
                          </div>
                          
                          <span className="shrink-0 p-1 bg-white/5 border border-white/10 rounded-lg group-hover:bg-blue-600 group-hover:border-blue-600 group-hover:text-white transition-all">
                            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-white/10">
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mr-1 self-center font-mono">보존 명사:</span>
                          {preset.preservedTerms.map((term) => (
                            <span key={term} className="text-[10px] font-mono font-bold bg-white/5 text-slate-300 border border-white/10 px-1.5 rounded">
                              {term}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

      </main>
    </div>
  );
}
