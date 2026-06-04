/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FileText, Calendar, Trash2, Edit2, Check, ArrowRight } from "lucide-react";
import React, { useState } from "react";
import { MeetingMinutesData } from "../types";

interface SavedMinutesListProps {
  items: MeetingMinutesData[];
  selectedId: string | null;
  onSelect: (item: MeetingMinutesData) => void;
  onDelete: (id: string, event: React.MouseEvent) => void;
  onRename: (id: string, newTitle: string) => void;
}

export default function SavedMinutesList({
  items,
  selectedId,
  onSelect,
  onDelete,
  onRename,
}: SavedMinutesListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const startRename = (item: MeetingMinutesData, event: React.MouseEvent) => {
    event.stopPropagation();
    setEditingId(item.id);
    setEditTitle(item.overview.title);
  };

  const saveRename = (id: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (editTitle.trim()) {
      onRename(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleKeyPress = (id: string, event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      if (editTitle.trim()) {
        onRename(id, editTitle.trim());
      }
      setEditingId(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-white/10 rounded-xl bg-white/5 backdrop-blur-md">
        <FileText className="w-8 h-8 text-slate-500 mb-3" />
        <p className="text-sm font-medium text-slate-200">저장된 회의록이 아직 없습니다</p>
        <p className="text-xs text-slate-400 mt-1">상단 스크립트를 분석하면 이 목록에 누적 저장됩니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        const formattedDate = new Date(item.createdAt).toLocaleString("ko-KR", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });

        return (
          <div
            key={item.id}
            id={`minutes-history-item-${item.id}`}
            onClick={() => onSelect(item)}
            className={`group flex flex-col p-3.5 rounded-lg border text-left cursor-pointer transition-all ${
              isSelected
                ? "bg-white/10 border-blue-500/80 shadow-[0_0_15px_-3px_rgba(59,130,246,0.25)]"
                : "bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                {editingId === item.id ? (
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      className="w-full text-xs font-medium border border-white/10 rounded px-1.5 py-0.5 focus:outline-hidden focus:border-blue-500 bg-slate-900 text-white"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => handleKeyPress(item.id, e)}
                      autoFocus
                    />
                    <button
                      onClick={(e) => saveRename(item.id, e)}
                      className="p-1 rounded hover:bg-white/10 text-slate-300 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <h4 className="text-sm font-semibold text-slate-100 truncate group-hover:text-white transition-colors">
                    {item.overview.title}
                  </h4>
                )}
              </div>
              
              <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={(e) => startRename(item, e)}
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/15 transition-all"
                  title="이름 변경"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => onDelete(item.id, e)}
                  className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-all"
                  title="회의록 삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between mt-2.5">
              <span className="inline-flex items-center text-[11px] font-medium text-slate-400">
                <Calendar className="w-3 h-3 mr-1 text-slate-500" />
                {formattedDate}
              </span>
              <span className="inline-flex items-center text-[11px] font-medium text-blue-400 gap-0.5">
                상세 보기
                <ArrowRight className="w-2.5 h-2.5 ml-0.5 opacity-80 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
