"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";

export interface MenuItem {
  number: number;
  name: string;
  cuisine: string;
  spicy: boolean | string | number | null;
  meal_type: string;
}

interface MenuRecommenderProps {
  initialMenus: MenuItem[];
  initialEatenMenuIds?: number[];
  fetchError?: string | null;
}

const CUISINE_OPTIONS = [
  { value: "한", label: "한식" },
  { value: "양", label: "양식" },
  { value: "중", label: "중식" },
  { value: "일", label: "일식" },
  { value: "외", label: "그 외" },
] as const;

const MEAL_TYPE_OPTIONS = [
  { value: "밥", label: "밥" },
  { value: "면", label: "면" },
  { value: "국", label: "국" },
  { value: "빵", label: "빵·도우류" },
  { value: "떡", label: "떡" },
  { value: "외", label: "그 외" },
] as const;

type SpicyFilter = "all" | "spicy" | "mild";

const SPICY_OPTIONS: { value: SpicyFilter; label: string }[] = [
  { value: "all", label: "상관없음" },
  { value: "spicy", label: "매운 음식" },
  { value: "mild", label: "안 매운 음식" },
];

const CUISINE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  CUISINE_OPTIONS.map((opt) => [opt.value, opt.label])
);

const MEAL_TYPE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  MEAL_TYPE_OPTIONS.map((opt) => [opt.value, opt.label])
);

function isSpicyMenu(spicy: MenuItem["spicy"]): boolean {
  if (typeof spicy === "boolean") return spicy;
  if (typeof spicy === "number") return spicy === 1;
  if (typeof spicy === "string") {
    const normalized = spicy.trim().toLowerCase();
    return (
      normalized === "true" ||
      normalized === "1" ||
      normalized === "y" ||
      normalized === "yes" ||
      normalized === "매움" ||
      normalized === "매운" ||
      normalized === "o"
    );
  }
  return false;
}

export default function MenuRecommender({
  initialMenus,
  initialEatenMenuIds = [],
  fetchError,
}: MenuRecommenderProps) {
  const { user, signInWithGoogle, signOut } = useAuth();
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [spicyFilter, setSpicyFilter] = useState<SpicyFilter>("all");
  const [selectedMealTypes, setSelectedMealTypes] = useState<string[]>([]);
  const [pickedMenu, setPickedMenu] = useState<MenuItem | null>(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  const [eatenMenuIds, setEatenMenuIds] =
    useState<number[]>(initialEatenMenuIds);
  const [yesterdayMenuIds, setYesterdayMenuIds] = useState<number[]>([]);
  const [excludeYesterday, setExcludeYesterday] = useState(false);
  const [isLoadingYesterday, setIsLoadingYesterday] = useState(false);
  const [savingMenuId, setSavingMenuId] = useState<number | null>(null);
  const [deletingMenuId, setDeletingMenuId] = useState<number | null>(null);
  const [logActionError, setLogActionError] = useState<string | null>(null);
  const [isEatenListOpen, setIsEatenListOpen] = useState(false);

  const previousUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (previousUserIdRef.current === currentUserId) {
      return;
    }
    previousUserIdRef.current = currentUserId;

    setPickedMenu(null);
    setLogActionError(null);
    setSavingMenuId(null);
    setDeletingMenuId(null);
    setExcludeYesterday(false);
    setYesterdayMenuIds([]);
    setIsLoadingYesterday(false);

    if (!currentUserId) {
      setEatenMenuIds([]);
      setIsEatenListOpen(false);
      return;
    }

    let cancelled = false;
    fetch("/api/eaten-logs", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("오늘 먹은 메뉴를 불러오지 못했습니다.");
        }
        return res.json();
      })
      .then((payload: { eatenLogs?: { menu_id: number }[] }) => {
        if (cancelled) return;
        const ids = (payload.eatenLogs ?? []).map((item) =>
          Number(item.menu_id)
        );
        setEatenMenuIds(ids);
      })
      .catch(() => {
        if (cancelled) return;
        setEatenMenuIds([]);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const eatenMenuIdSet = useMemo(() => new Set(eatenMenuIds), [eatenMenuIds]);
  const yesterdayMenuIdSet = useMemo(
    () => new Set(yesterdayMenuIds),
    [yesterdayMenuIds]
  );

  const eatenMenus = useMemo(() => {
    if (!user) return [];
    const menuMap = new Map(initialMenus.map((m) => [m.number, m]));
    return eatenMenuIds
      .map((id) => menuMap.get(id))
      .filter((m): m is MenuItem => Boolean(m));
  }, [user, initialMenus, eatenMenuIds]);

  const filteredMenus = useMemo(() => {
    return initialMenus.filter((menu) => {
      if (user && eatenMenuIdSet.has(menu.number)) {
        return false;
      }
      if (user && excludeYesterday && yesterdayMenuIdSet.has(menu.number)) {
        return false;
      }

      if (
        selectedCuisines.length > 0 &&
        !selectedCuisines.includes(menu.cuisine)
      ) {
        return false;
      }

      if (spicyFilter === "spicy" && !isSpicyMenu(menu.spicy)) {
        return false;
      }
      if (spicyFilter === "mild" && isSpicyMenu(menu.spicy)) {
        return false;
      }

      if (
        selectedMealTypes.length > 0 &&
        !selectedMealTypes.includes(menu.meal_type)
      ) {
        return false;
      }

      return true;
    });
  }, [
    initialMenus,
    user,
    eatenMenuIdSet,
    excludeYesterday,
    yesterdayMenuIdSet,
    selectedCuisines,
    spicyFilter,
    selectedMealTypes,
  ]);

  const toggleCuisine = (value: string) => {
    setPickedMenu(null);
    setSelectedCuisines((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const toggleMealType = (value: string) => {
    setPickedMenu(null);
    setSelectedMealTypes((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const handleSpicyChange = (value: SpicyFilter) => {
    setPickedMenu(null);
    setSpicyFilter(value);
  };

  const handleResetFilters = () => {
    setSelectedCuisines([]);
    setSpicyFilter("all");
    setSelectedMealTypes([]);
    setExcludeYesterday(false);
    setPickedMenu(null);
  };

  const handleToggleExcludeYesterday = async () => {
    if (!user) {
      window.alert("어제 먹은 메뉴 제외 기능은 로그인해야 이용하실 수 있습니다.");
      return;
    }
    if (isLoadingYesterday) return;

    if (excludeYesterday) {
      setExcludeYesterday(false);
      return;
    }

    setIsLoadingYesterday(true);
    setLogActionError(null);

    try {
      const res = await fetch("/api/eaten-logs?includeYesterday=true", {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        eatenLogs?: { menu_id: number }[];
        yesterdayLogs?: { menu_id: number }[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error ||
            "어제 먹은 메뉴를 불러오지 못했습니다. 다시 시도해 주세요."
        );
      }

      const todayIds = (data.eatenLogs ?? []).map((item) =>
        Number(item.menu_id)
      );
      const yIds = (data.yesterdayLogs ?? []).map((item) =>
        Number(item.menu_id)
      );
      setEatenMenuIds(todayIds);
      setYesterdayMenuIds(yIds);
      setExcludeYesterday(true);

      if (pickedMenu && (todayIds.includes(pickedMenu.number) || yIds.includes(pickedMenu.number))) {
        setPickedMenu(null);
      }
    } catch (err) {
      setExcludeYesterday(false);
      setLogActionError(
        err instanceof Error
          ? err.message
          : "어제 먹은 메뉴를 불러오지 못했습니다. 다시 시도해 주세요."
      );
    } finally {
      setIsLoadingYesterday(false);
    }
  };

  const handlePickRandom = () => {
    if (filteredMenus.length === 0) return;
    const randomIndex = Math.floor(Math.random() * filteredMenus.length);
    setPickedMenu(filteredMenus[randomIndex]);
  };

  const handleMarkAsEaten = async (menu: MenuItem) => {
    if (!user || savingMenuId !== null) return;
    setSavingMenuId(menu.number);
    setLogActionError(null);

    try {
      const res = await fetch("/api/eaten-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuId: menu.number }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "저장에 실패했습니다. 다시 시도해 주세요.");
      }

      setEatenMenuIds((prev) =>
        prev.includes(menu.number) ? prev : [menu.number, ...prev]
      );
      if (pickedMenu?.number === menu.number) {
        setPickedMenu(null);
      }
    } catch (err) {
      setLogActionError(
        err instanceof Error
          ? err.message
          : "저장에 실패했습니다. 다시 시도해 주세요."
      );
    } finally {
      setSavingMenuId(null);
    }
  };

  const handleCancelEaten = async (menu: MenuItem) => {
    if (!user || deletingMenuId !== null) return;
    setDeletingMenuId(menu.number);
    setLogActionError(null);

    try {
      const res = await fetch(`/api/eaten-logs?menuId=${menu.number}`, {
        method: "DELETE",
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(
          data.error || "기록 취소에 실패했습니다. 다시 시도해 주세요."
        );
      }

      setEatenMenuIds((prev) => prev.filter((id) => id !== menu.number));
    } catch (err) {
      setLogActionError(
        err instanceof Error
          ? err.message
          : "기록 취소에 실패했습니다. 다시 시도해 주세요."
      );
    } finally {
      setDeletingMenuId(null);
    }
  };

  const hasActiveFilters =
    selectedCuisines.length > 0 ||
    spicyFilter !== "all" ||
    selectedMealTypes.length > 0 ||
    excludeYesterday;

  return (
    <div className="min-h-screen bg-[#f9f5f2] text-[#1a1a1a]">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        {/* 상단 포스터 헤더 */}
        <header className="flex flex-col gap-3 rounded-[6px] border-2 border-[#1a1a1a] bg-[#f8c1ba] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-1 font-mono text-xs font-semibold tracking-wider text-[#1a1a1a]">
              TODAY&apos;S MENU
            </span>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("로그아웃 하시겠습니까?")) {
                    void signOut();
                  }
                }}
                className="min-h-[36px] rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-4 py-1 text-xs font-bold text-[#000000] transition-transform active:scale-[0.97]"
              >
                로그아웃
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsLoginOpen(true)}
                className="min-h-[36px] rounded-full border-2 border-[#1a1a1a] bg-[#f9f5f2] px-4 py-1 text-xs font-bold text-[#1a1a1a] transition-transform active:scale-[0.97]"
              >
                로그인
              </button>
            )}
          </div>
          <h1 className="text-4xl font-black leading-[0.95] tracking-tight text-[#1a1a1a] sm:text-5xl">
            오늘 뭐 먹지?
          </h1>
        </header>

        {fetchError && (
          <div
            role="alert"
            className="rounded-[6px] border-2 border-[#1a1a1a] bg-[#f8c1ba] p-4 text-sm text-[#1a1a1a]"
          >
            <p className="font-bold">메뉴 데이터를 불러오지 못했습니다.</p>
            <p className="mt-1 font-mono text-xs">{fetchError}</p>
          </div>
        )}

        {logActionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-[6px] border-2 border-[#1a1a1a] bg-[#c94245] p-4 text-sm text-[#f9f5f2]"
          >
            <div>
              <p className="font-bold">요청을 처리하지 못했습니다.</p>
              <p className="mt-0.5 text-xs opacity-95">{logActionError}</p>
            </div>
            <button
              type="button"
              onClick={() => setLogActionError(null)}
              className="min-h-[36px] shrink-0 rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-1 text-xs font-bold text-[#1a1a1a]"
            >
              닫기
            </button>
          </div>
        )}

        {/* 필터 카드 */}
        <section
          aria-label="메뉴 필터"
          className="flex flex-col gap-5 rounded-[6px] border-2 border-[#1a1a1a] bg-[#f9f5f2] p-5"
        >
          {/* 음식 종류 */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-wide text-[#1a1a1a]">
                음식 종류 (복수 선택)
              </h2>
              {selectedCuisines.length > 0 && (
                <span className="rounded-full border border-[#1a1a1a] bg-[#f9cc73] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1a1a1a]">
                  {selectedCuisines.length}개 선택
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {CUISINE_OPTIONS.map((opt) => {
                const isSelected = selectedCuisines.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleCuisine(opt.value)}
                    aria-pressed={isSelected}
                    className={`min-h-[44px] rounded-full border-2 border-[#1a1a1a] px-4 py-2 text-sm font-bold transition-transform active:scale-[0.97] ${
                      isSelected
                        ? "bg-[#f9cc73] text-[#000000]"
                        : "bg-[#f9f5f2] text-[#1a1a1a] hover:bg-[#f9cc73]/35"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 맵기 */}
          <div className="flex flex-col gap-2.5">
            <h2 className="text-sm font-bold tracking-wide text-[#1a1a1a]">
              맵기
            </h2>
            <div className="flex flex-wrap gap-2">
              {SPICY_OPTIONS.map((opt) => {
                const isSelected = spicyFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSpicyChange(opt.value)}
                    aria-pressed={isSelected}
                    className={`min-h-[44px] rounded-full border-2 border-[#1a1a1a] px-4 py-2 text-sm font-bold transition-transform active:scale-[0.97] ${
                      isSelected
                        ? "bg-[#c94245] text-[#f9f5f2]"
                        : "bg-[#f9f5f2] text-[#1a1a1a] hover:bg-[#c94245]/20"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 메뉴 유형 */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-wide text-[#1a1a1a]">
                메뉴 유형 (복수 선택)
              </h2>
              {selectedMealTypes.length > 0 && (
                <span className="rounded-full border border-[#1a1a1a] bg-[#f8c1ba] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1a1a1a]">
                  {selectedMealTypes.length}개 선택
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {MEAL_TYPE_OPTIONS.map((opt) => {
                const isSelected = selectedMealTypes.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleMealType(opt.value)}
                    aria-pressed={isSelected}
                    className={`min-h-[44px] rounded-full border-2 border-[#1a1a1a] px-4 py-2 text-sm font-bold transition-transform active:scale-[0.97] ${
                      isSelected
                        ? "bg-[#f8c1ba] text-[#000000]"
                        : "bg-[#f9f5f2] text-[#1a1a1a] hover:bg-[#f8c1ba]/35"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 어제 먹은 메뉴 제외 토글 */}
          <div className="flex flex-col gap-1.5 border-t-2 border-[#1a1a1a]/15 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="text-sm font-bold text-[#1a1a1a]">
                  어제 먹은 메뉴 제외
                </span>
                <span className="text-xs text-[#1a1a1a]/75">
                  켜면 어제 먹은 메뉴도 후보에서 빠집니다
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={excludeYesterday}
                onClick={() => void handleToggleExcludeYesterday()}
                disabled={isLoadingYesterday}
                className={`min-h-[44px] shrink-0 rounded-full border-2 border-[#1a1a1a] px-4 py-2 text-xs font-extrabold transition-colors active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                  excludeYesterday
                    ? "bg-[#f9cc73] text-[#000000]"
                    : "bg-[#f9f5f2] text-[#1a1a1a] hover:bg-[#f9cc73]/35"
                }`}
              >
                {isLoadingYesterday
                  ? "불러오는 중..."
                  : excludeYesterday
                    ? "켜짐"
                    : "꺼짐"}
              </button>
            </div>
          </div>

          {/* 액션 버튼 */}
          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={handlePickRandom}
              disabled={filteredMenus.length === 0}
              className="min-h-[48px] flex-1 rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-5 py-3 text-base font-extrabold tracking-wide text-[#000000] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              이 후보 중 하나 골라줘
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[48px] rounded-full border-2 border-[#1a1a1a] bg-[#f9f5f2] px-5 py-3 text-sm font-bold text-[#1a1a1a] transition-colors hover:bg-[#f8c1ba]/40"
              >
                필터 초기화
              </button>
            )}
          </div>
        </section>

        {/* 오늘 먹은 메뉴 (접이식 영역) */}
        <section
          aria-label="오늘 먹은 메뉴"
          className="rounded-[6px] border-2 border-[#1a1a1a] bg-[#f9f5f2]"
        >
          <button
            type="button"
            onClick={() => setIsEatenListOpen((prev) => !prev)}
            aria-expanded={isEatenListOpen}
            className="flex min-h-[48px] w-full items-center justify-between gap-3 px-5 py-3 text-left"
          >
            <span className="text-sm font-extrabold text-[#1a1a1a]">
              오늘 먹은 메뉴 ({eatenMenus.length}개)
            </span>
            <span className="rounded-full border border-[#1a1a1a] bg-[#f8c1ba] px-3 py-0.5 font-mono text-xs font-semibold text-[#1a1a1a]">
              {isEatenListOpen ? "접기" : "펼치기"}
            </span>
          </button>

          {isEatenListOpen && (
            <div className="border-t-2 border-[#1a1a1a] p-4">
              {!user ? (
                <p className="text-center text-sm font-medium text-[#c94245]">
                  로그인해야 확인할 수 있습니다.
                </p>
              ) : eatenMenus.length === 0 ? (
                <p className="text-center text-sm font-medium text-[#1a1a1a]/75">
                  오늘 먹은 메뉴가 아직 없습니다.
                </p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {eatenMenus.map((menu) => {
                    const isDeleting = deletingMenuId === menu.number;
                    return (
                      <li
                        key={menu.number}
                        className="flex items-center justify-between gap-3 rounded-[6px] border-2 border-[#1a1a1a] bg-[#f9f5f2] px-4 py-3"
                      >
                        <div className="flex flex-col gap-1">
                          <span className="text-base font-bold text-[#1a1a1a]">
                            {menu.name}
                          </span>
                          <span className="font-mono text-xs text-[#1a1a1a]/75">
                            {CUISINE_LABEL_MAP[menu.cuisine] ?? menu.cuisine} ·{" "}
                            {MEAL_TYPE_LABEL_MAP[menu.meal_type] ??
                              menu.meal_type}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCancelEaten(menu)}
                          disabled={deletingMenuId !== null}
                          className="min-h-[44px] shrink-0 rounded-full border-2 border-[#1a1a1a] bg-[#f9f5f2] px-4 py-2 text-xs font-bold text-[#1a1a1a] transition-colors hover:bg-[#f8c1ba] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isDeleting ? "취소 중..." : "기록 취소"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* 무작위 추천 결과 */}
        {pickedMenu && (
          <section
            aria-live="polite"
            className="rounded-[6px] border-2 border-[#1a1a1a] bg-[#f8c1ba] p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-0.5 font-mono text-xs font-bold tracking-wider text-[#1a1a1a]">
                  PICKED FOR YOU
                </span>
                <h3 className="mt-2.5 text-3xl font-black tracking-tight text-[#000000]">
                  {pickedMenu.name}
                </h3>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => void handleMarkAsEaten(pickedMenu)}
                  disabled={savingMenuId !== null}
                  className="min-h-[44px] shrink-0 rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-4 py-2 text-xs font-extrabold text-[#000000] transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingMenuId === pickedMenu.number
                    ? "저장 중..."
                    : "오늘 먹었어요"}
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full border border-[#1a1a1a] bg-[#f9cc73] px-3 py-1 font-mono text-xs font-semibold text-[#1a1a1a]">
                {CUISINE_LABEL_MAP[pickedMenu.cuisine] ?? pickedMenu.cuisine}
              </span>
              <span className="rounded-full border border-[#1a1a1a] bg-[#f8c1ba] px-3 py-1 font-mono text-xs font-semibold text-[#1a1a1a]">
                {MEAL_TYPE_LABEL_MAP[pickedMenu.meal_type] ??
                  pickedMenu.meal_type}
              </span>
              <span
                className={`rounded-full border border-[#1a1a1a] px-3 py-1 font-mono text-xs font-semibold ${
                  isSpicyMenu(pickedMenu.spicy)
                    ? "bg-[#c94245] text-[#f9f5f2]"
                    : "bg-[#f9f5f2] text-[#1a1a1a]"
                }`}
              >
                {isSpicyMenu(pickedMenu.spicy) ? "매운 음식" : "안 매운 음식"}
              </span>
            </div>
          </section>
        )}

        {/* 후보 목록 */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold tracking-tight text-[#1a1a1a]">
              후보 메뉴 ({filteredMenus.length}개)
            </h2>
          </div>

          {filteredMenus.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[6px] border-2 border-dashed border-[#1a1a1a] bg-[#f9f5f2] p-8 text-center">
              <p className="text-sm font-medium text-[#1a1a1a]">
                {initialMenus.length === 0
                  ? "등록된 메뉴 데이터가 없습니다. Supabase의 menus 테이블에 데이터를 추가해 주세요."
                  : "선택한 조건에 맞는 메뉴가 없습니다."}
              </p>
              {hasActiveFilters && (
                <div className="flex flex-wrap justify-center gap-2">
                  {excludeYesterday && (
                    <button
                      type="button"
                      onClick={() => setExcludeYesterday(false)}
                      className="min-h-[44px] rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-5 py-2 text-sm font-bold text-[#000000]"
                    >
                      어제 먹은 메뉴 제외 끄기
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[44px] rounded-full border-2 border-[#1a1a1a] bg-[#f8c1ba] px-5 py-2 text-sm font-bold text-[#000000] hover:bg-[#f9cc73]"
                  >
                    필터 초기화
                  </button>
                </div>
              )}
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredMenus.map((menu) => {
                const isPicked = pickedMenu?.number === menu.number;
                const isSaving = savingMenuId === menu.number;
                return (
                  <li
                    key={menu.number}
                    className={`flex flex-col justify-between gap-3 rounded-[6px] border-2 border-[#1a1a1a] p-4 transition-colors ${
                      isPicked ? "bg-[#f8c1ba]" : "bg-[#f9f5f2]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-lg font-extrabold text-[#1a1a1a]">
                        {menu.name}
                      </span>
                      {user && (
                        <button
                          type="button"
                          onClick={() => void handleMarkAsEaten(menu)}
                          disabled={savingMenuId !== null}
                          className="min-h-[44px] shrink-0 rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-3 py-1.5 text-xs font-bold text-[#000000] transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isSaving ? "저장 중..." : "오늘 먹었어요"}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-full border border-[#1a1a1a] bg-[#f9cc73] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1a1a1a]">
                        {CUISINE_LABEL_MAP[menu.cuisine] ?? menu.cuisine}
                      </span>
                      <span className="rounded-full border border-[#1a1a1a] bg-[#f8c1ba] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#1a1a1a]">
                        {MEAL_TYPE_LABEL_MAP[menu.meal_type] ?? menu.meal_type}
                      </span>
                      <span
                        className={`rounded-full border border-[#1a1a1a] px-2.5 py-0.5 font-mono text-xs font-semibold ${
                          isSpicyMenu(menu.spicy)
                            ? "bg-[#c94245] text-[#f9f5f2]"
                            : "bg-[#f9f5f2] text-[#1a1a1a]"
                        }`}
                      >
                        {isSpicyMenu(menu.spicy) ? "매운 음식" : "안 매운 음식"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {isLoginOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          onClick={() => setIsLoginOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1a1a]/50 px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[6px] border-2 border-[#1a1a1a] bg-[#f8c1ba] p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-block rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-1 font-mono text-xs font-semibold tracking-wider text-[#1a1a1a]">
                LOGIN
              </span>
              <button
                type="button"
                onClick={() => setIsLoginOpen(false)}
                className="min-h-[32px] rounded-full border border-[#1a1a1a] bg-[#f9f5f2] px-3 py-1 font-mono text-xs font-semibold text-[#1a1a1a] transition-colors hover:bg-[#f9cc73]"
              >
                닫기
              </button>
            </div>

            <h2
              id="login-modal-title"
              className="mt-4 text-3xl font-black tracking-tight text-[#1a1a1a]"
            >
              오늘 뭐 먹지?
            </h2>
            <p className="mt-1.5 text-sm font-medium text-[#1a1a1a]/85">
              Google 계정으로 간편하게 시작해 보세요.
            </p>

            <div className="mt-5 rounded-[6px] border-2 border-[#1a1a1a] bg-[#f9f5f2] p-4">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-full border-2 border-[#1a1a1a] bg-[#f9cc73] px-5 py-3 text-base font-extrabold text-[#000000] transition-transform active:scale-[0.98]"
              >
                <svg
                  aria-hidden="true"
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M21.805 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.045-4.4 3.045-7.45Z"
                    fill="#1a1a1a"
                  />
                  <path
                    d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.92.62-2.1.98-3.47.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10.22 10.22 0 0 0 12 22Z"
                    fill="#1a1a1a"
                  />
                  <path
                    d="M6.27 13.73A6.13 6.13 0 0 1 5.95 12c0-.6.11-1.18.32-1.73V7.63H2.86A10.22 10.22 0 0 0 1.78 12c0 1.65.4 3.21 1.08 4.37l3.41-2.64Z"
                    fill="#1a1a1a"
                  />
                  <path
                    d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 3 14.76 2 12 2A10.22 10.22 0 0 0 2.86 7.63l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05Z"
                    fill="#1a1a1a"
                  />
                </svg>
                Google로 계속하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
