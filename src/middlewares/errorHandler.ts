import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';

// 전역 에러 핸들러: 내부 구현 정보(스택, 쿼리 등) 노출을 차단하고 추상화된 응답만 반환
export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? '파일 크기는 5MB 이하여야 합니다.'
        : '파일 업로드에 실패했습니다.';
    return res.status(400).json({ message });
  }

  if (err instanceof Error && err.message.includes('업로드')) {
    return res.status(400).json({ message: err.message });
  }

  console.error('[server error]', err); // 상세 내용은 서버 로그에만 기록
  return res.status(500).json({ message: '서버 오류가 발생했습니다.' });
};
