#!/bin/bash
# API 시나리오 테스트: 정상 흐름 + 보안(악성 입력/권한) 테스트
B=http://localhost:8000/api
pass=0; fail=0
check() { # check <desc> <expected> <actual>
  if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "PASS: $1 ($3)";
  else fail=$((fail+1)); echo "FAIL: $1 (expected $2, got $3)"; fi
}
code() { curl -s -o /dev/null -w "%{http_code}" "$@"; }

# 1. 회원가입
check "회원가입 user_a" 201 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"user_a","password":"password1"}')"
check "회원가입 user_b" 201 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"user_b","password":"password1"}')"
check "회원가입 user_c" 201 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"user_c","password":"password1"}')"
check "회원가입 user_d" 201 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"user_d","password":"password1"}')"
check "아이디 중복 거부" 409 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"user_a","password":"password1"}')"
check "약한 비밀번호 거부(숫자없음)" 400 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"user_e","password":"onlyletters"}')"
check "악성 아이디 거부(특수문자)" 400 "$(code -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"user_id":"<script>1","password":"password1"}')"

# 2. 로그인
TA=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"user_id":"user_a","password":"password1"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
TB=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"user_id":"user_b","password":"password1"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
TC=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"user_id":"user_c","password":"password1"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
TD=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"user_id":"user_d","password":"password1"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
check "로그인 실패(잘못된 비번)" 401 "$(code -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"user_id":"user_a","password":"wrongpass1"}')"
[ -n "$TA" ] && check "로그인 성공 토큰 발급" ok ok || check "로그인 성공 토큰 발급" ok no

# 3. 상품 CRUD
PID=$(curl -s -X POST $B/products -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"title":"에어팟 프로","description":"미개봉 새상품","price":150000}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["product_id"])')
[ -n "$PID" ] && check "상품 등록" ok ok || check "상품 등록" ok no
check "비인증 상품 등록 거부" 401 "$(code -X POST $B/products -H 'Content-Type: application/json' -d '{"title":"x","price":1}')"
check "음수 가격 거부" 400 "$(code -X POST $B/products -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"title":"x","price":-100}')"
check "상품 전체 조회" 200 "$(code $B/products)"
check "상품 상세 조회" 200 "$(code $B/products/$PID)"
check "타인 상품 수정 거부" 403 "$(code -X PATCH $B/products/$PID -H "Authorization: Bearer $TB" -H 'Content-Type: application/json' -d '{"price":1}')"
check "본인 상품 수정" 200 "$(code -X PATCH $B/products/$PID -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"price":140000}')"
check "타인 상품 삭제 거부" 403 "$(code -X DELETE $B/products/$PID -H "Authorization: Bearer $TB")"

# 4. 마이페이지
check "내 정보 조회" 200 "$(code $B/users/me -H "Authorization: Bearer $TA")"
check "소개글 수정" 200 "$(code -X PATCH $B/users/me -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"bio":"안녕하세요 user_a 입니다"}')"
check "비밀번호 변경(현재비번 오류)" 401 "$(code -X PATCH $B/users/me/password -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"current_password":"nope12345","new_password":"newpass123"}')"
check "비밀번호 변경 성공" 200 "$(code -X PATCH $B/users/me/password -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"current_password":"password1","new_password":"newpass123"}')"

# 5. 신고/제재 (상품)
CT='Content-Type: application/json'
B_EMPTY='{"target_type":"product","target_id":"'$PID'","reason":""}'
B_SELF='{"target_type":"product","target_id":"'$PID'","reason":"셀프 신고 시도"}'
B_R1='{"target_type":"product","target_id":"'$PID'","reason":"허위 매물 의심"}'
B_R2='{"target_type":"product","target_id":"'$PID'","reason":"허위 매물 의심2"}'
check "신고 사유 누락 거부" 400 "$(code -X POST $B/reports -H "Authorization: Bearer $TB" -H "$CT" -d "$B_EMPTY")"
check "본인 상품 신고 거부" 400 "$(code -X POST $B/reports -H "Authorization: Bearer $TA" -H "$CT" -d "$B_SELF")"
check "상품 신고 1 (user_b)" 201 "$(code -X POST $B/reports -H "Authorization: Bearer $TB" -H "$CT" -d "$B_R1")"
check "중복 신고 거부" 409 "$(code -X POST $B/reports -H "Authorization: Bearer $TB" -H "$CT" -d "$B_R2")"
check "상품 신고 2 (user_c)" 201 "$(code -X POST $B/reports -H "Authorization: Bearer $TC" -H "$CT" -d "$B_R1")"
check "상품 신고 3 (user_d)" 201 "$(code -X POST $B/reports -H "Authorization: Bearer $TD" -H "$CT" -d "$B_R1")"
check "누적 3회 → 상품 차단(조회 404)" 404 "$(code $B/products/$PID)"

# 6. 신고/제재 (유저 user_d를 3명이 신고 → 휴면)
check "유저 신고 1" 201 "$(code -X POST $B/reports -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"target_type":"user","target_id":"user_d","reason":"욕설 및 비매너"}')"
check "유저 신고 2" 201 "$(code -X POST $B/reports -H "Authorization: Bearer $TB" -H 'Content-Type: application/json' -d '{"target_type":"user","target_id":"user_d","reason":"욕설 및 비매너"}')"
check "유저 신고 3" 201 "$(code -X POST $B/reports -H "Authorization: Bearer $TC" -H 'Content-Type: application/json' -d '{"target_type":"user","target_id":"user_d","reason":"욕설 및 비매너"}')"
check "휴면 계정 로그인 차단" 403 "$(code -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"user_id":"user_d","password":"password1"}')"
check "휴면 계정 API 접근 차단" 403 "$(code $B/users/me -H "Authorization: Bearer $TD")"

# 7. 채팅 REST
RID=$(curl -s -X POST $B/chat/rooms -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"target_id":"user_b"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["room_id"])')
[ -n "$RID" ] && check "1:1 채팅방 생성" ok ok || check "1:1 채팅방 생성" ok no
check "채팅방 목록 조회" 200 "$(code $B/chat/rooms -H "Authorization: Bearer $TA")"
check "전체채팅 메시지 조회" 200 "$(code $B/chat/rooms/global/messages -H "Authorization: Bearer $TA")"
check "제3자 1:1방 접근 거부" 403 "$(code $B/chat/rooms/$RID/messages -H "Authorization: Bearer $TC")"
check "자기 자신과 채팅 거부" 400 "$(code -X POST $B/chat/rooms -H "Authorization: Bearer $TA" -H 'Content-Type: application/json' -d '{"target_id":"user_a"}')"

echo ""
echo "결과: PASS $pass / FAIL $fail"
echo "$RID" > /tmp/claude-501/rid_test 2>/dev/null || true
