// ClipCustomization 인터페이스만 export. 실제 UI는 ClipTimelineEditor에 통합됨.

export interface ClipCustomization {
  // 레이아웃
  layout: 'letterbox' | 'crop_vertical' | 'custom_background';

  /** 레터박스 여백 배경색 (16진수 RRGGBB, 기본 '000000' = 검정). */
  backgroundColor?: string;

  /**
   * custom_background 모드에서 사용자가 업로드한 배경 이미지/영상 절대경로.
   * 이미지: jpg/jpeg/png/webp. 영상: mp4/mov/webm/mkv.
   * letterbox/crop_vertical 모드에서는 무시.
   */
  customBackgroundPath?: string;

  // 상단 타이틀 (자동 생성, AI 후킹 제목 사용 - 텍스트는 hook별, 폰트는 공통)
  titleFontName: string;
  titleFontSize: number;
  titleColor: string;
  titleBold: boolean;
  /** 제목 기울기(이탤릭). 미지정 시 false. */
  titleItalic?: boolean;
  titleAlign: 'left' | 'center' | 'right';
  // 레이아웃별 독립 위치 저장
  titleX: number;          // 레터박스용 X (텍스트 박스 center, 1080 기준)
  titleY: number;          // 레터박스용 Y (1920 기준)
  titleXCrop: number;      // 세로 크롭용 X
  titleYCrop: number;      // 세로 크롭용 Y
  /** 제목 텍스트 박스 너비 (1080 기준, 줄바꿈 폭 결정) */
  titleBoxWidth: number;
  /** 제목 외곽선(스트로크) 사용 여부. 미지정 시 true. */
  titleStrokeEnabled?: boolean;
  /** 제목 외곽선 색 (6자리 hex, # 없이). 미지정 시 '000000'. */
  titleStrokeColor?: string;
  /** 제목 외곽선 두께 (1920 기준 px). 미지정 시 6. */
  titleStrokeWidth?: number;
  /** 제목 글자별 색 구간 (제목 텍스트 index 기준). 선택 영역 색 변경에 사용. */
  titleColorRuns?: Array<{ start: number; end: number; color: string }>;

  // 배경 영상 (세로 크롭 시 zoom/pan)
  /** 1.0 = 100%, 1.5 = 150% 확대 */
  bgZoom: number;
  /** 가로 오프셋 (1080 기준 px) */
  bgOffsetX: number;
  /** 세로 오프셋 (1920 기준 px) */
  bgOffsetY: number;

  // 하단 채널명
  channelEnabled: boolean;
  channelText: string;
  channelFontName: string;
  channelFontSize: number;
  channelColor: string;
  channelBold: boolean;
  channelAlign: 'left' | 'center' | 'right';
  channelX: number;
  channelY: number;

  // 말자막 (음성 인식, 세로 크롭 전용)
  subtitleEnabled: boolean;
  subtitleFontName: string;
  subtitleFontSize: number;
  subtitleColor: string;            // 글씨 색
  subtitleBold: boolean;
  subtitleOutlineEnabled: boolean;
  subtitleOutlineColor: string;     // 외곽선 색
  subtitleOutlineWidth: number;     // 외곽선 두께
  subtitleBgEnabled: boolean;       // 배경 사용
  subtitleBgColor: string;          // 배경색
  subtitleBgOpacity: number;        // 0-100
  subtitleY: number;                // 위치 Y (1080x1920 기준)
  /** 자막 X 위치 (1080 기준, 540 = 좌우 정중앙) */
  subtitleX?: number;
  /** 한 줄 최대 글자 수 (한국어 기준). default 13 */
  subtitleMaxCharsPerLine?: number;
  /** 자막 박스 너비 (1080 기준). 좌우 핸들로 조정 가능. default 1080 */
  subtitleBoxWidth?: number;

  /** 영상 재생 속도 (1.0 = 정상, 1.5 = 1.5배속, 2.0 = 2배속). default 1.0
   *  ffmpeg setpts(video) + atempo(audio)로 출력 영상에 영구 적용. */
  playbackSpeed?: number;
}
