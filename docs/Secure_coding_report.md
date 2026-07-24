# [보고서] Tiny Second-hand Shopping Platform 개발 및 보안 분석

**GitHub Repository**: [https://github.com/HaSung2/WHS4_Secure_Coding](https://github.com/HaSung2/WHS4_Secure_Coding)

---

## 1. 요구사항 분석 (Requirements Analysis)

본 프로젝트는 중고거래 플랫폼의 필수 기능을 구현함과 동시에, 개발 전 과정에서 보안 취약점을 최소화하는 시큐어 코딩 적용을 목표로 한다.

### 1.1 기능 요구사항

- **사용자 관리**: 회원가입, 로그인, 마이페이지(소개글/비밀번호 변경), 아이디 중복 방지.
- **상품 관리**: 상품 등록, 전체/상세 조회, 등록 상품 관리(상품명, 가격, 사진 표시).
- **채팅 기능**: 전체 채팅 및 유저 간 1:1 채팅 지원.
- **신고 및 제재**: 불량 사용자/상품 신고(사유 필수), 신고 누적 시 자동 차단/삭제/휴면 처리.

### 1.2 비기능/보안 요구사항

- **입력값 검증**: 악성 입력 방지를 위한 클라이언트 및 서버 측 검증.
- **인증 및 인가**: 로그인 유저만 주요 기능 접근 가능하도록 통제.
- **비밀번호 처리**: 평문 저장을 방지하고 안전한 해시 알고리즘 적용.

## 2. 시스템 설계 (System Design)

### 2.1 시스템 아키텍처

본 시스템은 React(TypeScript), Node.js, SQLite를 기반으로 구성하며, 보안성을 고려한 계층화된 설계

```mermaid
graph TD
    User((사용자)) -->|HTTPS| Frontend[Frontend: React/TS + Vite]
    Frontend -->|REST API| Middleware[Security Middleware: JWT 인증/zod 검증/Rate Limit]
    Frontend -->|WebSocket| Socket[Socket.IO: 실시간 채팅]
    Middleware -->|Data Access| Backend[Backend: Node.js/Express]
    Socket -->|인증/인가 공유| Backend
    Backend -->|Prisma ORM| DB[(Database: SQLite)]
```

### 2.2 데이터베이스 모델링 (ERD)

시스템의 데이터 무결성을 보장하기 위해 관계형 데이터베이스 모델을 다음과 같이 설계

```mermaid
erDiagram
    User ||--o{ Product : registers
    User ||--o{ Report : creates
    User ||--o{ ChatMessage : sends
    ChatRoom ||--o{ ChatMessage : contains

    User {
        string user_id PK
        string password "bcrypt 해시"
        string bio "소개글"
        string status "active | dormant"
    }
    Product {
        string product_id PK
        string seller_id FK
        string title
        int price
        string image_url "업로드 사진"
        string status "active | blocked | deleted"
    }
    ChatRoom {
        string room_id PK
        string type "global | direct"
        string user_a "1:1 참여자"
        string user_b "1:1 참여자"
    }
    ChatMessage {
        string message_id PK
        string room_id FK
        string sender_id FK
        string content
    }
    Report {
        string report_id PK
        string reporter_id FK
        string target_type "user | product"
        string target_id
        string reason "필수"
    }
```

- `Report`에는 **(reporter_id, target_type, target_id) 복합 unique 제약**을 두어, 동일 사용자가 같은 대상을 반복 신고하여 자동 제재를 조작하는 것을 DB 수준에서 차단한다.
- `ChatRoom`의 1:1 방은 참여자 쌍을 정렬하여 결정적으로 room_id를 생성(`dm:userA~userB`)해 중복 방 생성을 방지한다.

#### 2.3 배포 전략 (Deployment Strategy)

시스템의 안정성과 보안 유지를 위해 리눅스 기반 클라우드 서버 배포 구조를 설계하였다.

```mermaid
graph TD
    User((사용자)) -->|HTTPS| Nginx[Nginx Reverse Proxy]
    Nginx -->|Port 3000| Frontend[Frontend Static Files]
    Nginx -->|Port 8000| Backend[Backend Process: PM2]
    Backend -->|File Access| DB[(Database: SQLite File)]
    
    subgraph Linux_Server [Linux Cloud Server]
        Nginx
        Frontend
        Backend
        DB
    end
```

- **Nginx 리버스 프록시**: 정적 파일(Frontend) 서빙 및 API 요청(Backend)을 분기, SSL/TLS 인증서를 적용하여 HTTPS 보안 통신을 보장
- **PM2 프로세스 관리**: 리눅스 환경에서 Node.js 서버의 무중단 운영 및 자동 재시작을 지원하여 시스템 가용성을 확보.
- **환경 격리**: 빌드된 정적 파일과 실행 가능한 서버 프로세스를 분리하여 보안 취약점을 최소화
- **데이터 관리**: SQLite 파일에 대한 파일 시스템 권한 설정을 통해 비인가 사용자의 접근을 차단하고, 배포 시 데이터 무결성을 유지

### **2.4 보안 설계 전략 (상세)**

본 시스템은 설계 단계부터 보안 약점을 제거하기 위해 다음과 같은 전략을 수립하고, 각 기능 구현 시 강제한다.

- **접근 제어 및 인가 (Authentication & Authorization)**:
    - 모든 상태 변경(수정/삭제/신고) 요청은 반드시 인증된 JWT 토큰을 기반으로 처리한다.
    - 상품의 수정 및 삭제 시, 요청자의 `user_id`와 데이터베이스에 저장된 `seller_id`를 서버 측에서 대조하여 본인 소유의 상품일 경우에만 연산을 허용하는 검증 로직을 필수 구현한다.
    - 채팅방 접근(REST 조회 및 WebSocket join/발신) 시 방 참여자 여부를 서버 측에서 검증하여 제3자의 1:1 대화 열람을 차단한다.
    - 휴면(dormant) 처리된 계정은 이미 발급된 토큰이 있어도 모든 보호 API에서 차단되도록, 매 요청마다 계정 상태를 확인한다.
- **입력값 검증 및 데이터 무결성**:
    - 모든 사용자 입력값(상품 정보, 채팅 메시지, 신고 사유 등)은 서버 측에서 화이트리스트 기반의 유효성 검증(Validation)을 수행하여 SQL Injection 및 XSS 공격을 방지한다.
    - 신고 로직은 신고 사유 입력을 필수로 하며, 누적 신고 횟수를 데이터베이스 내에서 집계하여 특정 임계치 도달 시 자동으로 상품 상태를 'blocked'로, 유저 상태를 'dormant'로 전환하는 자동 제재 프로세스를 운영한다.
- **데이터 보호 및 암호화**:
    - 사용자의 비밀번호는 평문 저장을 엄격히 금지하며, `bcrypt` 알고리즘을 사용하여 솔트(Salt)를 포함한 단방향 해시 처리를 거쳐 저장한다.
    - JWT 시크릿 등 민감 설정값은 코드에 하드코딩하지 않고 `.env` 환경 변수로 관리하며, `.gitignore`로 저장소 유출을 방지한다.
- **에러 처리 및 보안 오용 방지**:
    - 시스템 에러 발생 시 상세한 내부 구현 정보를 포함한 에러 메시지 노출을 방지하고, 사용자에게는 추상화된 오류 응답만을 반환한다.
    - 기능별 보안 체크리스트를 작성하여 구현 후 테스팅 단계에서 입력값 검증, 인증/인가, 악성/예외 입력에 대한 보안성 검증을 병행한다.

# 3. 시스템 구현 (System Implementation)

## 3.1 프로젝트 구조 (Directory Structure)

보안과 유지보수를 고려하여, 비즈니스 로직과 보안 미들웨어를 분리한 계층적 구조를 채택

```
/secure-coding-project
├── /src                        # 백엔드 (Node.js + Express + TypeScript)
│   ├── /controllers            # auth, user, product, report, chat 컨트롤러
│   ├── /middlewares            # auth(JWT+계정상태), validate(zod), upload(multer), errorHandler
│   ├── /models                 # schema.prisma, prismaClient.ts
│   ├── /routes                 # index.ts — 전체 API 라우팅 + 보안 미들웨어 적용
│   ├── /types                  # express.d.ts (인증 유저 타입 확장)
│   ├── /utils                  # jwt.ts(토큰), schemas.ts(zod 검증 스키마)
│   ├── app.ts                  # 진입점 (helmet, cors, 전역 에러 핸들러)
│   └── socket.ts               # Socket.IO 채팅 서버 (인증/인가 포함)
├── /client                     # 프론트엔드 (React + TypeScript + Vite)
│   └── /src/pages              # 로그인/회원가입/상품 목록·상세·등록/마이페이지/채팅
├── /tests                      # 보안 시나리오 테스트 (api_test.sh, socket_test.js)
├── /uploads                    # 업로드 이미지 저장소 (Git 제외)
├── .env / .env.example         # 환경 변수 (보안 주의: .env는 깃허브 제외)
├── package.json
└── README.md                   # 실행 및 보안 가이드
```

## 3.2 핵심 모듈 API 명세서

모든 보호 API 요청에는 인증 토큰(JWT)과 서버 측 유효성 검증이 동반된다.

| **기능** | **Method** | **Endpoint** | **보안 포인트** |
| --- | --- | --- | --- |
| 회원가입 | POST | `/api/auth/register` | `bcrypt` 해싱, 정규식 검증, 아이디 중복 확인, 레이트리밋 |
| 로그인 | POST | `/api/auth/login` | 계정 존재 여부 비노출 응답, 휴면 계정 차단, JWT 1시간 만료 |
| 내 정보 조회 | GET | `/api/users/me` | 비밀번호 해시 응답 제외 |
| 소개글 수정 | PATCH | `/api/users/me` | 인증 + 길이 제한 검증 |
| 비밀번호 변경 | PATCH | `/api/users/me/password` | **현재 비밀번호 재확인 필수** |
| 상품 전체 조회 | GET | `/api/products` | 차단(blocked)/삭제(deleted) 상품 제외 |
| 상품 상세 조회 | GET | `/api/products/:id` | 비활성 상품 404 처리 |
| 상품 등록 | POST | `/api/products` | 로그인 인증, 이미지 확장자+MIME 이중 필터링 |
| 상품 수정 | PATCH | `/api/products/:id` | **본인 소유 검증 (seller_id 대조)** |
| 상품 삭제 | DELETE | `/api/products/:id` | **본인 소유 검증**, 소프트 삭제(감사 추적) |
| 내 상품 목록 | GET | `/api/products/mine` | 인증, 본인 데이터만 반환 |
| 신고 | POST | `/api/reports` | 사유 필수, **중복 신고 방지**, 자동 제재 연결 |
| 채팅방 목록 | GET | `/api/chat/rooms` | 본인 참여 방만 반환 |
| 1:1 방 생성 | POST | `/api/chat/rooms` | 대상 존재/상태 검증, 자기 자신 차단 |
| 메시지 조회 | GET | `/api/chat/rooms/:id/messages` | **방 참여자 검증** |
| 채팅 발신 (WS) | event | `chat:send` / `room:join` | JWT 핸드셰이크 인증 + 방 접근 권한 검증 |

## 3.3 구현 가이드 및 실습 내용

1. **보안 미들웨어 구현 (입력값 검증)**
사용자 입력 데이터의 악성 패턴을 방지하기 위해 `zod` 스키마를 사용하여 서버 측에서 화이트리스트 기반의 검증을 수행. 검증 통과 시 **파싱된 값으로 `req.body`를 교체**하여 스키마에 정의되지 않은 필드의 유입까지 차단한다.
2. **본인 확인 로직 (접근 제어)**
상품 수정/삭제 컨트롤러 내부에서 JWT로 식별된 요청자와 DB의 `seller_id`를 대조하여 권한을 검증

    ```tsx
    // 소유주 검증: 권한 없는 사용자의 접근을 차단
    if (product.seller_id !== seller_id) {
      return res.status(403).json({ message: '수정 권한이 없습니다.' });
    }
    ```

3. **자동 제재 프로세스**
신고 테이블에 데이터가 적재될 때마다 누적 횟수를 체크 → 임계치(3회) 도달 시 자동으로 상태를 전환하는 로직. 중복 신고가 DB unique 제약으로 차단되므로 "서로 다른 사용자 3인의 신고"가 보장된다.

# 3.4 실제 시스템 구현

### 3.4.1 프로젝트 폴더 생성 및 환경 세팅

1. **프로젝트 디렉토리 생성 및 초기화**

    ```bash
    mkdir secure-coding-project && cd secure-coding-project
    git init
    npm init -y

    # 런타임 의존성
    npm install express zod bcrypt jsonwebtoken @prisma/client socket.io \
                helmet cors express-rate-limit multer dotenv
    # 개발 의존성
    npm install -D typescript ts-node prisma @types/node @types/express \
                   @types/bcrypt @types/jsonwebtoken @types/cors @types/multer
    ```

2. **보안 설정 및 의존성 관리 (`.gitignore`)**

    ```
    node_modules
    .env
    dist
    *.db
    *.db-journal
    uploads/
    .DS_Store
    ```

    - `.env`(JWT 시크릿), `*.db`(사용자 데이터), `uploads/`(업로드 파일)를 저장소에서 제외하여 민감 정보 유출을 원천 차단.
    - 대신 `.env.example` 템플릿을 제공하여 협업자가 환경 변수를 설정할 수 있도록 안내.

> ⚠️ 개발 중 확인한 사항: Prisma 7은 드라이버 어댑터 방식으로 구조가 크게 변경되어, 안정성이 검증된 Prisma 6 기반으로 구성하였다.

### 3.4.2 개발을 위한 보안 기초 코드 작성

1. **JWT 시크릿 강제 (`src/utils/jwt.ts`)** — 시크릿 하드코딩/기본값 사용을 금지하고, 미설정 시 서버 기동 자체를 거부

    ```tsx
    // 시크릿이 없으면 서버가 아예 기동되지 않도록 강제 (하드코딩 fallback 금지)
    const JWT_SECRET = process.env.JWT_SECRET;
    if (!JWT_SECRET || JWT_SECRET.length < 16) {
      throw new Error('JWT_SECRET 환경변수를 16자 이상으로 설정해야 합니다.');
    }

    export const signToken = (payload: TokenPayload): string =>
      jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
    ```

2. **보안 미들웨어 구현 (`src/middlewares/validate.ts`)**

    ```tsx
    // 보안 미들웨어: 화이트리스트 기반 입력값 검증
    // 검증 통과 시 파싱(정제)된 값으로 req.body를 교체하여 미검증 필드 유입을 차단
    export const validate = (schema: ZodType) => {
      return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
          // 내부 스키마 구조 노출을 막기 위해 첫 번째 메시지만 추상화하여 반환
          const first = result.error.issues[0]?.message ?? '요청 데이터가 올바르지 않습니다.';
          return res.status(400).json({ message: first });
        }
        req.body = result.data;
        next();
      };
    };
    ```

3. **검증 스키마 정의 (`src/utils/schemas.ts`)** — 아이디는 정규식 화이트리스트, 비밀번호는 복잡도 정책 적용

    ```tsx
    export const userIdSchema = z
      .string()
      .regex(/^[a-zA-Z0-9_]{4,20}$/, '아이디는 영문/숫자/밑줄 4~20자');

    export const passwordSchema = z
      .string()
      .min(8).max(64)
      .regex(/[a-zA-Z]/, '영문자를 포함해야 합니다')
      .regex(/[0-9]/, '숫자를 포함해야 합니다');

    export const reportSchema = z.object({
      target_type: z.enum(['user', 'product']),   // enum 화이트리스트
      target_id: z.string().min(1).max(64),
      reason: z.string().trim().min(5, '신고 사유는 5자 이상').max(500), // 사유 필수
    });
    ```

### 3.4.3 데이터베이스 설계

**Prisma 스키마 (`src/models/schema.prisma`)** — 주요 모델 발췌

```prisma
model User {
  user_id    String        @id
  password   String        // bcrypt 해시값만 저장 (평문 저장 금지)
  bio        String        @default("")       // 마이페이지 소개글
  status     String        @default("active") // active, dormant(신고 누적 휴면)
  ...
}

model Product {
  product_id  String  @id @default(uuid())
  seller_id   String
  title       String
  description String  @default("")
  price       Int
  image_url   String? // 업로드된 상품 사진 경로
  status      String  @default("active") // active, blocked(신고 누적), deleted(소프트 삭제)
  ...
}

model Report {
  report_id   String @id @default(uuid())
  reporter_id String
  target_type String // user, product
  target_id   String
  reason      String
  ...
  // 동일 사용자가 같은 대상을 중복 신고하여 제재를 조작하는 것을 방지
  @@unique([reporter_id, target_type, target_id])
}
```

- **비밀번호 보호**: `User.password` 필드는 반드시 **bcrypt** 해시값만 저장.
- **상태 기반 제재**: `status` 필드를 두어, 신고 누적 시 물리적 삭제가 아닌 상태 변경(dormant, blocked)으로 데이터 무결성과 감사 추적을 유지.
- **제재 조작 방지**: `Report`의 복합 unique 제약으로 1인 1신고를 DB 수준에서 강제.

### 3.4.4 핵심 비즈니스 로직 구현

1. **유저 관리 컨트롤러 (`src/controllers/authController.ts`)**

    ```tsx
    // 회원가입: 아이디 중복 방지 + 비밀번호 단방향 해싱(bcrypt, Salt Round 12)
    export const register = async (req: Request, res: Response) => {
      const { user_id, password } = req.body;

      const exists = await prisma.user.findUnique({ where: { user_id } });
      if (exists) {
        return res.status(409).json({ message: '이미 사용 중인 아이디입니다.' });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      await prisma.user.create({ data: { user_id, password: hashedPassword } });
      return res.status(201).json({ message: '사용자 등록 성공' });
    };

    // 로그인: 비밀번호 검증 후 JWT 발급
    export const login = async (req: Request, res: Response) => {
      const { user_id, password } = req.body;
      const user = await prisma.user.findUnique({ where: { user_id } });

      // 아이디 미존재/비밀번호 불일치를 구분하지 않는 동일 응답 (계정 존재 여부 노출 방지)
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
      }

      if (user.status !== 'active') {
        return res.status(403).json({ message: '이용이 제한된 계정입니다.' }); // 휴면 차단
      }

      const token = signToken({ user_id: user.user_id });
      return res.json({ token, user_id: user.user_id });
    };
    ```

    - **비밀번호 보호**: `bcrypt.hash`로 평문 비밀번호의 DB 저장 방지.
    - **인증 무결성**: 로그인 성공 시에만 JWT 발급, `expiresIn: '1h'`로 토큰 탈취 피해 최소화.
    - **정보 노출 방지**: 로그인 실패 사유(아이디 없음/비밀번호 오류)를 구분하지 않는 동일 응답으로 계정 열거(enumeration) 공격 차단.

2. **상품 관리 컨트롤러 (`src/controllers/productController.ts`)** — 조회/등록/수정/삭제 전체 구현
    - **접근 제어**: 수정·삭제 시 `seller_id` 대조로 소유주 외 접근을 403으로 차단.
    - **상태 제어**: 삭제는 `status = 'deleted'` 소프트 삭제로 처리하여 복구 가능성 및 감사 추적 보장.
    - **노출 제어**: 전체/상세 조회에서 `blocked`/`deleted` 상품은 제외(404), 단 본인 상품 목록에서는 차단 상태를 확인 가능하게 하여 판매자에게 제재 사실을 고지.
    - **응답 필드 화이트리스트**: Prisma `select`로 응답에 필요한 필드만 명시적으로 반환.

3. **신고 관리 컨트롤러 (`src/controllers/reportController.ts`)**

    ```tsx
    const SANCTION_THRESHOLD = 3; // 신고 누적 임계치

    export const createReport = async (req: Request, res: Response) => {
      const { target_id, target_type, reason } = req.body;
      const reporter_id = req.user!.user_id;

      // 신고 대상 존재 여부 확인 + 자기 자신/본인 상품 신고 차단
      // ... (대상 검증 로직 생략)

      try {
        await prisma.report.create({ data: { reporter_id, target_id, target_type, reason } });
      } catch (e) {
        // 동일 대상 중복 신고 → unique 제약 위반 (제재 횟수 조작 방지)
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
          return res.status(409).json({ message: '이미 신고한 대상입니다.' });
        }
        throw e;
      }

      // 서로 다른 사용자의 신고 누적 횟수 집계 (unique 제약으로 1인 1신고 보장됨)
      const reportCount = await prisma.report.count({ where: { target_id, target_type } });

      // 임계치 도달 시 자동 제재: 상품 → blocked, 유저 → dormant(휴면)
      if (reportCount >= SANCTION_THRESHOLD) {
        if (target_type === 'product') {
          await prisma.product.update({ where: { product_id: target_id }, data: { status: 'blocked' } });
        } else {
          await prisma.user.update({ where: { user_id: target_id }, data: { status: 'dormant' } });
        }
      }

      return res.status(201).json({ message: '신고가 접수되었습니다.' });
    };
    ```

    - **신고 자동화**: 임계치 도달 시 관리자 개입 없이 상품 차단·유저 휴면 처리를 즉시 수행.
    - **악용 방지**: 사유 필수 + 중복 신고 차단 + 자기 자신/본인 상품 신고 금지로 허위·조작 신고를 다층 방어.

### 3.4.5 라우터 설정/API 설계 (`src/routes/index.ts`)

모든 라우트에 인증(`authenticate`)·검증(`validate`) 미들웨어를 **예외 없이** 적용하고, 인증 API에는 브루트포스 방지 레이트리밋을 추가

```tsx
// 인증 API 브루트포스 방지: 15분당 30회 제한
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, ... });

// 공개 경로 (입력값 검증 + 레이트리밋)
router.post('/auth/register', authLimiter, validate(registerSchema), register);
router.post('/auth/login', authLimiter, validate(loginSchema), login);

// 마이페이지 (인증 필수)
router.patch('/users/me/password', authenticate, validate(changePasswordSchema), changePassword);

// 상품 관리 (인증 + 소유권 검증은 컨트롤러에서)
router.post('/products', authenticate, uploadImage.single('image'),
            validate(productCreateSchema), createProduct);
router.delete('/products/:id', authenticate, deleteProduct);

// 신고 (인증 필수, 사유 필수)
router.post('/reports', authenticate, validate(reportSchema), createReport);

// 채팅 (인증 필수)
router.get('/chat/rooms/:id/messages', authenticate, getMessages);
```

### 3.4.6 보안 미들웨어 연동

**인증 미들웨어 (`src/middlewares/auth.ts`)** — JWT 검증에 더해 **매 요청마다 계정 상태를 확인**하여, 휴면 처리 이전에 발급된 유효 토큰으로의 우회 접근을 차단

```tsx
// JWT 검증 + 계정 상태 확인 (휴면 계정은 모든 보호 API 차단)
export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return res.status(401).json({ message: '인증 토큰이 필요합니다.' });

  try {
    const payload = verifyToken(token);
    const user = await prisma.user.findUnique({
      where: { user_id: payload.user_id },
      select: { user_id: true, status: true },
    });

    if (!user) return res.status(401).json({ message: '유효하지 않은 인증 정보입니다.' });
    if (user.status !== 'active') return res.status(403).json({ message: '이용이 제한된 계정입니다.' });

    req.user = { user_id: user.user_id };
    next();
  } catch {
    return res.status(401).json({ message: '유효하지 않은 토큰입니다.' });
  }
};
```

**전역 보안 설정 (`src/app.ts`)**

```tsx
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // 보안 헤더
app.use(cors({ origin: CORS_ORIGIN }));       // 허용 오리진 제한
app.use(express.json({ limit: '100kb' }));    // 대용량 JSON 페이로드 차단
app.disable('x-powered-by');                  // 서버 정보 노출 방지
app.use(errorHandler);                        // 전역 에러 핸들러 (내부 정보 노출 차단)
```

### 3.4.7 실시간 채팅 구현 (`src/socket.ts`)

Socket.IO 기반 전체 채팅 + 1:1 채팅. **REST API와 동일한 인증/인가 정책**을 WebSocket에도 적용하였다.

```tsx
// 핸드셰이크 단계에서 JWT 검증 (미인증 소켓 연결 거부)
io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;
  const { user_id } = verifyToken(token);
  const user = await prisma.user.findUnique({ where: { user_id }, select: { status: true } });
  if (!user || user.status !== 'active') throw new Error('inactive');
  socket.data.user_id = user_id;
  next();
});

// 메시지 전송: 입력값 검증 → 방 접근 권한 검증 → DB 저장 → 브로드캐스트
socket.on('chat:send', async (payload) => {
  const parsed = chatMessageSchema.safeParse(payload);     // zod 검증 (1~1000자)
  if (!parsed.success) return socket.emit('chat:error', ...);

  const room = await prisma.chatRoom.findUnique({ where: { room_id } });
  if (!room || !canAccessRoom(user_id, room))              // 참여자 검증
    return socket.emit('chat:error', ...);

  const message = await prisma.chatMessage.create({ ... }); // 영속화
  io.to(room_id).emit('chat:message', message);
});
```

- **연결 인증**: 핸드셰이크에서 JWT를 검증하여 미인증 소켓 연결 자체를 거부.
- **방 단위 인가**: `room:join`과 `chat:send` 모두 방 참여자 검증을 통과해야 동작 — 제3자가 남의 1:1 방 ID를 알아내도 열람/발신 불가.
- **페이로드 제한**: `maxHttpBufferSize` 16KB + 메시지 1,000자 제한으로 과도한 페이로드 차단.

### 3.4.8 파일 업로드 보안 (`src/middlewares/upload.ts`)

상품 사진 업로드에 다층 방어를 적용

```tsx
// 허용 확장자/MIME 화이트리스트 (이중 검증)
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

filename: (_req, file, cb) => {
  // 사용자가 보낸 파일명을 신뢰하지 않고 랜덤 파일명으로 저장 (경로 조작 방지)
  const ext = path.extname(file.originalname).toLowerCase();
  cb(null, `${crypto.randomUUID()}${ext}`);
},
limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5MB 제한
```

- 확장자와 MIME 타입을 **모두** 검사하여 `evil.php` 등 위장 업로드 차단 (테스트로 400 응답 확인).
- 원본 파일명을 폐기하고 UUID로 저장하여 경로 조작(Path Traversal) 및 파일명 충돌 방지.

### 3.4.9 프론트엔드 구현 (`/client`, React + TypeScript + Vite)

- **페이지 구성**: 로그인/회원가입, 상품 목록·상세·등록·수정, 마이페이지(소개글·비밀번호 변경·내 상품 상태 확인), 채팅(전체+1:1).
- **XSS 방어**: React의 자동 이스케이프 렌더링을 사용하고 `dangerouslySetInnerHTML`을 일절 사용하지 않아, 채팅 메시지·상품 설명에 스크립트가 입력되어도 문자열로만 표시됨.
- **이중 검증**: 회원가입·상품 등록 폼에서 클라이언트 측 1차 검증을 수행하되, **동일한 규칙을 서버에서 재검증**(클라이언트 검증은 UX 목적일 뿐 보안 경계는 서버).
- **세션 처리**: 401 응답 시 자동 로그아웃 처리, 신고는 사유 입력을 강제하는 모달로 구현.

### 3.4.10 실행 화면

실제 구동 화면을 통해 구현된 기능과 UI를 확인한다.

| 화면 | 스크린샷 |
| --- | --- |
| 회원가입 | ![회원가입](screenshots/02_register.png) |
| 로그인 | ![로그인](screenshots/03_login.png) |
| 상품 목록 (로그인 상태) | ![상품 목록](screenshots/01_product_list.png) |
| 상품 등록 | ![상품 등록](screenshots/05_product_form.png) |
| 상품 상세 | ![상품 상세](screenshots/04_product_detail.png) |
| 마이페이지 | ![마이페이지](screenshots/06_mypage.png) |
| 채팅 | ![채팅](screenshots/07_chat.png) |

# 4. 체크리스트 및 테스팅 (Checklist & Testing)

## 4.1 보안 기능별 체크리스트

구현된 기능의 시큐어 코딩 준수 여부를 자동화 테스트로 점검한 결과이다.

| **구분** | **점검 항목** | **점검 결과** |
| --- | --- | --- |
| 인증/인가 | 비인증 사용자의 접근 차단 여부 | ✅ 통과 — 토큰 없는 요청 401, 위조 토큰 401 |
| 접근 제어 | 타인 데이터 수정/삭제 시도 거부 여부 | ✅ 통과 — 타인 상품 수정/삭제 403 |
| 접근 제어 | 제3자의 1:1 채팅방 접근 차단 여부 | ✅ 통과 — REST 403, 소켓 join/발신 거부 |
| 입력 검증 | SQL Injection 및 XSS 공격 패턴 차단 여부 | ✅ 통과 — 특수문자 아이디 400, ORM 바인딩, React 이스케이프 |
| 입력 검증 | 비정상 값(음수 가격, 빈 사유) 거부 여부 | ✅ 통과 — 400 응답 확인 |
| 데이터 보호 | 비밀번호의 단방향 해시 저장 여부 | ✅ 통과 — DB에 bcrypt 해시만 저장, 응답 미노출 |
| 제재 로직 | 신고 누적 시 자동 제재 프로세스 수행 여부 | ✅ 통과 — 상품 3회 → blocked(조회 404), 유저 3회 → dormant |
| 제재 로직 | 휴면 계정의 로그인/API 접근 차단 여부 | ✅ 통과 — 로그인 403, 기존 토큰으로도 403 |
| 신고 악용 | 중복 신고·셀프 신고 차단 여부 | ✅ 통과 — 중복 409, 본인 대상 400 |
| 파일 업로드 | 비이미지 파일(스크립트) 업로드 차단 여부 | ✅ 통과 — `.php` 위장 업로드 400 |
| 가용성 | 인증 API 브루트포스 제한 여부 | ✅ 통과 — 15분 30회 초과 시 429 |

## 4.2 테스팅 수행 전략 및 결과

소프트웨어 개발 주기에 근거하여 구현 기능의 요구사항 충족 및 보안성을 검증하였다. 테스트 스크립트는 저장소의 `/tests`에 포함되어 재현 가능하다.

- **정상 흐름 테스트**: 회원가입 → 로그인 → 상품 등록(이미지 포함) → 조회/수정 → 마이페이지 → 채팅 → 신고의 전체 시나리오 검증.
- **예외 및 악성 입력 테스트**:
    - **경계값 분석**: 비밀번호 길이/복잡도 미달, 음수 가격, 초과 길이 메시지(2,000자), 빈 신고 사유 등.
    - **악성 데이터 삽입**: 특수문자 포함 아이디(`<script>1`), 스크립트 위장 파일(`evil.php`), 위조 JWT, 타인 소유 리소스 ID 직접 지정(IDOR 시도) 등.
- **테스트 결과 요약**:

| 테스트 스위트 | 도구 | 결과 |
| --- | --- | --- |
| REST API 시나리오 (정상+악성 38건) | `tests/api_test.sh` (curl 기반) | **38/38 통과** |
| 실시간 채팅 보안 (8건) | `tests/socket_test.js` (socket.io-client) | **8/8 통과** |
| 이미지 업로드/위장 파일 차단 | curl multipart 검증 | 정상 업로드 201·서빙 200, 위장 파일 400 |

- **유지보수 연계**: 테스팅 과정에서 발견된 보안 허점은 요구사항 분석 단계로 회귀하여 재설계 및 재구현을 반복하였다 (상세 내역은 5.2).

# 5. 유지보수 및 보안 약점 분석

## 5.1 유지보수 프로세스

소프트웨어 개발 주기(SDLC)에 따라, 구현 이후의 보안성 강화 및 기술적 고도화를 위해 다음 절차를 수행

- **보안 취약점 점검**: 정기적인 코드 리뷰 및 보안 점검 도구를 활용하여 구현 코드 내의 잠재적 보안 취약점 식별
- **보안 패치 및 업데이트**: 식별된 취약점은 해당 로직을 수정하고 업데이트를 수행하여 시스템 무결성 유지 (`npm audit` 기준 알려진 취약점 0건 상태 유지)
- **개발 주기 회귀**: 수정 사항은 '요구사항 분석' 및 '설계' 단계로 회귀하여 전체 개발 주기를 다시 검토하며 보안성을 재검증

## 5.2 보안 약점과 수정 내역

개발 과정에서 **실제로 식별하고 수정한** 보안 약점을 정리한다. 초기 구현(프로토타입) 단계의 코드 리뷰에서 다수의 약점이 발견되어 아래와 같이 개선하였다.

| # | **식별된 약점** | **위험도** | **수정 및 방어 내역** |
| --- | --- | --- | --- |
| 1 | JWT 시크릿의 하드코딩 fallback (`process.env.JWT_SECRET \|\| 'secret'`) — 환경변수 미설정 시 공개된 기본값으로 토큰이 서명되어 누구나 토큰 위조 가능 | **치명** | fallback 제거. 시크릿이 없거나 16자 미만이면 서버 기동 자체를 거부하도록 변경 |
| 2 | 입력 검증 미들웨어가 구현만 되고 라우터에 **미적용** — 회원가입/로그인에 임의 값 유입 가능 | 높음 | 전체 라우트에 `validate(zod)` 예외 없이 적용, 검증된 값으로 `req.body` 교체 |
| 3 | 동일 사용자가 같은 대상을 3회 신고하면 자동 제재 발동 — 1인이 임의 상품/유저를 차단시키는 **제재 조작** 가능 | 높음 | `Report`에 (신고자, 대상) 복합 unique 제약 추가, 중복 신고 409 처리 |
| 4 | 휴면 처리된 계정이 기존 발급 토큰으로 계속 API 사용 가능 (토큰 만료 전까지 제재 무력화) | 높음 | 인증 미들웨어에서 매 요청마다 DB의 계정 상태를 확인하여 비활성 계정 403 차단 |
| 5 | 업로드 파일 무검증 — 서버 스크립트(`.php` 등) 위장 업로드 및 원본 파일명 사용에 따른 경로 조작 위험 | 높음 | 확장자+MIME 이중 화이트리스트, UUID 랜덤 파일명, 5MB 크기 제한 |
| 6 | 로그인 실패 시 응답 차이로 계정 존재 여부 추측 가능 (계정 열거 공격) | 중간 | 아이디 미존재/비밀번호 불일치에 동일한 401 응답 반환 |
| 7 | 인증 API에 요청 횟수 제한 없음 — 비밀번호 브루트포스 가능 | 중간 | `express-rate-limit`으로 로그인/회원가입 15분당 30회 제한 |
| 8 | 자기 자신·본인 상품 신고 허용 — 신고 통계 오염 | 낮음 | 셀프 신고 요청 400 차단 |
| 9 | 에러 발생 시 스택 트레이스 등 내부 정보 노출 가능 | 중간 | 전역 에러 핸들러 도입 — 상세 내용은 서버 로그에만 기록, 사용자에게는 추상화된 메시지만 반환 |
| 10 | 비밀번호 변경 시 본인 확인 절차 부재 위험 | 중간 | 현재 비밀번호 재확인을 통과해야만 변경 허용 |
| 11 | **비밀번호 평문 노출** (설계 단계 식별) | 치명 | `bcrypt` 단방향 해시(Salt Round 12) 적용, 모든 응답에서 해시 필드 제외(`select` 화이트리스트) |
| 12 | **SQL Injection** (설계 단계 식별) | 치명 | `Prisma` ORM 파라미터 바인딩 + 입력값 검증(zod) 이중 방어 |
| 13 | **권한 무단 접근 (IDOR)** (설계 단계 식별) | 높음 | 상품 수정/삭제 시 `seller_id` 대조, 채팅방 참여자 검증 등 서버 측 인가 로직 전면 적용 |
| 14 | **XSS** (설계 단계 식별) | 높음 | React 자동 이스케이프 렌더링(`dangerouslySetInnerHTML` 미사용) + 서버 측 입력 형식·길이 제한 |

수정된 항목은 모두 4장의 자동화 테스트(46건)에 회귀 테스트 케이스로 반영되어, 이후 변경 시에도 동일 약점의 재발을 감지할 수 있도록 하였다.
