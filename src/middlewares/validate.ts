import { Request, Response, NextFunction } from 'express';
import { ZodType } from 'zod';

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
