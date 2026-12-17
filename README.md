# RIGUN ADVENTURE — 리건의 모험

> 팔짱 낀 용사 리건이, 태양의 불씨를 훔쳐 간 마왕 동규에게서 봄을 되찾는 판타지 픽셀 액션 플랫포머.

![title](press/screenshot_title.png)

## 이야기
햇살 가득한 마법 왕국 **루미나**. 장난꾸러기 **마왕 동규**가 하늘의 "태양의 불씨"를 훔쳐 가자 왕국은 영원한 겨울에 갇힌다.
너무 추워서 팔짱을 풀 수 없게 된 남자 **리건**은 머리 하나, 엉덩이 하나로 모험을 떠난다.

## 조작
| 동작 | 키보드 | 게임패드 |
|---|---|---|
| 이동 | ← → (A/D) | 스틱 / 방향키 |
| 점프 (길게 누르면 높이) | Z / Space / K | A |
| 박치기 (돌진 공격, 공중 1회) | X / J / Shift | X / B / RB |
| 엉덩이 찍기 | 공중에서 ↓ | ↓ |
| 위 보기 | ↑ | ↑ |
| 일시정지 | Esc / Enter / P | Start |

모바일은 화면 터치 버튼이 자동으로 나타납니다.

## 게임 구성
- **스테이지 4개**: 속삭이는 숲(튜토리얼) → 수정 동굴 → 마왕성 → 동규의 왕좌(보스)
- **핵심 액션**: 박치기로 금 간 바위·적·화살을 부수고, 엉덩이 찍기로 바닥을 뚫고, 적을 밟고 튀어 오르며 연속 공격
- **적**: 슬라임, 가시 달팽이(밟으면 아픔, 박치기로 처치), 박쥐, 방패 고블린(정면 박치기는 막힘, 위에서 밟기), 해골 궁수, 불꽃 막대, 떨어지는 수정 고드름
- **수집 요소**: 스테이지마다 숨겨진 태양 조각 3개 + 보석, 클리어 시 S/A/B/C 랭크
- **보스 마왕 동규**: 주먹 내려찍기(박힌 주먹을 공격), 바닥 쓸기, 손가락 마탄(박치기로 **반사**해서 얼굴에 명중!), 머리 돌진(벽에 부딪혀 어지러울 때 공격). 체력에 따라 3페이즈
- 모닥불 체크포인트, 구덩이에 빠지면 하트 1개를 잃고 직전 발판으로 복귀
- 한국어 / English, 쉬움 모드(하트 5개), 음악·효과음 볼륨, 화면 흔들림 설정, 자동 저장

## 캐릭터 원본 보존
주인공 **리건**과 보스 **동규**는 제공된 원본 그림(`ref/`)을 **다시 그리지 않고** 그대로 사용합니다.
`tools/build_sprites.py`가 하는 일은 다음 미세 조정뿐입니다.
- 선이 사라지지 않게 검은 선을 우선하는 축소(리샘플링)
- 실루엣 바깥 1px 외곽선, 여백 자르기
- 동규 그림을 머리 / 주먹 / 손가락 세 부분으로 **분리**(보스전에서 따로 움직이도록)

애니메이션(달리기 흔들림, 점프 늘어남, 착지 찌그러짐, 박치기 기울임, 회전 엉덩이 찍기, 피격 번쩍임)은 모두 원본 이미지에 변형만 적용해서 만듭니다.
원본을 바꾸면 `python3 tools/build_sprites.py`로 다시 생성하면 됩니다(Pillow 필요).

## 실행
- `index.html`을 브라우저로 열면 바로 실행됩니다.
- 또는 로컬 서버: `python3 -m http.server` 후 `http://localhost:8000`

## 배포 (itch.io 기준)
1. `./tools/package.sh` → `dist/rigun-adventure-web.zip` 생성
2. itch.io에서 새 프로젝트 → Kind of project: **HTML**
3. zip 업로드 → "This file will be played in the browser" 체크
4. Viewport **960 × 540**, **Fullscreen button** 켜기, Mobile friendly 체크
5. 스토어 이미지: `press/cover_630x500.png`, 스크린샷 `press/screenshot_*.png`

GitHub Pages, Netlify 같은 정적 호스팅에도 그대로 올릴 수 있습니다.

## 구조
```
index.html            진입점
src/chardata.js       원본 캐릭터 스프라이트(자동 생성)
src/art.js            픽셀 아트: 타일 굽기, 배경, 소품, 적 스프라이트
src/engine.js         루프, 입력(키보드/패드/터치), 텍스트, 저장, 화면 전환
src/audio.js          칩튠 신스 + 오리지널 BGM 7곡 + 효과음 (WebAudio, 파일 없음)
src/game.js           플레이어 물리, 적, 아이템, 카메라, 조명
src/boss.js           마왕 동규 보스전
src/levels.js         레벨 맵 (문자 그리드)
src/scenes.js         타이틀, 스토리, 월드맵, 게임, 결과, 엔딩, 크레딧
tools/                스프라이트 변환, 레벨 검사, 개요 렌더, 자동 플레이 테스트, 패키징
```

개발용 URL 옵션: `?stage=0..3`(스테이지 바로 시작), `?scene=title|map|intro|ending|credits`

## 크레딧
- 캐릭터 원본 디자인(리건, 동규): 제작자
- 폰트: [Galmuri](https://github.com/quiple/galmuri) by Lee Minseo — SIL Open Font License 1.1 (`assets/fonts/Galmuri-OFL.txt`)
