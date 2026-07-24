# Tiny Second-hand Shopping Platform

시큐어 코딩을 적용한 중고거래 플랫폼입니다.
회원 관리, 상품 등록/조회/관리, 전체·1:1 실시간 채팅, 신고 및 자동 제재 기능을 제공합니다.

> 📄 요구사항 분석/설계/구현/테스팅/보안 약점 분석을 담은 상세 보고서: [docs/Secure_coding_report.md](docs/Secure_coding_report.md) ([PDF](docs/Secure_coding_report.pdf))

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| Backend | Node.js, Express 5, TypeScript, Socket.IO |
| Database | SQLite + Prisma ORM |
| Frontend | React 18, TypeScript, Vite, react-router |
| 보안 | bcrypt, jsonwebtoken(JWT), zod, helmet, express-rate-limit, multer |

## 요구 환경

- Node.js 20 이상
- npm 10 이상

## 환경 설정 및 실행 방법

### 1. 백엔드 설정

```bash
# 1) 의존성 설치 (프로젝트 루트에서)
npm install

# 2) 환경 변수 설정
cp .env.example .env
# .env 파일을 열어 JWT_SECRET을 16자 이상의 무작위 문자열로 변경
# (JWT_SECRET이 없거나 16자 미만이면 서버가 기동을 거부합니다)

# 3) 데이터베이스 생성 (마이그레이션)
npx prisma migrate dev

# 4) 서버 실행 (http://localhost:8000)
npm run dev
```

### 2. 프론트엔드 설정

```bash
# 별도 터미널에서
cd client
npm install
npm run dev
```

브라우저에서 **http://localhost:5173** 접속.

### 3. 프로덕션 빌드 (선택)

```bash
npm run build && npm start      # 백엔드 (dist/)
cd client && npm run build      # 프론트엔드 (client/dist/)
```

## 테스트 실행

서버(8000 포트)가 실행 중인 상태에서:

```bash
# REST API 시나리오 테스트 38건 (정상 흐름 + 악성 입력/권한 우회 시나리오)
# ※ 빈 DB 기준으로 작성되어 있으므로, 초기화 후 실행 권장:
#    rm -f src/models/dev.db && npx prisma migrate dev
bash tests/api_test.sh

# Socket.IO 채팅 테스트 8건 (api_test.sh 실행 후 그 상태에서 실행)
node tests/socket_test.js
```

## 주요 기능

- **유저 관리**: 회원가입(아이디 중복 방지), 로그인(JWT), 마이페이지(소개글 수정, 비밀번호 변경)
- **상품 관리**: 등록(사진 업로드), 전체/상세 조회, 수정/삭제(본인 소유만), 내 상품 관리
- **채팅**: 전체 채팅 + 유저 간 1:1 채팅 (Socket.IO 실시간, 메시지 DB 저장)
- **신고/제재**: 유저·상품 신고(사유 필수), 신고 3회 누적 시 자동 제재
  (상품 → 차단 `blocked`, 유저 → 휴면 `dormant` 및 로그인/API 접근 차단)

## 적용된 주요 보안 대책

| 위협 | 대책 |
| --- | --- |
| 비밀번호 유출 | bcrypt 단방향 해시(Salt Round 12), 응답에서 해시 미노출 |
| SQL Injection | Prisma ORM 파라미터 바인딩 + zod 화이트리스트 입력 검증 |
| XSS | React 자동 이스케이프 + 서버 측 입력값 형식 제한 |
| 인증/인가 우회 | 전 보호 라우트 JWT 검증, 소유권(seller_id) 서버 측 대조, 채팅방 참여자 검증 |
| 브루트포스 | 로그인/회원가입 레이트리밋(15분 30회), 계정 존재 여부 비노출 응답 |
| 악성 파일 업로드 | 확장자+MIME 이중 화이트리스트, 랜덤 파일명 저장, 5MB 제한 |
| 신고 기능 악용 | 동일 대상 중복 신고 방지(unique 제약), 본인/본인 상품 신고 차단 |
| 정보 노출 | 전역 에러 핸들러로 내부 정보 은닉, helmet 보안 헤더, 시크릿 하드코딩 금지(.env) |

## 프로젝트 구조

```
/secure-coding-project
├── src/                      # 백엔드
│   ├── controllers/          # auth, user, product, report, chat 컨트롤러
│   ├── middlewares/          # auth(JWT+계정상태), validate(zod), upload(multer), errorHandler
│   ├── models/               # schema.prisma, prismaClient.ts
│   ├── routes/index.ts       # API 라우팅 + 보안 미들웨어 적용
│   ├── utils/                # jwt.ts, schemas.ts(검증 스키마)
│   ├── app.ts                # 진입점 (helmet/cors/rate-limit)
│   └── socket.ts             # Socket.IO 채팅 서버
├── client/                   # 프론트엔드 (React + Vite)
│   └── src/pages/            # 로그인/회원가입/상품/마이페이지/채팅
├── tests/                    # 보안 시나리오 테스트 스크립트
├── uploads/                  # 업로드 이미지 (Git 제외)
└── .env.example              # 환경 변수 템플릿 (.env는 Git 제외)
```
