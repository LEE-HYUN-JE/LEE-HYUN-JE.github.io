---
layout: post
title: "Service Layer에서 DTO를 조립하지 않는 이유 — 계층 간 책임 분리"
date: 2026-03-10
tags: [Backend, Spring, Architecture]
image: /assets/images/2026-03-10/cover.png
---

Spring Boot 프로젝트에서 Service 레이어가 API 응답 DTO를 직접 조립하면 어떤 문제가 생기는지, 그리고 왜 Orchestrator 계층에서 조립해야 하는지 정리한다.

<!--more-->

## 목차
- [계층별 책임](#계층별-책임)
- [Service에서 Presentation DTO를 조립하면 안 되는 이유](#service에서-presentation-dto를-조립하면-안-되는-이유)
- [로직 재사용성](#로직-재사용성)
- [실제 코드로 보는 패턴](#실제-코드로-보는-패턴)
- [마무리](#마무리)

---

## 계층별 책임

Spring Boot에서 흔히 사용하는 레이어드 아키텍처는 각 계층이 명확한 책임을 갖는다.

```
Controller → Orchestrator → Service → Repository
```

| 계층 | 책임 |
|------|------|
| **Controller** | HTTP 요청/응답 처리, 입력 검증 |
| **Orchestrator** | 여러 Service를 조합, 트랜잭션 경계 외부 I/O 분리, **DTO 조립** |
| **Service** | 순수 비즈니스 로직, 도메인 객체 조작 |
| **Repository** | 데이터 접근 (DB, Cache) |

여기서 핵심은 **Orchestrator가 DTO를 조립하는 책임을 갖는다**는 것이다.

---

## Service에서 Presentation DTO를 조립하면 안 되는 이유

### 1. Service가 Presentation 계층을 알게 된다

Service가 `MemberResponse`와 같은 API 응답 DTO를 직접 생성하면, 도메인 로직을 담당하는 계층이 API의 응답 포맷을 알게 된다.

```java
// ❌ 잘못된 패턴 — Service가 Presentation 계층의 DTO를 알고 있음
@Service
public class MemberQueryService {
    public MemberResponse getMember(Long id) {
        Member member = memberRepository.findById(id)
            .orElseThrow(() -> new MemberException(MemberErrorCode.NOT_FOUND));

        // 여기서 Presentation DTO를 직접 조립
        return MemberResponse.from(member);
    }
}
```

이 코드의 문제는 `MemberQueryService`가 `MemberResponse`라는 **API 응답 포맷**에 의존하게 된다는 점이다. `MemberResponse`의 필드가 바뀌거나, 새로운 응답 형태(`MemberDetailResponse`)가 필요해지면 Service를 수정해야 한다.

### 2. 단일 책임 원칙(SRP) 위반

Service의 책임은 **비즈니스 로직 실행**이다. DTO 조립은 Presentation 계층의 관심사다. 두 가지 책임이 한 클래스에 섞이면 변경의 이유가 두 가지가 된다.

> "클래스는 변경되어야 할 이유가 단 하나여야 한다." — Robert C. Martin

- API 응답 포맷이 바뀔 때 → Service를 수정해야 함 (잘못됨)
- 비즈니스 로직이 바뀔 때 → Service를 수정해야 함 (맞음)

### 3. 계층 의존성 방향이 역전된다

올바른 의존성 방향은 `상위 계층 → 하위 계층`이다. Presentation DTO는 API 응답을 위한 것이므로 상위 계층(Controller/Orchestrator)의 관심사다. Service가 이를 알게 되면 하위 계층이 상위 계층을 알게 되어 의존성이 역전된다.

---

## 로직 재사용성

Service가 도메인 객체나 내부 전달용 객체를 반환하면, 같은 비즈니스 로직을 **여러 API에서 재사용**할 수 있다.

```java
// ✅ 올바른 패턴 — Service는 도메인 객체 반환
@Service
public class MemberQueryService {
    public Member getMember(Long id) {
        return memberRepository.findById(id)
            .orElseThrow(() -> new MemberException(MemberErrorCode.NOT_FOUND));
    }
}
```

이제 Orchestrator에서 API 목적에 맞게 DTO를 조립한다.

```java
// ✅ Orchestrator에서 DTO 조립
@RequiredArgsConstructor
public class MemberOrchestrator {
    private final MemberQueryService memberQueryService;

    // API A: 기본 정보만 필요한 경우
    public MemberResponse getMember(Long id) {
        Member member = memberQueryService.getMember(id);
        return MemberResponse.from(member);
    }

    // API B: 상세 정보가 필요한 경우 — 같은 Service 재사용
    public MemberDetailResponse getMemberDetail(Long id) {
        Member member = memberQueryService.getMember(id);
        return MemberDetailResponse.from(member);
    }
}
```

`getMember()` 비즈니스 로직은 Service에 한 번만 정의되어 있고, 응답 포맷만 Orchestrator에서 다르게 조립한다. 만약 Service가 `MemberResponse`를 반환했다면, `MemberDetailResponse`가 필요한 API를 위해 Service에 새로운 메서드를 추가하거나 기존 메서드를 수정해야 한다.

---

## 실제 코드로 보는 패턴

### 페이지네이션 객체 분리

페이지네이션도 같은 원칙이 적용된다. Service는 내부 전달용 `PageResult<T>`를 반환하고, Orchestrator가 API 응답용 `PageResponse<T>`로 변환한다.

```java
// Service — 내부 전달용 PageResult 반환
@Service
public class NoticeQueryService {
    public PageResult<ClubEvent> getNotices(Pageable pageable) {
        Page<ClubEvent> page = noticeRepository.findAll(pageable);
        return new PageResult<>(
            page.getContent(),
            page.getNumber(),
            page.getTotalPages(),
            page.getTotalElements(),
            page.hasNext(),
            page.hasPrevious()
        );
    }
}
```

```java
// Orchestrator — PageResult → PageResponse 변환 및 DTO 조립
@RequiredArgsConstructor
public class NoticeOrchestrator {
    private final NoticeQueryService noticeQueryService;

    public PageResponse<NoticeResponse> getNotices(Pageable pageable) {
        PageResult<ClubEvent> result = noticeQueryService.getNotices(pageable);

        List<NoticeResponse> responses = result.result().stream()
            .map(NoticeResponse::from)
            .toList();

        return new PageResponse<>(
            responses,
            result.currentPage(),
            result.totalPages(),
            result.totalElements(),
            result.hasNext(),
            result.hasPrevious()
        );
    }
}
```

`PageResult<ClubEvent>`는 Service 레이어의 도메인 언어다. `PageResponse<NoticeResponse>`는 API 계층의 언어다. 두 언어 사이의 변환을 Orchestrator가 담당한다.

### 같은 Service, 다른 API 응답

아래는 동일한 `NoticeQueryService.getNotices()`를 두 가지 다른 API에서 재사용하는 예시다.

```java
// 일반 목록 API
public PageResponse<NoticeResponse> getNotices(Pageable pageable) {
    PageResult<ClubEvent> result = noticeQueryService.getNotices(pageable);
    // ... NoticeResponse로 변환
}

// 검색 결과 API — 같은 Service 재사용, 다른 DTO
public PageResponse<NoticeSearchResponse> searchNotices(String keyword, Pageable pageable) {
    PageResult<ClubEvent> result = noticeQueryService.getNotices(pageable);
    // ... NoticeSearchResponse로 변환 (keyword 하이라이팅 등 추가 처리)
}
```

Service를 수정하지 않고 새로운 API 응답 형태를 만들 수 있다.

---

## 마무리

Service 레이어에서 Presentation DTO를 조립하지 않는 이유를 정리하면:

1. **계층 간 책임 분리** — Service는 비즈니스 로직, Orchestrator는 DTO 조립
2. **의존성 방향 유지** — 하위 계층이 상위 계층(API 응답 포맷)을 알아서는 안 됨
3. **비즈니스 로직 재사용** — 동일한 Service를 여러 API에서 재사용 가능

이 원칙을 지키면 API 응답 포맷이 바뀌어도 비즈니스 로직은 건드리지 않아도 되고, 새로운 API를 추가할 때 기존 Service를 그대로 재사용할 수 있다.