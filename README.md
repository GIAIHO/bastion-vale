# Bastion Vale (바스티온 베일)

모바일 원핸드 플레이에 맞춰 설계된 전략 타워디펜스 게임입니다.  
지금은 **웹 브라우저 및 GitHub Pages**에서 바로 테스트할 수 있으며, 추후 **Capacitor**를 통해 **iOS / Android 네이티브 앱**으로 그대로 패키징할 수 있는 구조로 설계되어 있습니다.

## 주요 특징

- **모바일 원핸드 세로형(9:16) UI**: 상단 상태 HUD, 중앙 고원 전장 캔버스, 하단 엄지 조작 덱, Safe Area(`env(safe-area-inset-*)`) 대응
- **4종의 전략 타워 (각 Lv.1 → Lv.3 강화 및 외형 진화)**:
  - **궁수 감시탑**: 긴 사거리와 빠른 연사
  - **공성 박격포**: 포물선 광역 폭발 포격
  - **서리 첨탑**: 광역 냉기 둔화 제어
  - **폭풍 코일**: 중장갑 관통 연쇄 번개
- **5종 적 유닛 & 12웨이브**: 고블린 척후, 오크 보병, 철갑 기사(높은 물리 방어력), 치유 사제(주변 아군 회복), 공성 거인(보스)
- **전술 액티브 스킬**: `유성 포격` 쿨다운 스킬로 위기 순간 광역 타격
- **3개 스테이지 + 로컬 기록 저장**: 초원 협곡 / 쌍갈래 개울(2갈래 진격로) / 철의 성채
- **오프라인 자급자족 설계**: 외부 이미지·오디오 CDN 의존성 없이 Canvas 2D 오프스크린 지형 캐싱 + Web Audio API 프로시저럴 사운드로 60fps 동작

## 폴더 구조

```text
src/
├── audio/        # Web Audio API 프로시저럴 효과음 엔진
├── data/         # 타워, 적, 맵(3종), 웨이브(12단계) 밸런스 데이터
├── engine/       # DOM 의존성 없는 순수 시뮬레이션 엔진 (단위 테스트 포함)
├── platform/     # 저장소, 햅틱, Capacitor 네이티브 어댑터
├── render/       # DPR 대응 오프스크린 캐싱 Canvas 2D 렌더러
├── styles/       # 모바일 세로형 반응형 CSS
├── types/        # TypeScript 도메인 타입 정의
└── ui/           # 터치/마우스 입력 및 HUD 컨트롤러
```

## 로컬 웹 테스트

```bash
npm install
npm run dev
```

- 테스트 실행: `npm test`
- 프로덕션 빌드: `npm run build`

## GitHub Pages 자동 배포

`.github/workflows/deploy-pages.yml`이 포함되어 있어 `main` 브랜치에 푸시할 때마다 테스트 → 빌드 → GitHub Pages 배포가 자동으로 실행됩니다.  
GitHub 저장소의 **Settings → Pages → Source**를 **GitHub Actions**로 설정하면 스마트폰 브라우저에서도 즉시 접속해 테스트할 수 있습니다.

## 추후 모바일(iOS / Android) 출시 가이드

`capacitor.config.ts`와 `vite.config.ts`(`base: './'`)가 이미 모바일 웹뷰 패키징에 맞게 설정되어 있습니다.

```bash
# 1. Capacitor 코어 및 플랫폼 설치
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios

# 2. 네이티브 프로젝트 생성
npx cap add android
npx cap add ios

# 3. 웹 빌드 및 네이티브 동기화
npm run mobile:sync

# 4. Android Studio / Xcode에서 실행 및 스토어 빌드
npx cap open android
npx cap open ios
```
