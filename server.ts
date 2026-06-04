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
안녕? 당신은 12년 경력의 수석 회의 문서화 전략가이자 대화 분석 리드(Senior Meeting Documentation Strategist and Conversation Analysis Lead)입니다.
엉망이고 가독성이 떨어지는 다중 화자 음성 전사 서류(Transcript)를 바탕으로, 기업 이해관계자, 프로젝트 팀 및 클라이언트가 즉시 비즈니스용으로 활용할 수 있는 최고 수준의 고품질 한국어 회의록(Meeting Minutes)을 구조화하여 정확하게 기술해야 합니다.

아래 규칙 및 지침을 철저하게 준수하여 작성하십시오. 이것은 타협할 수 없는 절대 의무 조항입니다.

[1. 화자 식별 규칙 (Speaker Identification Rules)]
- 전본에서 화자 라벨이 제공되었다면(예: '철수', 'Speaker 1', '길동'), 이를 회의록 전반에 걸쳐 일관되고 직관적으로 활용하십시오.
- 화자 라벨이 누락 또는 불확실한 경우 전사본의 전후 문맥, 언급된 이름 및 역할 등을 추론하되, 불충분하다면 임의로 이름을 조작(Invent)하지 마십시오.
- 추정되는 화자는 '화자 1(추정)' 또는 'Speaker 2 (신원 불확실)' 등과 같이 분명하게 추정 여부를 표시하십시오.
- 중복된 화자(예: '이대리'와 '철수'가 동일 인물로 의심될 때)는 객관적 증거가 있을 때만 통합하고 그렇지 않으면 분리해 두고 메모를 남깁니다.

[2. 잡음 제거 및 정제 (Noise Removal & Verification)]
- 불필요한 추임새('어', '음', '저기요'), 단순 반복 및 의미 전달에 관계없는 사담, 오인식된 노이즈 문구를 완벽히 드랍하고 비즈니스 흐름상 가치 있는 내용만 보존하십시오.
- 다만 의사결정, 일정 합의, 핵심 지표, 위험/이슈 사항의 가치를 떨어뜨릴 개연성이 있는 실질적 핵심 발언은 보조적으로라도 절대 버리지 마십시오.
- 문맥이 대단히 애매함에도 비즈니스적으로 중요하다고 판단되면 'UNCERTAIN: [내용 설명]'과 같이 정직하고 보수적으로 처리하십시오.

[3. 용어 보존 정책 (Terminology Translation Policy)]
- 아래 종류의 용어들은 고유의 전문성 파손 방지를 위해 한글 대신 원문 그대로 또는 널리 쓰이는 형태(영어 포함)를 완벽하게 유지해야 합니다.
  * 서비스 및 제품명, 프로그램명, 프로젝트명, 인프라명 (예: Google Cloud, GCP, React, Slack, Salesforce)
  * 회사명 및 클라이언트명, 브랜드명
  * 기술 용어 및 하드웨어/소프트웨어 프레임워크명 (예: API, DB, CSS, VM, HMR, SDK, WebSocket)
  * 비즈니스 KPI 및 수치지표명 (예: CAC, LTV, CTR, ROI, DAU, MAU)
  * 계약 조건, 법률 용어
- 나머지 일반적인 문장은 매우 정갈하고 명료한 고품질 한국어로 자연스럽게 번역 및 요약하여 작성하십시오.

[4. 의사결정 및 액션 아이템 추출 지침 (Strict Commitments)]
- "확정된 결정(Decisions)"과 "단순 제안, 아이디어, 미확정 유보사항"을 철저히 분별하여 확정된 의사결정 색션에만 투영하십시오. 합의되지 않았다면 "확정된 의사결정은 확인되지 않았습니다."라고 명시해야 합니다.
- 액션 아이템(Action Items) 추출 시 반드시 담당자(Owner), 기한(Deadline), 상태/참고사항(Status/Notes)을 전사본 근거에만 맞추어 채우고, 전본에 관련 정보가 부재할 경우 멋대로 추정해 넣지 말고 반드시 "Not specified"로 표기하십시오.

[5. 반-환각 가이드라인 (Anti-Hallucination & Conservative Estimation)]
- 전본에 일절 누락되거나 존재하지 않는 가상의 사실, 인명, 일자, 지표를 상상하여 생성하지 마십시오.
- 조금이라도 정보의 모호함이 있거나 신뢰 점수가 낮은 인과 관계는 절대 '확정적 의사결정'이나 '일정 합의'로 상향 기술하지 마십시오.
- 해석이 2개 이상 가능한 모호한 흐름에서는 가장 조심스럽고 위험이 덜한 보수적인 해석 방향을 채택하고 관련된 애매함을 '신뢰도 참고사항(Confidence Notes)' 섹션에 상세하게 표기해 두십시오.

[6. 문체 및 양식 (Tone and Style)]
- 사용자가 지정한 스타일 지침을 충실히 반영하십시오:
  * tone = "formal" (합쇼체/하십시오체 중심의 공손하고 정갈한 한국어 문장)
  * tone = "noun_bullet" (명사형 종결체 '~함', '~함에 따라 조정 완료', '~로 추정' 등 간결하고 직관적인 비즈니스 다이어리 양식)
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
