/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  FileText,
  User,
  Calendar,
  Layers,
  CheckSquare,
  AlertTriangle,
  HelpCircle,
  TrendingUp,
  ShieldCheck,
  Copy,
  Download,
  Printer,
  Check,
  Plus,
  Trash2,
  Edit2,
  Save,
  Clock,
  Briefcase,
  Activity
} from "lucide-react";
import { MeetingMinutesData, ActionItem, Decision, SpeakerDiscussion, KeyDiscussionPoint, NextStep, ConfidenceNote, RiskAndIssue } from "../types";
import { motion, AnimatePresence } from "motion/react";

interface MinutesViewProps {
  data: MeetingMinutesData;
  onUpdate: (updated: MeetingMinutesData) => void;
}

type TabType = "all" | "overview" | "speakers" | "decisions" | "actions" | "risks" | "qa";

export default function MinutesView({ data, onUpdate }: MinutesViewProps) {
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [copied, setCopied] = useState(false);
  const [showNotification, setShowNotification] = useState("");

  // Edit states
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [metaTitle, setMetaTitle] = useState(data.overview.title);
  const [metaDateTime, setMetaDateTime] = useState(data.overview.dateTime);
  const [metaPurpose, setMetaPurpose] = useState(data.overview.purpose);
  const [metaParticipants, setMetaParticipants] = useState(data.overview.participants.join(", "));
  const [metaAgenda, setMetaAgenda] = useState(data.overview.mainAgenda.join("\n"));

  // Track dynamic changes of raw state
  useEffect(() => {
    setMetaTitle(data.overview.title);
    setMetaDateTime(data.overview.dateTime);
    setMetaPurpose(data.overview.purpose);
    setMetaParticipants(data.overview.participants.join(", "));
    setMetaAgenda(data.overview.mainAgenda.join("\n"));
  }, [data]);

  const triggerNotification = (message: string) => {
    setShowNotification(message);
    setTimeout(() => {
      setShowNotification("");
    }, 2500);
  };

  // Convert current state back into professional markdown content
  const generateMarkdown = (): string => {
    let md = `# [회의록] ${data.overview.title}\n\n`;

    md += `## 1. 회의 개요\n\n`;
    md += `| 항목 | 내용 |\n`;
    md += `| --- | --- |\n`;
    md += `| **회의명** | ${data.overview.title} |\n`;
    md += `| **일시 및 장소** | ${data.overview.dateTime} |\n`;
    md += `| **참석자** | ${data.overview.participants.join(", ")} |\n`;
    md += `| **회의 목적** | ${data.overview.purpose} |\n`;
    md += `| **주요 의제** | ${data.overview.mainAgenda.join(" / ")} |\n\n`;

    md += `## 2. 요약본 (Executive Summary)\n\n`;
    data.executiveSummary.forEach((item) => {
      md += `- ${item}\n`;
    });
    md += `\n`;

    md += `## 3. 참석자별 주요 대화 요약\n\n`;
    data.speakerDiscussions.forEach((sd) => {
      md += `### ■ ${sd.speaker}${sd.role && sd.role !== "Not specified" ? ` (${sd.role})` : ""}\n`;
      if (sd.opinions.length > 0) {
        md += `* **핵심 의견**: ${sd.opinions.map(o => `"${o}"`).join(", ")}\n`;
      }
      if (sd.proposals.length > 0) {
        md += `* **제안 사항**: ${sd.proposals.map(p => `"${p}"`).join(", ")}\n`;
      }
      if (sd.concerns.length > 0) {
        md += `* **우려/제약**: ${sd.concerns.map(c => `"${c}"`).join(", ")}\n`;
      }
      if (sd.commitments.length > 0) {
        md += `* **조치 이행 약속**: ${sd.commitments.map(co => `"${co}"`).join(", ")}\n`;
      }
      md += `\n`;
    });

    md += `## 4. 핵심 논의 주제 (Key Discussion Points)\n\n`;
    data.keyDiscussionPoints.forEach((point) => {
      md += `### ${point.topic}\n`;
      md += `**전후 비즈니스 배경**:\n`;
      point.context.forEach((c) => {
        md += `- ${c}\n`;
      });
      md += `**핵심 디테일 & 검토 사항**:\n`;
      point.importantDetails.forEach((id) => {
        md += `- ${id}\n`;
      });
      md += `\n`;
    });

    md += `## 5. 결정된 의사결정 사항 (Decisions Made)\n\n`;
    if (data.decisions.length === 0 || (data.decisions.length === 1 && data.decisions[0].content === "확정된 의사결정은 확인되지 않았습니다.")) {
      md += `_확정된 의사결정은 확인되지 않았습니다._\n\n`;
    } else {
      data.decisions.forEach((dec) => {
        md += `${dec.no}. **${dec.content}**\n`;
        if (dec.context) md += `   - **도출 배경**: ${dec.context}\n`;
        if (dec.dependencies && dec.dependencies !== "Not specified") md += `   - **종속 조건/한계**: ${dec.dependencies}\n`;
        md += `\n`;
      });
    }

    md += `## 6. 실행 계획 (Action Items)\n\n`;
    md += `| No. | 담당 업무 | 담당자 | 완료 기한 | 진행 상태 및 특이사항 |\n`;
    md += `| --- | --- | --- | --- | --- |\n`;
    data.actionItems.forEach((ai) => {
      md += `| ${ai.no} | ${ai.task} | ${ai.owner} | ${ai.deadline} | ${ai.status} |\n`;
    });
    md += `\n`;

    md += `## 7. 리스크 및 보안 이슈 관리\n\n`;
    const issues = data.risksAndIssues.filter(r => r.type === "CONFIRMED_ISSUE");
    const risks = data.risksAndIssues.filter(r => r.type === "POTENTIAL_RISK");

    md += `### [확정된 장벽 또는 위협 요소]\n`;
    if (issues.length === 0) md += `- 특이사항 없음\n`;
    issues.forEach((item) => {
      md += `- ${item.content} (심도: ${item.riskLevel || "Not specified"}${item.source && item.source !== "Not specified" ? `, 출처: ${item.source}` : ""})\n`;
    });
    md += `\n`;

    md += `### [잠재적 리스크 분석]\n`;
    if (risks.length === 0) md += `- 특이사항 없음\n`;
    risks.forEach((item) => {
      md += `- ${item.content} (수준: ${item.riskLevel || "Not specified"}${item.source && item.source !== "Not specified" ? `, 원인: ${item.source}` : ""})\n`;
    });
    md += `\n`;

    md += `## 8. 미해결 과제 (Open Questions)\n\n`;
    if (data.openQuestions.length === 0) {
      md += `_- 회의에서 감지된 미해결 안건이 배정되지 않았습니다._\n\n`;
    } else {
      data.openQuestions.forEach((oq) => {
        md += `- ${oq}\n`;
      });
      md += `\n`;
    }

    md += `## 9. 후속 마일스톤 (Next Steps)\n\n`;
    data.nextSteps.forEach((ns) => {
      md += `- **${ns.stepName}**${ns.notes ? `: ${ns.notes}` : ""}\n`;
    });
    md += `\n`;

    md += `## 10. 신뢰도 평가 참고사항 (Confidence & Quality Assurance Notes)\n\n`;
    if (data.confidenceNotes.length === 0) {
      md += `_- 작성된 회의록은 완전한 정보에 근거하여 생성되었습니다._\n\n`;
    } else {
      data.confidenceNotes.forEach((cn) => {
        md += `- **대상 화제**: ${cn.topic}\n`;
        md += `  - **불확실성 및 세부 근거**: ${cn.uncertaintyExplanation}\n`;
      });
    }

    return md;
  };

  const handleCopy = async () => {
    try {
      const text = generateMarkdown();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      triggerNotification("클립보드에 마크다운 회의록이 복사되었습니다!");
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      triggerNotification("복사에 실패했습니다.");
    }
  };

  const handleDownload = () => {
    const text = generateMarkdown();
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    // Format sanitized filename
    const sanitizedTitle = data.overview.title.replace(/[^a-zA-Z0-9가-힣\s]/g, "");
    link.setAttribute("download", `${sanitizedTitle}_회의록.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerNotification("회의록 파일을 다운로드 하였습니다!");
  };

  const handlePrint = () => {
    window.print();
  };

  // Content modifiers for user personalization
  const saveMetadataChanges = () => {
    const updated = {
      ...data,
      overview: {
        title: metaTitle,
        dateTime: metaDateTime,
        purpose: metaPurpose,
        participants: metaParticipants.split(",").map(p => p.trim()).filter(Boolean),
        mainAgenda: metaAgenda.split("\n").map(a => a.trim()).filter(Boolean),
      }
    };
    onUpdate(updated);
    setIsEditingMetadata(false);
    triggerNotification("회의 기본 개요가 수정 저장되었습니다!");
  };

  const handleToggleActionCompleted = (no: number) => {
    const updatedActions = data.actionItems.map((item) => {
      if (item.no === no) {
        const isCompleted = item.status === "완료됨" || item.status === "Completed";
        return {
          ...item,
          status: isCompleted ? "지정 대기 (Not specified)" : "완료됨"
        };
      }
      return item;
    });
    onUpdate({ ...data, actionItems: updatedActions });
    triggerNotification("액션 아이템 상태가 업데이트되었습니다.");
  };

  const [newActionItem, setNewActionItem] = useState({ task: "", owner: "", deadline: "", status: "진행 예정" });
  const handleAddActionItem = () => {
    if (!newActionItem.task.trim()) {
      alert("해당 실행 과제명을 명확히 채워주세요.");
      return;
    }
    const maxNo = data.actionItems.reduce((acc, curr) => Math.max(acc, curr.no), 0);
    const newItem: ActionItem = {
      no: maxNo + 1,
      task: newActionItem.task,
      owner: newActionItem.owner.trim() || "Not specified",
      deadline: newActionItem.deadline.trim() || "Not specified",
      status: newActionItem.status
    };
    onUpdate({
      ...data,
      actionItems: [...data.actionItems, newItem]
    });
    setNewActionItem({ task: "", owner: "", deadline: "", status: "진행 예정" });
    triggerNotification("새로운 실행 계획(Action Item)이 생성 추가되었습니다!");
  };

  const handleRemoveActionItem = (no: number) => {
    onUpdate({
      ...data,
      actionItems: data.actionItems.filter(ai => ai.no !== no).map((item, index) => ({ ...item, no: index + 1 }))
    });
    triggerNotification("실행 계획이 삭제되었습니다.");
  };

  const [newDecision, setNewDecision] = useState({ content: "", context: "", dependencies: "" });
  const handleAddDecision = () => {
    if (!newDecision.content.trim()) return;
    const maxNo = data.decisions.reduce((acc, curr) => Math.max(acc, curr.no), 0);
    const newItem: Decision = {
      no: maxNo + 1,
      content: newDecision.content,
      context: newDecision.context || undefined,
      dependencies: newDecision.dependencies || undefined
    };
    // If the list only has the empty message, remote it
    const filteredDecisions = data.decisions.filter(d => d.content !== "확정된 의사결정은 확인되지 않았습니다.");
    onUpdate({
      ...data,
      decisions: [...filteredDecisions, newItem]
    });
    setNewDecision({ content: "", context: "", dependencies: "" });
    triggerNotification("의사결정 사항이 추가 기록되었습니다!");
  };

  const handleRemoveDecision = (no: number) => {
    const kept = data.decisions.filter(d => d.no !== no).map((d, index) => ({ ...d, no: index + 1 }));
    onUpdate({
      ...data,
      decisions: kept.length > 0 ? kept : [{ no: 1, content: "확정된 의사결정은 확인되지 않았습니다." }]
    });
    triggerNotification("의사결정 사항이 삭제되었습니다.");
  };

  return (
    <div id="meeting-minutes-workspace" className="space-y-6">
      {/* Alert notifications banner */}
      <AnimatePresence>
        {showNotification && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-50 bg-slate-950/85 backdrop-blur-md text-white text-xs px-4 py-2.5 rounded-xl shadow-xl border border-white/10 flex items-center gap-2"
          >
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{showNotification}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share / Action Command Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl gap-3 shadow-lg select-none">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-400" />
          <div>
            <span className="text-xs text-slate-400 font-mono tracking-wide">DOCUMENT STATUS</span>
            <span className="text-xs bg-emerald-500/10 text-emerald-300 select-none font-semibold px-2 py-0.5 rounded-full ml-2 border border-emerald-500/20">
              STAKEHOLDER-READY
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-auto">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 font-medium hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors cursor-pointer"
            title="마크다운 복사"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            <span>클립보드 복사</span>
          </button>
          
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 font-medium hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors cursor-pointer"
            title="마크다운 다운로드"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>파일 저장 (.md)</span>
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-200 font-medium hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg transition-colors cursor-pointer"
            title="인쇄 및 PDF로 저장"
          >
            <Printer className="w-3.5 h-3.5 text-slate-400" />
            <span>인쇄 및 PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Area Card Wrapper */}
      <div className="glass-panel rounded-2xl overflow-hidden print:border-0 print:shadow-none print:bg-white print:text-slate-900">
        
        {/* Document Header & Basic Details Section */}
        <div className="p-6 bg-white/[0.02] border-b border-white/10 text-white relative overflow-hidden backdrop-blur-xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500 rounded-full blur-3xl opacity-10 transform translate-x-12 -translate-y-12"></div>
          
          <div className="relative z-10">
            <div className="flex items-center gap-1.5 mb-2.5">
              <span className="text-[10px] bg-white/10 border border-white/10 text-slate-300 px-2 py-0.5 rounded-sm font-mono tracking-widest uppercase">OFFICIAL MEETING MINUTES</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-sm font-semibold border border-emerald-500/30">Korean Register verified</span>
            </div>

            {isEditingMetadata ? (
              <div className="space-y-3.5 max-w-2xl bg-slate-950/80 p-4 rounded-xl border border-white/10 text-slate-200 shadow-2xl">
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">회의 제목</label>
                  <input
                    type="text"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    className="w-full text-sm font-medium bg-slate-900 border border-white/10 rounded px-2.5 py-1 text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">일시 및 장소</label>
                    <input
                      type="text"
                      value={metaDateTime}
                      onChange={(e) => setMetaDateTime(e.target.value)}
                      className="w-full text-xs bg-slate-900 border border-white/10 rounded px-2.5 py-1 text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">참석자 (쉼표 구분)</label>
                    <input
                      type="text"
                      value={metaParticipants}
                      onChange={(e) => setMetaParticipants(e.target.value)}
                      className="w-full text-xs bg-slate-900 border border-white/10 rounded px-2.5 py-1 text-white focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">회의 목적</label>
                  <input
                    type="text"
                    value={metaPurpose}
                    onChange={(e) => setMetaPurpose(e.target.value)}
                    className="w-full text-xs bg-slate-900 border border-white/10 rounded px-2.5 py-1 text-white focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 font-bold mb-1">핵심 의제 리스트 (줄바꿈 구분)</label>
                  <textarea
                    rows={3}
                    value={metaAgenda}
                    onChange={(e) => setMetaAgenda(e.target.value)}
                    className="w-full text-xs bg-slate-900 border border-white/10 rounded px-2.5 py-1 text-white focus:outline-hidden focus:border-blue-500 font-sans"
                  />
                </div>
                <div className="flex items-center gap-1.5 justify-end pt-1.5">
                  <button
                    onClick={() => setIsEditingMetadata(false)}
                    className="px-3 py-1 text-xs text-slate-300 hover:text-white hover:bg-white/10 rounded transition-all"
                  >
                    취소
                  </button>
                  <button
                    onClick={saveMetadataChanges}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs bg-blue-600 text-white hover:bg-blue-500 rounded font-medium transition-all shadow-md shadow-blue-600/30"
                  >
                    <Save className="w-3 h-3" />
                    수정 완료
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white font-sans max-w-3xl leading-snug">
                    {data.overview.title}
                  </h2>
                  <button
                    onClick={() => setIsEditingMetadata(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] bg-white/5 text-slate-300 hover:text-white rounded border border-white/15 font-medium transition-all print:hidden"
                  >
                    <Edit2 className="w-3 h-3" />
                    내용 변경
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-4 gap-x-6 pt-2 text-slate-300 text-xs border-t border-white/10">
                  <div className="flex items-start gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10px] text-slate-500 font-bold uppercase font-mono">DATE & TIME</span>
                      <span className="font-medium text-slate-200">{data.overview.dateTime}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <User className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10px] text-slate-500 font-bold uppercase font-mono">PARTICIPANTS</span>
                      <span className="font-medium text-slate-200">{data.overview.participants.join(", ")}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Briefcase className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="block text-[10px] text-slate-500 font-bold uppercase font-mono">PURPOSE</span>
                      <span className="font-medium text-slate-200 line-clamp-2">{data.overview.purpose}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white/5 p-3 rounded-lg border border-white/10 text-slate-400 text-xs">
                  <span className="font-semibold text-slate-300 block mb-1">MAIN AGENDA (주요 의제)</span>
                  <div className="flex flex-wrap gap-2">
                    {data.overview.mainAgenda.map((agenda, i) => (
                      <span key={i} className="bg-white/10 border border-white/15 text-slate-200 text-[11px] font-medium px-2 py-0.5 rounded-sm">
                        {agenda}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic View Tab Filter (For digital workspace browsing) - hidden in print */}
        <div className="border-b border-white/10 bg-white/[0.02] flex flex-wrap gap-1 px-4 py-2 print:hidden">
          {[
            { id: "all", label: "전체 보기" },
            { id: "overview", label: "요약 보고" },
            { id: "speakers", label: "화자별 의견" },
            { id: "decisions", label: "의사결정" },
            { id: "actions", label: "Action Item" },
            { id: "risks", label: "위험 및 신뢰도" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold tracking-tight transition-all cursor-pointer ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-600/25"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main Sections render block */}
        <div className="p-6 space-y-8 max-h-[85vh] overflow-y-auto">

          {/* Section 2: Executive Summary */}
          {(activeTab === "all" || activeTab === "overview") && (
            <div className="space-y-3.5 print:break-inside-avoid">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                <FileText className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">2. 요약본 (Executive Summary)</h3>
              </div>
              <ul className="space-y-2.5">
                {data.executiveSummary.map((bullet, index) => (
                  <li key={index} className="flex items-start gap-2.5">
                    <span className="flex items-center justify-center w-5 h-5 rounded-md bg-white/5 border border-white/10 text-slate-300 text-[11px] font-mono font-bold shrink-0 mt-0.5">
                      {index + 1}
                    </span>
                    <p className="text-xs text-slate-300 leading-relaxed font-sans">{bullet}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Section 2.5: Current Discussion Status (Live Indicator) */}
          {(activeTab === "all" || activeTab === "overview") && data.currentStatus && (
            <div className="space-y-3.5 print:break-inside-avoid">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                <Activity className="w-5 h-5 text-emerald-400 shrink-0 select-none animate-pulse" />
                <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">3. 실시간 논의 상태 (Current Discussion Status)</h3>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-mono tracking-wide px-2 py-0.5 rounded border border-emerald-500/20 uppercase font-semibold select-none animate-pulse">LIVE TRACKING</span>
              </div>
              <div className="p-4 rounded-xl border border-white/10 bg-emerald-500/5 shadow-inner">
                <p className="text-xs text-slate-300 leading-relaxed font-sans">{data.currentStatus}</p>
              </div>
            </div>
          )}

          {/* Section 3: Speaker-Based Discussion Summary */}
          {(activeTab === "all" || activeTab === "speakers") && (
            <div className="space-y-3.5 print:break-inside-avoid">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                <User className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">3. 참석자별 주요 대화 요약</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.speakerDiscussions.map((sd, i) => (
                  <div key={i} className="p-4 rounded-xl border border-white/10 bg-white/5 shadow-inner hover:border-white/20 transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 mb-3 border-b border-white/10 pb-2">
                        <span className="text-xs font-bold text-slate-100">{sd.speaker}</span>
                        {sd.role && sd.role !== "Not specified" && (
                          <span className="text-[10px] bg-white/10 border border-white/10 text-slate-300 px-1.5 py-0.5 rounded font-medium">
                            {sd.role}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2.5 text-xs text-slate-300">
                        {sd.opinions && sd.opinions.length > 0 && (
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 block tracking-wider">주요 의견</span>
                            <ul className="list-disc pl-4 space-y-0.5 text-slate-200 mt-0.5">
                              {sd.opinions.map((o, idx) => <li key={idx} className="leading-snug">{o}</li>)}
                            </ul>
                          </div>
                        )}

                        {sd.proposals && sd.proposals.length > 0 && (
                          <div>
                            <span className="text-[10px] font-semibold text-emerald-400 block tracking-wider">제안 사항</span>
                            <ul className="list-disc pl-4 space-y-0.5 text-emerald-300 mt-0.5">
                              {sd.proposals.map((p, idx) => <li key={idx} className="leading-snug">{p}</li>)}
                            </ul>
                          </div>
                        )}

                        {sd.concerns && sd.concerns.length > 0 && (
                          <div>
                            <span className="text-[10px] font-semibold text-amber-400 block tracking-wider">우려 사항</span>
                            <ul className="list-disc pl-4 space-y-0.5 text-amber-200 mt-0.5 font-sans">
                              {sd.concerns.map((c, idx) => <li key={idx} className="leading-snug">{c}</li>)}
                            </ul>
                          </div>
                        )}

                        {sd.commitments && sd.commitments.length > 0 && (
                          <div className="pt-1.5 border-t border-white/10">
                            <span className="text-[10px] font-semibold text-blue-400 block tracking-wider">이행 다짐 및 책임</span>
                            <ul className="list-disc pl-4 space-y-0.5 text-blue-200 mt-0.5 font-sans">
                              {sd.commitments.map((co, idx) => (
                                <li key={idx} className="font-medium leading-snug">{co}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 4: Key Discussion Points */}
          {(activeTab === "all" || activeTab === "overview") && (
            <div className="space-y-3.5 print:break-inside-avoid">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                <Layers className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">4. 핵심 논의 주제 (Key Topics)</h3>
              </div>

              <div className="space-y-4">
                {data.keyDiscussionPoints.map((point, index) => (
                  <div key={index} className="p-4 rounded-xl border border-white/10 hover:border-white/20 bg-white/[0.02] shadow-sm">
                    <h5 className="text-xs font-bold text-slate-100 mb-2.5 flex items-center gap-2">
                      <span className="inline-flex w-2.5 h-2.5 bg-blue-500 rounded-sm"></span>
                      {point.topic}
                    </h5>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-sans">
                      <div className="space-y-1">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">대화적 전후 배경</span>
                        <div className="space-y-1 text-slate-300 leading-relaxed bg-white/5 p-2.5 rounded-lg border border-white/5">
                          {point.context.map((c, idx) => <p key={idx}>• {c}</p>)}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-semibold text-slate-200 uppercase tracking-wider block">핵심 상세 및 논제 내용</span>
                        <div className="space-y-1 text-slate-200 leading-relaxed bg-white/[0.07] p-2.5 rounded-lg border border-white/10">
                          {point.importantDetails.map((det, idx) => <p key={idx}>• {det}</p>)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 5: Decisions Made */}
          {(activeTab === "all" || activeTab === "decisions") && (
            <div className="space-y-3.5 print:break-inside-avoid">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                <CheckSquare className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">5. 결정된 의사결정 사항 (Decisions Made)</h3>
              </div>

              <div className="space-y-2.5">
                {data.decisions.map((dec) => (
                  <div key={dec.no} className="flex p-3.5 rounded-xl border border-dashed border-white/[0.15] bg-white/5 gap-3 group relative hover:border-white/30">
                    <span className="text-xs font-bold text-slate-300 font-mono shrink-0 bg-white/10 border border-white/10 rounded-md w-6 h-6 flex items-center justify-center">
                      #{dec.no}
                    </span>
                    <div className="flex-1 space-y-1">
                      <p className="text-xs font-bold text-white leading-normal">{dec.content}</p>
                      {dec.context && (
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          <span className="font-semibold text-slate-500">도출 배경:</span> {dec.context}
                        </p>
                      )}
                      {dec.dependencies && dec.dependencies !== "Not specified" && (
                        <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 inline-block px-1.5 py-0.5 rounded mt-1">
                          <span className="font-semibold text-amber-400">한계/종속변수:</span> {dec.dependencies}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handleRemoveDecision(dec.no)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-400 hover:bg-white/10 rounded transition-all absolute top-2 right-2 print:hidden cursor-pointer"
                      title="결정 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {/* Add Decision Panel (Inline builder for stakeholders) */}
                <div className="p-3.5 rounded-xl border border-white/10 bg-white/5 space-y-2 print:hidden">
                  <span className="text-[10px] font-bold text-slate-400 block">정제된 의사결정 직접 수정 및 수동 추가</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      className="text-xs border border-white/10 rounded p-1.5 focus:outline-hidden focus:border-blue-500 min-w-0 bg-slate-900 text-white"
                      placeholder="의사결정된 명확한 내용..."
                      value={newDecision.content}
                      onChange={(e) => setNewDecision({ ...newDecision, content: e.target.value })}
                    />
                    <input
                      type="text"
                      className="text-xs border border-white/10 rounded p-1.5 focus:outline-hidden focus:border-blue-500 min-w-0 bg-slate-900 text-white"
                      placeholder="합의 도출의 간략 배경 (선택)..."
                      value={newDecision.context}
                      onChange={(e) => setNewDecision({ ...newDecision, context: e.target.value })}
                    />
                    <input
                      type="text"
                      className="text-xs border border-white/10 rounded p-1.5 focus:outline-hidden focus:border-blue-500 min-w-0 bg-slate-900 text-white"
                      placeholder="실행의 조건부 한계 조치 (선택)..."
                      value={newDecision.dependencies}
                      onChange={(e) => setNewDecision({ ...newDecision, dependencies: e.target.value })}
                    />
                  </div>
                  <button
                    onClick={handleAddDecision}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-blue-600 hover:bg-blue-500 text-white rounded font-semibold transition-all cursor-pointer shadow-md shadow-blue-600/30"
                  >
                    <Plus className="w-3 h-3" />
                    의사결정 수동 추가
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Section 6: Action Items Board */}
          {(activeTab === "all" || activeTab === "actions") && (
            <div className="space-y-3.5 print:break-inside-avoid">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                <CheckSquare className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">6. 실행 계획 (Action Items Tracking)</h3>
              </div>

              {/* Action Item Grid/Table */}
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-white/[0.04] border-b border-white/10 text-slate-400">
                      <th className="p-3 w-10 text-center font-bold">No.</th>
                      <th className="p-3 font-bold">구체적인 담당 업무 (Task)</th>
                      <th className="p-3 w-28 font-bold">담당자 (Owner)</th>
                      <th className="p-3 w-28 font-bold">완료 기한 (Deadline)</th>
                      <th className="p-3 w-40 font-bold">진행 상태 및 특이사항</th>
                      <th className="p-3 w-12 text-center print:hidden">X</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 bg-transparent">
                    {data.actionItems.map((item) => {
                      const isCompleted = item.status === "완료됨" || item.status === "Completed";
                      return (
                        <tr key={item.no} className={`hover:bg-white/[0.02] transition-colors ${isCompleted ? "bg-white/[0.01]" : ""}`}>
                          <td className="p-3 text-center text-slate-500 font-mono font-bold">{item.no}</td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              {/* interactive checkbox trigger for digital management */}
                              <input
                                type="checkbox"
                                checked={isCompleted}
                                onChange={() => handleToggleActionCompleted(item.no)}
                                className="w-3.5 h-3.5 rounded border-white/10 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-950 bg-slate-900 border print:hidden cursor-pointer"
                              />
                              <span className={`font-medium ${isCompleted ? "line-through text-slate-500" : "text-slate-150"}`}>
                                {item.task}
                              </span>
                            </div>
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-medium font-sans ${
                              item.owner === "Not specified"
                                ? "bg-white/5 text-slate-500 border border-white/10"
                                : "bg-white/10 text-slate-200 border border-white/10"
                            }`}>
                              {item.owner}
                            </span>
                          </td>
                          <td className="p-3 text-slate-300 font-sans">{item.deadline}</td>
                          <td className="p-3">
                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isCompleted
                                ? "text-emerald-300 bg-emerald-500/15 border border-emerald-500/25"
                                : item.status === "지정 대기 (Not specified)" || item.status === "Not specified"
                                ? "text-slate-500 bg-white/5 border border-white/10"
                                : "text-blue-300 bg-blue-400/15 border border-blue-400/25"
                            } px-2 py-0.5 rounded-full`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="p-3 text-center print:hidden">
                            <button
                              onClick={() => handleRemoveActionItem(item.no)}
                              className="p-1 text-slate-500 hover:text-red-400 rounded hover:bg-white/10 transition-colors cursor-pointer"
                              title="액션 아이템 제거"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add Action Item Form Drawer (Digital Workspace) */}
              <div className="p-4 rounded-xl border border-white/10 bg-white/5 space-y-3.5 print:hidden shadow-lg">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-blue-400" />
                  새 실행 과제(Action Item) 개설
                </span>
                
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">담당 조치 사항 (필수)</label>
                    <input
                      type="text"
                      className="w-full border border-white/10 bg-slate-900 text-white rounded p-1.5 focus:outline-hidden focus:border-blue-500"
                      placeholder="예: GCP Cloud Run 연동 취약점 리포트 발송..."
                      value={newActionItem.task}
                      onChange={(e) => setNewActionItem({ ...newActionItem, task: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">책임 담당자</label>
                    <input
                      type="text"
                      className="w-full border border-white/10 bg-slate-900 text-white rounded p-1.5 focus:outline-hidden focus:border-blue-500"
                      placeholder="예: 민수"
                      value={newActionItem.owner}
                      onChange={(e) => setNewActionItem({ ...newActionItem, owner: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-1">조치 마감 기한</label>
                    <input
                      type="text"
                      className="w-full border border-white/10 bg-slate-900 text-white rounded p-1.5 focus:outline-hidden focus:border-blue-500"
                      placeholder="예: 다음 주 화요일까지"
                      value={newActionItem.deadline}
                      onChange={(e) => setNewActionItem({ ...newActionItem, deadline: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 justify-end">
                  <button
                    onClick={handleAddActionItem}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold transition-all cursor-pointer shadow-md shadow-blue-600/30"
                  >
                    <Plus className="w-3 h-3" />
                    액션 아이템 배정 추가
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Section 7: Risks, Issues, and Concerns */}
          {(activeTab === "all" || activeTab === "risks") && (
            <div className="space-y-6 print:break-inside-avoid">
              
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                  <AlertTriangle className="w-5 h-5 text-blue-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">7. 위협적 리스크 및 인프라 우려사항</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Confirmed Active Issues */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-bold text-red-400 flex items-center gap-1">
                      <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                      확정된 장애 장벽 / 우려 요소 (Confirmed Issues)
                    </span>
                    {data.risksAndIssues.filter(r => r.type === "CONFIRMED_ISSUE").length === 0 ? (
                      <div className="p-3 text-center border border-dashed border-white/10 rounded-lg text-xs text-slate-500 bg-white/5">
                        현재 식별된 확정된 리스크가 없습니다.
                      </div>
                    ) : (
                      data.risksAndIssues
                        .filter(r => r.type === "CONFIRMED_ISSUE")
                        .map((item, index) => (
                          <div key={index} className="p-3.5 rounded-lg border border-red-550/20 bg-red-500/10 text-xs font-sans space-y-1 hover:border-red-500/30 transition-colors">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-red-300">{item.riskLevel || "MEDIUM"} RISK FLAG</span>
                              {item.source && item.source !== "Not specified" && (
                                <span className="text-[10px] text-slate-400">출처: {item.source}</span>
                              )}
                            </div>
                            <p className="text-slate-300 leading-relaxed font-sans">{item.content}</p>
                          </div>
                        ))
                    )}
                  </div>

                  {/* Potential Risks */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-bold text-indigo-400 flex items-center gap-1">
                      <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
                      잠재적 경향 및 사후 체크 대상 (Potential Risks)
                    </span>
                    {data.risksAndIssues.filter(r => r.type === "POTENTIAL_RISK").length === 0 ? (
                      <div className="p-3 text-center border border-dashed border-white/10 rounded-lg text-xs text-slate-500 bg-white/5">
                        식별된 잠재 리스크가 없습니다.
                      </div>
                    ) : (
                      data.risksAndIssues
                        .filter(r => r.type === "POTENTIAL_RISK")
                        .map((item, index) => (
                          <div key={index} className="p-3.5 rounded-lg border border-indigo-550/20 bg-indigo-500/10 text-xs font-sans space-y-1 hover:border-indigo-500/30 transition-colors">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-indigo-300">잠재 수준: {item.riskLevel || "MEDIUM"}</span>
                              {item.source && item.source !== "Not specified" && (
                                <span className="text-[10px] text-slate-400">발언/연동된 내역: {item.source}</span>
                              )}
                            </div>
                            <p className="text-slate-300 leading-relaxed font-sans">{item.content}</p>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>

              {/* Section 8: Open Questions */}
              <div className="space-y-3.5 pt-2">
                <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                  <HelpCircle className="w-5 h-5 text-blue-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">8. 해결되지 못한 아젠다 (Open Questions)</h3>
                </div>

                <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                  {data.openQuestions.length === 0 ? (
                    <p className="text-xs text-slate-400 italic font-sans">본 회의에서 추론된 미해결 질문이나 애매하게 파견된 지점은 기록되지 않았습니다.</p>
                  ) : (
                    <ul className="space-y-2 text-xs text-slate-200">
                      {data.openQuestions.map((oq, index) => (
                        <li key={index} className="flex gap-2.5 items-start">
                          <span className="shrink-0 text-amber-300 bg-amber-500/10 border border-amber-500/20 font-semibold p-0.5 rounded text-[10px] tracking-wide inline-flex items-center justify-center min-w-10">
                            미결 {index + 1}
                          </span>
                          <p className="leading-relaxed font-semibold">{oq}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Section 9: Next Steps */}
              <div className="space-y-3.5 pt-2">
                <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                  <TrendingUp className="w-5 h-5 text-blue-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">9. 후속 계획 및 실 이행 마일스톤</h3>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  {data.nextSteps.map((ns, idx) => (
                    <div key={idx} className="flex-1 p-3.5 rounded-xl border border-white/10 bg-white/5 shadow-inner hover:border-white/20 transition-all">
                      <span className="text-[10px] tracking-widest text-slate-400 font-bold block mb-1 uppercase font-mono">MILESTONE 0{idx + 1}</span>
                      <p className="text-xs font-bold text-white font-sans">{ns.stepName}</p>
                      {ns.notes && (
                        <p className="text-[11px] text-slate-300 mt-1 leading-relaxed font-sans">{ns.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 10: Confidence Notes */}
              <div className="space-y-3.5 pt-2">
                <div className="flex items-center gap-2 pb-1.5 border-b border-white/10">
                  <ShieldCheck className="w-5 h-5 text-blue-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-tight font-sans">10. 정보 무결 확인 및 AI 신뢰성 참고서 (Confidence & QA Notes)</h3>
                </div>

                <div className="p-4 rounded-xl bg-orange-500/5 border border-orange-500/20 text-xs space-y-3">
                  <div className="flex items-start gap-2 text-orange-200">
                    <AlertTriangle className="w-4 h-4 mt-0.5 text-orange-400 shrink-0" />
                    <div>
                      <p className="font-bold text-[12px] text-orange-300">반-환각(Anti-Hallucination) 지침에 따른 수립 사항</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">상기 회의록은 인격, 일시, 의사결정에 대한 추정 및 작문(Fabrication)을 일절 지양하며, 노이즈나 부분 단락 소실 부분은 무리하게 정정하지 않고 명확히 아래 불확실 요소로 분장하여 투명성을 제고합니다.</p>
                    </div>
                  </div>

                  {data.confidenceNotes.length === 0 ? (
                    <p className="text-slate-400 italic">감지 및 표기된 모호한 오디오 해상 기록이 없습니다. 완벽한 수준의 정밀도가 검증됩니다.</p>
                  ) : (
                    <div className="space-y-2.5 pt-2 border-t border-orange-500/10">
                      {data.confidenceNotes.map((cn, i) => (
                        <div key={i} className="bg-white/5 p-2.5 rounded-lg border border-white/5 space-y-1">
                          <span className="font-bold text-amber-300 text-[11px] block flex items-center gap-1">
                            ⚠️ 불확실 대상 화두: "{cn.topic}"
                          </span>
                          <span className="block text-slate-300 text-[11px] leading-relaxed">
                            {cn.uncertaintyExplanation}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  );
}
