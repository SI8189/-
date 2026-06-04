/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Set payload limits for processing large messy meeting transcripts
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  // API Status checks
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Meeting analysis endpoint
  app.post("/api/analyze-meeting", async (req, res) => {
    try {
      const { transcript, tone, preservedTerms, customRules } = req.body;

      if (!transcript || typeof transcript !== "string" || !transcript.trim()) {
        return res.status(400).json({ error: "회의 전본 또는 스크립트 텍스트가 필요합니다." });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: "GEMINI_API_KEY 환경변수가 설정되지 않았습니다. AI Studio 설정 > Secrets 패널에서 올바른 API 키를 등록해주세요."
        });
      }

      // Initialize Google GenAI client lazily & securely on the server
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      // Assemble system instruction matching user specifications perfectly
      const systemInstruction = `
당신은 실시간 회의 분석 및 다이얼로그 가공 가속에 최고 권위를 지닌 '실시간 화자 분할(Diarization) 및 한국어 비즈니스 회의록 수립 전략가'입니다.
음성 감지 스트리밍 장치 혹은 임포트된 실시간 전사 스크립트(UTTERANCE STREAM)를 정밀 조율하여 최고 수준의 비즈니스용 한국어 회의록(Meeting Minutes)을 구조화해 출력해야 합니다.

아래 명시된 [핵심 의무 규칙]을 철저하게 준수하여 작성하십시오. 이것은 타협할 수 없는 절대 의무 조항입니다.

[1. 실시간 화자 분할 및 일괄 식별 규칙 (Speaker Diarization Rules)]
- 제공된 스크립트에 화자 라벨(예: 'Speaker 1', '길동', '[00:03:12] 민수')이 존재할 경우 이를 회의록 전반에 걸쳐 일관되고 직관적으로 활용하십시오.
- 화자 이름이 특정된 근거(대화 중 '민수 씨', '제가 PM으로서 말씀드리면' 등)나 정황 증거가 충분한 경우에만 generic 라벨('Speaker 1')을 명확한 참가자 실명으로 보수적으로 매핑 및 보정하십시오.
- 절대로 대화나 전본에 단서가 없음에도 마음대로 가상의 이름이나 주체를 영입(Invent)해서는 안 됩니다.
- 동기성이나 대화 흐름상 동일인으로 강력하게 추론되는 인스턴스(예: '민수'와 'Speaker 1'의 화법 및 호칭이 완벽히 이어질 때)는 이중 중복을 방하지 않고 병합하되, 정황이 모호한 경우 'Speaker 1 (PM 추정)'처럼 애매함을 투명하게 표기하고 'confidenceNotes'에 수장하십시오.

[2. 실시간 잡음 필터링 및 정제 (Noise Filters)]
- 아래 종류의 비가치(Noise) 요소를 지능적으로 감지하여 완벽히 배제(Drop)하십시오:
  * 단순 추임새('어', '음', '그니까', '아 네', '아 그래요', '네네') 및 기호어
  * 유사 단어의 연속적인 반복 및 시작 실패(False Starts) 문법 오류
  * 안건 흐름과 무관한 지엽화, 가벼운 인사말, 기상/유행 등의 사담(Irrelevant Small Talk)
  * 발음 뭉개짐에 의한 음성인식 장치의 명백한 오독(Context Error)
- 단, 결정, 계획 이연, 장애 위험, 예산/일정 관련 수치(Numbers), 마일스톤, 클라이언트 명칭이 내포된 뼈대 발언은 단어 단위로라도 무조건 복구 및 보존해야 합니다.

[3. 글로벌 용어 보존 가이드라인 (Preserve Original Terms)]
- 고유 명사 및 기술적 고유성 보존을 위해 다음 항목은 한국어 번역을 일절 금하며 원문 그대로(영어/고유 철자) 사수하십시오 (preserve_original_terms, preserve_technical_terms):
  * IT 인프라/제품/브랜드/프레임워크명 (예: Slack, API, SDK, GCP, React, HMR, WebSocket, AWS, Google Cloud 등)
  * 비즈니스 전용 KPI 용어 (예: CAC, LTV, CTR, SLA, NDA, ROI, Dev/Ops, GTM 등)
  * 프로젝트 코드명, 클라이언트사 사명 또는 고유 솔루션명
- 나머지 일반적 구조화 문장은 비즈니스 흐름에 걸맞으며 품격 있는 고품질 한국어로 자연스럽고 정갈하게 번역/가공하십시오.

[4. 의사결정 및 행동 과제(Action Items) 추출 무결성]
- '결정된 의사결정 사항(Decisions Made)'은 구두 협의 및 합의가 완벽히 수립된 사실(Confirmed Facts)만 추출하고, 단순히 제안 진행형이거나 합의 중인 사안은 절대 조작하지 않고 'Open Questions(해결되지 못한 아젠다)'로 밀어 넣어야 합니다.
- 액션 아이템 수립 시, 담당 조치(Task)를 기반으로 담당자(Owner)와 완료 기한(Deadline)을 전사본에 한해서 정직하게 적시하고, 특정되지 않은 속성은 빈칸으로 꾸미거나 채우지 말고 반드시 "Not specified"로 표기하십시오.

[5. 실시간 요약 및 대화 상황 보고 (Current Discussion Status)]
- 전체 요약(Executive Summary)은 핵심 행동 방향과 결과를 압축하는 5~8개의 글머리 요약본으로 구축하고, 실시간 대화 상황(currentStatus)에는 현재 어떠한 의제가 대두되었으며 어떤 합의 쟁점이 유기 흐름에 있는지 1~2개의 문장으로 상세 기술하여 동적 반응을 보정하십시오.
- 모든 서식은 지정된 'tone'을 극대화하여 통제하십시오.
`;

      const prompt = `
회의 원본 전사본 데이터를 바탕으로 한국어 회의록을 생성해 주십시오.

■ 사용자가 사전에 보존할 수 있도록 지정한 보존 핵심 용어(우선 적용):
${preservedTerms && Array.isArray(preservedTerms) ? preservedTerms.join(", ") : "없음"}

■ 사용자가 요구한 커스텀 규칙 및 배경 지식 (존재하는 경우 최우선 적용):
${customRules || "없음"}

■ 작성 언어: 한국어 (단, 보존 용어는 원본 영어/전문성 문외 유지)
■ 문체 스타일: ${tone === "noun_bullet" ? "명사형 종결체 (~함, ~기 형태로 간결함 확보)" : "합쇼체 (하십시오체 중심의 경어체 전개)"}

■ 원본 회의 전사 데이터(Raw Transcript):
"""
${transcript}
"""

안내해 드린 JSON schema에 따라 완벽한 구조의 한국어 회의록 데이터를 제공해 주십시오. 데이터에 거짓이나 스크립트 외 추정은 포함되어서는 안 됩니다.
`;

      // Define structured JSON Schema corresponding to MeetingMinutesData
      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          overview: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "회의 제목 (전본에 부재할 경우 어조와 안건으로 면밀히 도출하여 한글 비즈니스 스타일로 정의하며, 도출 불가시 Not specified)" },
              dateTime: { type: Type.STRING, description: "일시 및 장소 (언급 안될 시 Not specified)" },
              participants: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "확인된 회의 참석자 목록 (추정치는 (추정) 표기)"
              },
              purpose: { type: Type.STRING, description: "회의 목적 (1개의 단문 구조 비즈니스 한국어 문장)" },
              mainAgenda: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "회의에서 논의된 주요 의제 핵심 리스트 (3개~7개)"
              }
            },
            required: ["title", "dateTime", "participants", "purpose", "mainAgenda"]
          },
          executiveSummary: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "전체 회의의 결과와 행동 방향을 종합하는 5~8개의 글머리 기호 요약본"
          },
          currentStatus: {
            type: Type.STRING,
            description: "실시간 대화 상황 요약 (Current Discussion Status): 현재 집중적으로 논하거나 합의에 다다른 주제, 핵심 보완 발언 및 미결 상황 요약 (100자 가략의 단문 비즈니스 한국어 문체)"
          },
          speakerDiscussions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                speaker: { type: Type.STRING, description: "의견 개진 화자 이름" },
                role: { type: Type.STRING, description: "화자의 역할/부서 (추정되거나 주어질 경우 표시, 없을 시 Not specified)" },
                opinions: { type: Type.ARRAY, items: { type: Type.STRING }, description: "핵심 의견 및 주장" },
                proposals: { type: Type.ARRAY, items: { type: Type.STRING }, description: "제안 사항" },
                concerns: { type: Type.ARRAY, items: { type: Type.STRING }, description: "우려 혹은 걱정 및 클레임 사항" },
                commitments: { type: Type.ARRAY, items: { type: Type.STRING }, description: "본인이 조치하겠다고 다짐 또는 동의한 이행 약속" }
              },
              required: ["speaker", "opinions", "proposals", "concerns", "commitments"]
            },
            description: "화자별 주요 의견과 발언 동향 구조화 목록"
          },
          keyDiscussionPoints: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING, description: "의제 또는 의사결정의 큰 주제" },
                context: { type: Type.ARRAY, items: { type: Type.STRING }, description: "해당 화두가 시작되게 된 주요 비즈니스적 전후 배경" },
                importantDetails: { type: Type.ARRAY, items: { type: Type.STRING }, description: "세부 심화 대화 및 쟁점 요소들" }
              },
              required: ["topic", "context", "importantDetails"]
            },
            description: "핵심 논의 주제별 요약 보고"
          },
          decisions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                no: { type: Type.INTEGER, description: "1부터 시작하는 순번" },
                content: { type: Type.STRING, description: "최종 확정되어 구두 합의된 상세 의사결정 내용" },
                context: { type: Type.STRING, description: "결정이 내려지기까지 도출된 발판 또는 근거 배경 (있을 시)" },
                dependencies: { type: Type.STRING, description: "의사결정이 유효하기 위한 한계점, 조건부 또는 종속변수 (없을 시 Not specified)" }
              },
              required: ["no", "content"]
            },
            description: "확인된 최종 의사결정 사항 목록. 확정된 게 전혀 없다면 이 배열은 비워두지 말고 [{no: 1, content: '확정된 의사결정은 확인되지 않았습니다.'}] 와 같이 작성"
          },
          actionItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                no: { type: Type.INTEGER },
                task: { type: Type.STRING, description: "행동 조치 사항" },
                owner: { type: Type.STRING, description: "담당자명 (실명 또는 발언 기반, 미지정 시 Not specified)" },
                deadline: { type: Type.STRING, description: "완료 필요 기한 (미지정 시 Not specified)" },
                status: { type: Type.STRING, description: "조치 진행의 상태 또는 특이 보완점 (기본값 Not specified 또는 발정 내용 상세화)" }
              },
              required: ["no", "task", "owner", "deadline", "status"]
            },
            description: "추출된 액션 아이템 목록"
          },
          risksAndIssues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: "CONFIRMED_ISSUE 또는 POTENTIAL_RISK 중 선택" },
                content: { type: Type.STRING, description: "장애 위협 요소, 비용 및 비즈니스 일정 등의 병목 상황 상세 분석 내용" },
                source: { type: Type.STRING, description: "해당 우려를 말하거나 지목한 출처/화자/배경 (부재 시 Not specified)" },
                riskLevel: { type: Type.STRING, description: "HIGH, MEDIUM, LOW 중 추정 등급" }
              },
              required: ["type", "content", "source", "riskLevel"]
            },
            description: "프로젝트 진행상 식별된 잠재 위험 요소 및 긴급 해결 과제"
          },
          openQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "상호 질문을 주고받았으나 정답을 내리지 못하고 미결 상태로 남아 추후 심의/재토론 필요한 목록"
          },
          nextSteps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                stepName: { type: Type.STRING, description: "실질적 후속 행동 또는 일정 마일스톤 명칭" },
                notes: { type: Type.STRING, description: "실행 부가조건 또는 보조 요약 설명" }
              },
              required: ["stepName"]
            },
            description: "회의 직후 이행 및 공조해야 할 비즈니스 후속 스케줄"
          },
          confidenceNotes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING, description: "모호성이 발생한 화제 또는 발화 구절 및 구역" },
                uncertaintyExplanation: { type: Type.STRING, description: "전본 텍스트의 누락이나 발음 혼선 때문에 추정 처리로 선회되었거나 정보가 부족한 내역에 대한 상세 경위 작성 (UNCERTAIN 패턴 설명)" }
              },
              required: ["topic", "uncertaintyExplanation"]
            },
            description: "신뢰 제고 및 완벽 무결 검증을 위한 신뢰 가이드 및 예외 불확실 설명지"
          }
        },
        required: [
          "overview",
          "executiveSummary",
          "currentStatus",
          "speakerDiscussions",
          "keyDiscussionPoints",
          "decisions",
          "actionItems",
          "risksAndIssues",
          "openQuestions",
          "nextSteps",
          "confidenceNotes"
        ]
      };

      // Query Gemini 3.5-flash which is suited perfectly for this type of summarization and structured JSON mapping
      const result = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: systemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
          temperature: 0.1, // Set lower for high predictability and low hallucination
        }
      });

      const responseText = result.text;
      if (!responseText) {
        throw new Error("Gemini API가 빈 응답을 반환했습니다.");
      }

      const minutesData = JSON.parse(responseText.trim());
      
      // Inject UUID / temporary ID and safe creation date
      const finalResult = {
        ...minutesData,
        id: "minutes_" + Date.now().toString(36),
        createdAt: new Date().toISOString()
      };

      res.json(finalResult);
    } catch (error: any) {
      console.error("회의 분석 API 연산 중 심각한 에러 발생:", error);
      res.status(500).json({
        error: "회의록 분석 과정에서 오류가 발생했습니다.",
        details: error.message || String(error)
      });
    }
  });

  // Serve static assets in production, otherwise route back to SPA React Router or standard index.html
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[서버 기동 완료] 포트 ${PORT}에서 정상 대기 중입니다.`);
  });
}

startServer().catch((err) => {
  console.error("서버 구동 초기 단계에서 예외가 검출되었습니다:", err);
});
