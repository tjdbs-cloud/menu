import { Suspense } from "react";
import MenuRecommender, { type MenuItem } from "@/components/MenuRecommender";
import { createClient } from "@/lib/supabase/server";
import { getSeoulTodayDate } from "@/lib/date/seoul";

async function MenuLoader() {
  const supabase = await createClient();
  const [{ data, error }, { data: authData }] = await Promise.all([
    supabase
      .from("menus")
      .select("number, name, cuisine, spicy, meal_type")
      .order("name", { ascending: true }),
    supabase.auth.getUser(),
  ]);

  const initialMenus: MenuItem[] = data ?? [];
  let initialEatenMenuIds: number[] = [];

  if (authData.user) {
    const today = getSeoulTodayDate();
    const { data: logs } = await supabase
      .from("menu_eating_logs")
      .select("menu_id")
      .eq("eaten_on", today);

    initialEatenMenuIds = (logs ?? []).map((log) => Number(log.menu_id));
  }

  return (
    <MenuRecommender
      initialMenus={initialMenus}
      initialEatenMenuIds={initialEatenMenuIds}
      fetchError={error ? error.message : null}
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f9f5f2] text-sm font-medium text-[#1a1a1a]">
          메뉴를 불러오는 중...
        </div>
      }
    >
      <MenuLoader />
    </Suspense>
  );
}
